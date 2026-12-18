require('dotenv').config({ override: true });
const TelegramBot = require('node-telegram-bot-api');
const path = require('path');
const fs = require('fs');
const express = require('express');
const {
    generateTotpSecret,
    encryptTotpSecret,
    decryptTotpSecret,
    verifyTotpCode,
    buildOtpAuthUri,
    buildQrImageUrl,
    generateBackupRecoveryCodes,
    consumeBackupRecoveryCode
} = require('./totpEngine');
const { registerNcIntelEngine } = require('./ncIntelEngine');
const { registerNcMonitorOrchestrator, createGlobalVirusFilterMiddleware } = require('./ncMonitorOrchestrator');
const { registerNcCommunityEngine } = require('./ncCommunityEngine');
const deadcodeEngine = require('./deadcodeEngine');
const ncMindEngine = require('./ncMindEngine');
const { registerVaultArmorEngine } = require('./vaultArmorEngine');
let ncIntelInstance = null;
let vaultArmorInstance = null;
let deadcodePipeline = null;
const pendingUserTotpSetups = new Map();
const roundBdt = (val) => Math.round(((Number(val) || 0) + Number.EPSILON) * 100) / 100;
const formatBdt = (val) => roundBdt(val).toFixed(2);
const escapeHtml = (str) => {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
};

function hashAdminPasswordScrypt(plainPassword) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(String(plainPassword), salt, 32).toString('hex');
    return `scrypt$${salt}$${derived}`;
}

function verifyAdminPasswordSafe(inputPassword, storedPassword) {
    if (!inputPassword || !storedPassword) return false;
    const stored = String(storedPassword);
    const input = String(inputPassword);
    if (stored.startsWith('scrypt$')) {
        const parts = stored.split('$');
        if (parts.length !== 3 || !parts[1] || !parts[2]) return false;
        try {
            const derived = crypto.scryptSync(input, parts[1], 32);
            const expected = Buffer.from(parts[2], 'hex');
            return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
        } catch (_) {
            return false;
        }
    }
    return timingSafeStrEqual(input, stored);
}

const crypto = require('crypto');
const zlib = require('zlib');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const axios = require('axios');
const { getSupabaseFirestore, FieldValue } = require('./supabase_firestore_engine');
const { getOrCreateBotWallet } = require('./walletManager');
const { createPayoutQueueEngine } = require('./payoutQueueEngine');

// Init Supabase (Primary Database Engine - Zero 50k Read Quota Limit — Strict Env Secret Key Only)
const supabaseUrl = String(process.env.SUPABASE_URL || 'https://piieczrpdqfoswerqgtl.supabase.co').trim();
const supabaseKey = String(
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_KEY ||
    process.env.SUPABASE_KEY ||
    ''
).trim();
if (!supabaseUrl || !supabaseKey) {
    throw new Error('SECURITY_FATAL: Missing SUPABASE_SECRET_KEY in Render Environment Variables.');
}
const { db, supabase } = getSupabaseFirestore({ supabaseUrl, supabaseKey });
// Keep serviceAccount JSON strictly as static HMAC cryptographic salt for existing 2-Step PINs & Admin Tokens (Firebase DB is NOT initialized)
let serviceAccount = {};
try { serviceAccount = require('./maruf-teach-firebase-adminsdk-fbsvc-e0269310ba.json'); } catch (_) {}

// In-memory caches and fallbacks to protect Firestore quota limits
const inMemoryVerifiedTrx = new Map();
const inMemoryMockTrxs = [];
let statsCache = { data: null, timestamp: 0 };
let ordersCache = { data: null, timestamp: 0 };
function invalidateOrdersCache() {
    ordersCache = { data: null, timestamp: 0 };
}
const userHistoryMemoryCache = new Map();
const userProfileMemoryCache = new Map();
const USER_PROFILE_CACHE_TTL = 15000; // 15s memory cache to eliminate redundant Firestore reads
const giveawayUserEligCache = new Map(); // Key: `${campaignId}:${strId}` -> { data, ts }

function invalidateGiveawayEligCache(userId) {
    if (!userId) return;
    const suffix = `:${String(userId).trim()}`;
    for (const key of giveawayUserEligCache.keys()) {
        if (key.endsWith(suffix)) giveawayUserEligCache.delete(key);
    }
}

function invalidateUserHistoryCache(userId) {
    if (!userId) return;
    const strUserId = String(userId).trim();
    userHistoryMemoryCache.delete(strUserId);
    userProfileMemoryCache.delete(strUserId);
    invalidateGiveawayEligCache(strUserId);
}

function invalidateUserProfileCache(userId) {
    if (!userId) return;
    const strUserId = String(userId).trim();
    userProfileMemoryCache.delete(strUserId);
    userHistoryMemoryCache.delete(strUserId);
    invalidateGiveawayEligCache(strUserId);
}

const ALL_USERS_BACKUP_FILE = path.join(__dirname, 'all_users_backup.json');
let allUsersMasterData = {};

function loadAllUsersMasterData() {
    try {
        if (fs.existsSync(ALL_USERS_BACKUP_FILE)) {
            const raw = fs.readFileSync(ALL_USERS_BACKUP_FILE, 'utf8');
            allUsersMasterData = JSON.parse(raw);
            console.log(`[MasterData] Loaded ${Object.keys(allUsersMasterData).length} users from backup.`);
        }
    } catch (e) {
        console.warn('[MasterData] Error loading backup:', e.message);
    }
}
loadAllUsersMasterData();

async function syncMasterUsersFromFirestore() {
    try {
        const snap = await db.collection('users').get();
        if (!snap.empty) {
            snap.forEach(doc => {
                const docId = doc.id;
                if (!docId || docId === '12345' || docId === '123456789') return;
                const u = doc.data() || {};
                allUsersMasterData[docId] = {
                    ...(allUsersMasterData[docId] || {}),
                    ...u,
                    id: docId,
                    userId: docId,
                    balance: parseFloat(u.balance || 0)
                };
            });
            console.log(`[MasterData] ✓ Live-synced ${Object.keys(allUsersMasterData).length} real users from Firestore.`);
            scheduleAsyncMasterBackup();
        }
    } catch (err) {
        console.warn('[MasterData] syncMasterUsersFromFirestore error:', err.message);
    }
}
setTimeout(syncMasterUsersFromFirestore, 1500);

const balanceAuditCache = new Map();
let masterBackupTimer = null;
let masterBackupInFlight = false;
let masterBackupDirty = false;

function scheduleAsyncMasterBackup() {
    masterBackupDirty = true;
    if (masterBackupTimer) return;
    masterBackupTimer = setTimeout(async () => {
        masterBackupTimer = null;
        if (!masterBackupDirty || masterBackupInFlight) return;
        masterBackupDirty = false;
        masterBackupInFlight = true;
        try {
            const payload = JSON.stringify(allUsersMasterData);
            await fs.promises.writeFile(ALL_USERS_BACKUP_FILE, payload, 'utf8');
        } catch (_) {
        } finally {
            masterBackupInFlight = false;
            if (masterBackupDirty) scheduleAsyncMasterBackup();
        }
    }, 15000);
}

function saveUserMasterData(userId, data) {
    if (!userId) return;
    const strId = String(userId).trim();
    allUsersMasterData[strId] = {
        ...(allUsersMasterData[strId] || {}),
        ...data,
        id: strId,
        userId: strId
    };
    balanceAuditCache.delete(strId);
    if (typeof userProfileMemoryCache !== 'undefined' && userProfileMemoryCache) {
        userProfileMemoryCache.delete(strId);
    }
    // Non-blocking debounced async disk flush (eliminates Event Loop freeze at 100k+ reqs)
    scheduleAsyncMasterBackup();
}

let global_user_counter = 101;
async function initGlobalUserCounter() {
    try {
        const counterDoc = await db.collection('settings').doc('user_counter').get().catch(() => null);
        if (counterDoc && counterDoc.exists && typeof counterDoc.data().count === 'number') {
            global_user_counter = counterDoc.data().count;
        } else {
            let max = 101;
            for (const u of Object.values(allUsersMasterData)) {
                if (u && typeof u.userNumber === 'number' && u.userNumber > max) {
                    max = u.userNumber;
                }
            }
            global_user_counter = Math.max(101, Object.keys(allUsersMasterData).length, max);
        }
    } catch (_) {}
}
initGlobalUserCounter();

function normalizeTrxId(raw) {
    if (!raw) return '';
    const str = String(raw).trim();
    const match = str.match(/(?:TrxID|TxnId|TxnID|TrxId|Txn\s*ID|Trx\s*ID|Transaction\s*ID)[\s:.\-_=]*([A-Za-z0-9]{4,25})/i);
    if (match && match[1]) return match[1].toUpperCase();
    return str.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

async function getVerifiedTrxRecord(trxId) {
    const cleanId = normalizeTrxId(trxId);
    if (!cleanId) return null;
    const defaultRef = db.collection('verified_trx').doc(cleanId);

    if (inMemoryVerifiedTrx.has(cleanId)) {
        return {
            isInMemory: true,
            data: inMemoryVerifiedTrx.get(cleanId),
            ref: defaultRef
        };
    }
    for (const [k, v] of inMemoryVerifiedTrx.entries()) {
        if (String(k).toUpperCase() === cleanId || String(v?.trxId || v?.id || '').toUpperCase() === cleanId) {
            return {
                isInMemory: true,
                data: v,
                ref: defaultRef
            };
        }
    }

    try {
        const snap = await defaultRef.get();
        if (snap.exists) {
            return {
                isInMemory: false,
                data: snap.data(),
                ref: snap.ref
            };
        }
        const rawTrimmed = String(trxId).trim();
        if (rawTrimmed && rawTrimmed !== cleanId) {
            const snapRaw = await db.collection('verified_trx').doc(rawTrimmed).get();
            if (snapRaw.exists) {
                return {
                    isInMemory: false,
                    data: snapRaw.data(),
                    ref: snapRaw.ref
                };
            }
        }
    } catch (err) {
        console.warn("Firestore verified_trx lookup error:", err.message);
    }
    return null;
}

async function markVerifiedTrxClaimed(recordInfo, trxId, userId) {
    const cleanId = normalizeTrxId(trxId);
    if (recordInfo?.isInMemory || inMemoryVerifiedTrx.has(cleanId)) {
        const memData = inMemoryVerifiedTrx.get(cleanId) || recordInfo?.data;
        if (memData) {
            if (memData.claimed) {
                throw new Error('এই Transaction ID টি ইতিমধ্যে ব্যবহার করা হয়েছে!');
            }
            memData.claimed = true;
            memData.claimedBy = String(userId);
            memData.claimedAt = new Date();
            inMemoryVerifiedTrx.set(cleanId, memData);
        }
    }
    const targetRef = recordInfo?.ref || db.collection('verified_trx').doc(cleanId);
    await db.runTransaction(async (t) => {
        const docSnap = await t.get(targetRef);
        if (docSnap.exists && docSnap.data()?.claimed) {
            throw new Error('এই Transaction ID টি ইতিমধ্যে ব্যবহার করা হয়েছে!');
        }
        t.set(targetRef, {
            id: cleanId,
            trxId: cleanId,
            claimed: true,
            claimedBy: String(userId),
            claimedAt: FieldValue.serverTimestamp()
        }, { merge: true });
    });
}

let botConfig = {
    gramAmount: '0.071',
    usdtAmount: '0.05',
    freeLink: 'https://t.me/ShardsEarnBot/app?startapp=8799135330',
    adminBkash: '01xxxxxxxx',
    adminNagad: '01xxxxxxxx',
    adminGroupId: '-1004355248625',
    dataGroupId: '-1004355248625',
    supportGroupId: '-1003937919229',
    withdrawGroupId: '-1003912460131',
    payoutGroupId: '@TrustPay_payout',
    userLogGroupId: '-1004477003451',
    profitGroupId: process.env.PROFIT_GROUP_ID || '',
    withdrawEnabled: true,
    bkashWithdrawEnabled: true,
    nagadWithdrawEnabled: true,
    withdrawDisabledNotice: 'উইথড্র সিস্টেম সাময়িকভাবে রক্ষণাবেক্ষণের জন্য বন্ধ রয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।',
    bkashDisabledNotice: 'বিকাশ লিমিট সাময়িকভাবে শেষ! বর্তমানে শুধুমাত্র নগদ (Nagad) ওয়ালেটে উইথড্র চালু রয়েছে।',
    nagadDisabledNotice: 'নগদ লিমিট সাময়িকভাবে শেষ! বর্তমানে শুধুমাত্র বিকাশ (bKash) ওয়ালেটে উইথড্র চালু রয়েছে।'
};

// Telegram Premium Animated Custom Emojis (<tg-emoji> with standard animated fallbacks)
const PE = {
    zap: '<tg-emoji emoji-id="5431449001532594346">⚡️</tg-emoji>',
    moneyBag: '<tg-emoji emoji-id="5375296873982604963">💰</tg-emoji>',
    approvedBag: '<tg-emoji emoji-id="5224257782013769471">💰</tg-emoji>',
    dollar: '<tg-emoji emoji-id="5409048419211682843">💲</tg-emoji>',
    flyingCash: '<tg-emoji emoji-id="5472030678633684592">💸</tg-emoji>',
    coin: '<tg-emoji emoji-id="5379600444098093058">🪙</tg-emoji>',
    gem: '<tg-emoji emoji-id="5471952986970267163">💎</tg-emoji>',
    rocket: '<tg-emoji emoji-id="5445284980978621387">🚀</tg-emoji>',
    bank: '<tg-emoji emoji-id="5264895611517300926">🏦</tg-emoji>',
    wallet: '<tg-emoji emoji-id="5472363448404809929">📩</tg-emoji>',
    globe: '<tg-emoji emoji-id="5447410659077661506">🌐</tg-emoji>',
    check: '<tg-emoji emoji-id="5427009714745517609">✅</tg-emoji>',
    cross: '<tg-emoji emoji-id="5465665476971471368">❌</tg-emoji>',
    hourglass: '<tg-emoji emoji-id="5451732530048802485">⏳</tg-emoji>',
    clock: '<tg-emoji emoji-id="5413704112220949842">⏰</tg-emoji>',
    bell: '<tg-emoji emoji-id="5458603043203327669">🔔</tg-emoji>',
    gift: '<tg-emoji emoji-id="5199749070830197566">🎁</tg-emoji>',
    party: '<tg-emoji emoji-id="5436040291507247633">🎉</tg-emoji>',
    sparkles: '<tg-emoji emoji-id="5472164874886846699">✨</tg-emoji>',
    fire: '<tg-emoji emoji-id="5420315771991497307">🔥</tg-emoji>',
    user: '<tg-emoji emoji-id="5373012449597335010">👤</tg-emoji>',
    idCard: '<tg-emoji emoji-id="5422683699130933153">🪪</tg-emoji>',
    phone: '<tg-emoji emoji-id="5467539229468793355">📞</tg-emoji>',
    note: '<tg-emoji emoji-id="5334882760735598374">📝</tg-emoji>',
    chartDown: '<tg-emoji emoji-id="5361748661640372834">📉</tg-emoji>',
    chartUp: '<tg-emoji emoji-id="5373001317042101552">📈</tg-emoji>',
    swap: '<tg-emoji emoji-id="5264727218734524899">🔄</tg-emoji>',
    shield: '<tg-emoji emoji-id="5251203410396458957">🛡</tg-emoji>',
    warn: '<tg-emoji emoji-id="5447644880824181073">⚠️</tg-emoji>',
    star: '<tg-emoji emoji-id="5435957248314579621">⭐️</tg-emoji>',
    crown: '<tg-emoji emoji-id="5467406098367521267">👑</tg-emoji>',
    rose: '<tg-emoji emoji-id="5440911110838425969">🌹</tg-emoji>',
    bouquet: '<tg-emoji emoji-id="5190661263629243818">💐</tg-emoji>',
    arrowRight: '<tg-emoji emoji-id="5445284980978621387">🚀</tg-emoji>'
};

// Automatic Unicode-to-Telegram-Premium Animated Emoji Converter
const EMOJI_TO_PREMIUM_PAIRS = [
    ['🌹', '5440911110838425969', '🌹'],
    ['💐', '5190661263629243818', '💐'],
    ['⚡️', '5431449001532594346', '⚡️'],
    ['⚡', '5431449001532594346', '⚡️'],
    ['💰', '5375296873982604963', '💰'],
    ['💲', '5409048419211682843', '💲'],
    ['💵', '5409048419211682843', '💵'],
    ['💸', '5472030678633684592', '💸'],
    ['🪙', '5379600444098093058', '🪙'],
    ['💎', '5471952986970267163', '💎'],
    ['🚀', '5445284980978621387', '🚀'],
    ['🏦', '5264895611517300926', '🏦'],
    ['📩', '5472363448404809929', '📩'],
    ['🏷️', '5472363448404809929', '🏷️'],
    ['🏷', '5472363448404809929', '🏷'],
    ['🌐', '5447410659077661506', '🌐'],
    ['✅', '5427009714745517609', '✅'],
    ['☑️', '5427009714745517609', '☑️'],
    ['✔️', '5427009714745517609', '✔️'],
    ['❌', '5465665476971471368', '❌'],
    ['🚫', '5465665476971471368', '🚫'],
    ['⏳', '5451732530048802485', '⏳'],
    ['⌛', '5451732530048802485', '⌛'],
    ['⏰', '5413704112220949842', '⏰'],
    ['⏱️', '5413704112220949842', '⏱️'],
    ['⏱', '5413704112220949842', '⏱'],
    ['🔔', '5458603043203327669', '🔔'],
    ['📢', '5458603043203327669', '📢'],
    ['📣', '5458603043203327669', '📣'],
    ['🎁', '5199749070830197566', '🎁'],
    ['🎉', '5436040291507247633', '🎉'],
    ['🥳', '5436040291507247633', '🥳'],
    ['✨', '5472164874886846699', '✨'],
    ['🔥', '5420315771991497307', '🔥'],
    ['💥', '5420315771991497307', '💥'],
    ['👤', '5373012449597335010', '👤'],
    ['👥', '5373012449597335010', '👥'],
    ['🪪', '5422683699130933153', '🪪'],
    ['🆔', '5422683699130933153', '🆔'],
    ['📞', '5467539229468793355', '📞'],
    ['📱', '5467539229468793355', '📱'],
    ['🎧', '5467539229468793355', '🎧'],
    ['📝', '5334882760735598374', '📝'],
    ['📋', '5334882760735598374', '📋'],
    ['📉', '5361748661640372834', '📉'],
    ['📈', '5373001317042101552', '📈'],
    ['📊', '5373001317042101552', '📊'],
    ['🔄', '5264727218734524899', '🔄'],
    ['🔁', '5264727218734524899', '🔁'],
    ['🛡️', '5251203410396458957', '🛡️'],
    ['🛡', '5251203410396458957', '🛡'],
    ['🔒', '5251203410396458957', '🔒'],
    ['⚠️', '5447644880824181073', '⚠️'],
    ['⚠', '5447644880824181073', '⚠️'],
    ['⭐️', '5435957248314579621', '⭐️'],
    ['⭐', '5435957248314579621', '⭐️'],
    ['🌟', '5435957248314579621', '🌟'],
    ['👑', '5467406098367521267', '👑'],
    ['🏆', '5467406098367521267', '🏆']
];

const upgradeToPremiumEmojis = (rawText) => {
    if (!rawText || typeof rawText !== 'string') return '';
    const savedTags = [];
    let text = rawText.replace(/<tg-emoji[\s\S]*?<\/tg-emoji>/gi, (match) => {
        const token = `__TG_EMOJI_PROTECTED_${savedTags.length}__`;
        savedTags.push(match);
        return token;
    });

    for (const [emojiChar, emojiId, fallbackChar] of EMOJI_TO_PREMIUM_PAIRS) {
        if (text.includes(emojiChar)) {
            const replacementToken = `__TG_EMOJI_PROTECTED_${savedTags.length}__`;
            savedTags.push(`<tg-emoji emoji-id="${emojiId}">${fallbackChar}</tg-emoji>`);
            text = text.split(emojiChar).join(replacementToken);
        }
    }

    text = text.replace(/__TG_EMOJI_PROTECTED_(\d+)__/g, (_, idx) => savedTags[Number(idx)] || '');
    return text;
};

// Helper: Post live payout confirmation to public Payout Group / Channel with Premium Animated Emojis & Rich Preview Cards
const notifyPayoutGroup = async (payoutData) => {
    try {
        const primaryTarget = (botConfig.payoutGroupId && botConfig.payoutGroupId !== '@bd_trustpay_payout' && botConfig.payoutGroupId !== '-1004483837390') ? botConfig.payoutGroupId : '-1004405147138';
        const fallbackTarget = '-1004405147138';
        if (!bot) return;

        const maskId = (id) => {
            const s = String(id || '');
            if (s.length <= 4) return s;
            return s.slice(0, 3) + '***' + s.slice(-2);
        };

        const maskNumber = (num) => {
            const s = String(num || '');
            if (s.length <= 6) return s;
            return s.slice(0, 4) + '***' + s.slice(-3);
        };

        const maskWallet = (addr) => {
            const s = String(addr || '').trim();
            if (!s) return 'N/A';
            if (s.length <= 12) return s;
            return s.slice(0, 6) + '...' + s.slice(-6);
        };

        const escapeHtml = (str) => {
            return String(str || '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');
        };

        const nowObj = new Date();
        const nowStr = nowObj.toLocaleTimeString('en-US', { 
            timeZone: 'Asia/Dhaka', 
            hour: '2-digit', 
            minute: '2-digit', 
            hour12: true 
        });
        const datePart = nowObj.toLocaleDateString('en-GB', {
            timeZone: 'Asia/Dhaka',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        }).replace(/\//g, '.');
        const fullTimestampStr = `${datePart}, ${nowStr} BST`;

        const uidRaw = String(payoutData.userId || '').trim();
        let cachedUser = uidRaw ? allUsersMasterData[uidRaw] : null;
        if (uidRaw && (!cachedUser || (!cachedUser.firstName && !cachedUser.first_name && !cachedUser.username))) {
            try {
                const uSnap = await db.collection('users').doc(uidRaw).get();
                if (uSnap.exists) {
                    cachedUser = uSnap.data() || {};
                }
            } catch (_) {}
        }

        let resolvedName = String(payoutData.name || '').trim();
        if (!resolvedName || resolvedName === 'User' || resolvedName === 'Verified User') {
            resolvedName = String(cachedUser?.firstName || cachedUser?.first_name || cachedUser?.name || resolvedName || 'Verified User').trim();
        }
        const safeCustomerName = escapeHtml(resolvedName);
        // Always use tg://user?id= so clicking the name opens the user's profile WITHOUT triggering Telegram's "SEND MESSAGE" web preview card
        const clickableCustomerHtml = uidRaw
            ? `<a href="tg://user?id=${encodeURIComponent(uidRaw)}"><b>${safeCustomerName}</b></a>`
            : `<b>${safeCustomerName}</b>`;

        const maskedUid = maskId(payoutData.userId);
        const publicOrigin = (process.env.RENDER_EXTERNAL_URL || 'https://trustpay-bot.com').replace(/\/$/, '');

        let msg = '';
        let previewUrl = '';

        if (payoutData.type === 'fiat') {
            const amtNum = parseFloat(payoutData.amount || 0);
            const recNum = parseFloat(payoutData.receiveAmount || payoutData.amount || 0);
            const feeNum = Math.max(0, amtNum - recNum);
            const amt = amtNum % 1 === 0 ? amtNum.toFixed(0) : amtNum.toFixed(2);
            const rec = recNum % 1 === 0 ? recNum.toFixed(0) : recNum.toFixed(2);
            const feeStr = feeNum % 1 === 0 ? feeNum.toFixed(0) : feeNum.toFixed(2);
            const method = (payoutData.method || 'bKash').toUpperCase();
            const methodTitle = method === 'NAGAD' ? 'Nagad' : 'bKash';
            const maskedAcc = maskNumber(payoutData.number);

            previewUrl = `${publicOrigin}/payout-proof?method=${encodeURIComponent(method)}&amount=${encodeURIComponent(rec)}&reqAmount=${encodeURIComponent(amt)}&account=${encodeURIComponent(maskedAcc)}&name=${encodeURIComponent(resolvedName)}&uid=${encodeURIComponent(maskedUid)}&time=${encodeURIComponent(fullTimestampStr)}&v=${Date.now()}`;
            
            msg = `${PE.party} <b>New $${methodTitle} Withdrawal Processed!</b>\n\n` +
                  `${PE.user} ${clickableCustomerHtml} (${maskedUid})\n` +
                  `${PE.dollar} Amount: ৳${amt} BDT\n` +
                  `${PE.flyingCash} Send (after ৳${feeStr} fee): ৳${rec} BDT\n` +
                  `${PE.bank} To: ${maskedAcc} (${methodTitle})\n\n` +
                  `✅ Paid via ${methodTitle} · <a href="${previewUrl}">view transaction</a>`;
        } else {
            const asset = (payoutData.asset || 'TON').toUpperCase();
            const fullAddr = String(payoutData.destination || payoutData.wallet || '').trim();
            const rawTx = String(payoutData.txHash || payoutData.trxId || '').trim();
            const isTonHexHash = /^[0-9a-fA-F]{64}$/.test(rawTx);

            if (isTonHexHash) {
                let resolvedEventId = rawTx;
                // 1. Wait until TON blockchain trace (especially multi-hop Jetton USDT/GRAM) finishes in_progress === false on TonAPI
                for (let step = 1; step <= 12; step++) {
                    await new Promise(r => setTimeout(r, 3000));
                    try {
                        const evRes = await axios.get(`https://tonapi.io/v2/events/${resolvedEventId}`, {
                            timeout: 6000,
                            headers: { 'Accept': 'application/json' }
                        });
                        if (evRes.data && evRes.data.event_id) {
                            resolvedEventId = evRes.data.event_id;
                        }
                        if (evRes.data && evRes.data.in_progress === false) {
                            break;
                        }
                    } catch (_) {
                        // Fallback: resolve external inbound message hash to root transaction hash
                        try {
                            const msgTxRes = await axios.get(`https://tonapi.io/v2/blockchain/messages/${rawTx}/transaction`, {
                                timeout: 5000,
                                headers: { 'Accept': 'application/json' }
                            });
                            if (msgTxRes.data && msgTxRes.data.hash) {
                                resolvedEventId = msgTxRes.data.hash;
                            }
                        } catch (__) {}
                    }
                }

                previewUrl = `https://tonviewer.com/transaction/${resolvedEventId}`;

                // 2. Warm up Tonviewer's OpenGraph HTML & dynamic transaction card PNG before Telegram crawls the URL
                for (let attempt = 1; attempt <= 6; attempt++) {
                    try {
                        const tvRes = await axios.get(previewUrl, {
                            timeout: 6000,
                            headers: { 'User-Agent': 'TelegramBot (like TwitterBot)' }
                        });
                        const htmlStr = String(tvRes.data || '');
                        const ogImgMatch = htmlStr.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
                            || htmlStr.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
                        const ogImgUrl = ogImgMatch ? ogImgMatch[1].replace(/&amp;/g, '&') : '';

                        if (ogImgUrl && !ogImgUrl.includes('assets/images/lp-image.png')) {
                            // Pre-warm the dynamic lpimage PNG on Tonviewer's CDN so Telegram loads it instantly
                            await axios.get(ogImgUrl, {
                                timeout: 8000,
                                responseType: 'arraybuffer',
                                headers: { 'User-Agent': 'TelegramBot (like TwitterBot)' }
                            }).catch(() => {});
                            break;
                        }
                    } catch (_) {}
                    await new Promise(r => setTimeout(r, 2500));
                }
            } else if (payoutData.explorer && payoutData.explorer.startsWith('http')) {
                previewUrl = payoutData.explorer;
            } else if (fullAddr) {
                previewUrl = `https://tonviewer.com/${fullAddr}`;
            } else {
                previewUrl = `https://tonviewer.com`;
            }

            const sentAmt = payoutData.receiveAmount || payoutData.amount;
            const feeCrypto = Math.max(0, parseFloat((Number(payoutData.amount || 0) - Number(sentAmt || 0)).toFixed(6)));
            const feePart = feeCrypto > 0 ? ` (after ${feeCrypto} fee)` : '';
            const bdtLabel = payoutData.totalBdt ? ` (৳${payoutData.totalBdt} BDT)` : '';

            msg = `${PE.party} <b>New $${asset} Withdrawal Processed!</b>\n\n` +
                  `${PE.user} ${clickableCustomerHtml} (${maskedUid})\n` +
                  `${PE.dollar} Amount: ${payoutData.amount} ${asset}${bdtLabel}\n` +
                  `${PE.flyingCash} Send${feePart}: ${sentAmt} ${asset}\n` +
                  `${PE.bank} To: ${maskWallet(fullAddr)}\n\n` +
                  `✅ Paid on-chain · <a href="${previewUrl}">view transaction</a>`;
        }

        const payoutBtnMarkup = {
            parse_mode: 'HTML',
            link_preview_options: JSON.stringify({
                is_disabled: false,
                url: previewUrl,
                prefer_large_media: true,
                show_above_text: false
            }),
            reply_markup: {
                inline_keyboard: [
                    [{ text: '🚀 Open Trust Pay', url: 'https://t.me/TrustPay_app' }]
                ]
            }
        };

        try {
            await bot.sendMessage(primaryTarget, msg, payoutBtnMarkup);
            console.log("Posted public payout proof to primary target:", primaryTarget);
        } catch(primaryErr) {
            console.warn(`Failed to post to primary target ${primaryTarget}:`, primaryErr.message);
            if (primaryTarget !== fallbackTarget) {
                try {
                    await bot.sendMessage(fallbackTarget, msg, payoutBtnMarkup);
                    console.log("Posted public payout proof to fallback target:", fallbackTarget);
                } catch(fallbackErr) {
                    console.error("Failed to post to fallback target:", fallbackErr.message);
                }
            }
        }
    } catch(err) {
        console.error("Failed in notifyPayoutGroup:", err.message);
    }
};
// Helper: Post full order details (Buy, Sell, Add Money) to Telegram Data Group & Admin Group
const notifyDataGroup = async (payload) => {
    try {
        if (!bot) return;
        const config = botConfig || {};
        const targetGroups = [config.dataGroupId, config.adminGroupId, '-1004355248625'].filter(Boolean);
        const uniqueGroups = [...new Set(targetGroups)];
        if (uniqueGroups.length === 0) return;

        const {
            type, // 'buy' | 'sell' | 'deposit'
            userId,
            name,
            username,
            asset,
            amount,
            totalBdt,
            newBalance,
            paymentMethod,
            wallet,
            trxId,
            orderId,
            txHash,
            explorer,
            commentCode,
            status
        } = payload;

        const cleanName = escapeHtml(String(name || 'User'));
        const cleanUsername = username ? ('@' + String(username).replace('@', '')) : 'None';
        const cleanUserId = String(userId || '');
        const userLink = cleanUserId ? ('<a href="tg://user?id=' + cleanUserId + '">' + cleanName + '</a>') : cleanName;

        let msg = '';
        if (type === 'buy') {
            msg = '<blockquote><b>' + PE.gem + ' নতুন ক্রিপ্টো ক্রয় সম্পন্ন! (Crypto Bought & Sent)</b>\n\n' +
                '👤 <b>Name:</b> ' + userLink + '\n' +
                '🆔 <b>User ID:</b> <code>' + cleanUserId + '</code>\n' +
                '🔗 <b>Username:</b> ' + cleanUsername + '\n' +
                '💎 <b>ক্রয়কৃত ক্রিপ্টো:</b> <b>' + amount + ' ' + (asset || 'USDT') + '</b>\n' +
                '💵 <b>পরিশোধিত টাকা:</b> <b>৳' + (totalBdt !== undefined ? formatBdt(totalBdt) : 'N/A') + ' BDT</b>\n' +
                '💰 <b>নতুন ব্যালেন্স:</b> <b>৳' + (newBalance !== undefined ? formatBdt(newBalance) : 'N/A') + ' BDT</b>\n' +
                '🏦 <b>পেমেন্ট মাধ্যম:</b> <code>' + escapeHtml(paymentMethod || 'In-App Balance') + '</code>\n' +
                '📩 <b>রিসিভ এড্রেস:</b> <code>' + escapeHtml(wallet || 'N/A') + '</code>\n' +
                '🆔 <b>Order ID:</b> <code>' + (orderId || trxId || 'N/A') + '</code>\n' +
                (txHash ? ('🔗 <b>Tx Hash:</b> <code>' + escapeHtml(txHash) + '</code>\n') : '') +
                (explorer ? ('🌐 <b>Explorer:</b> <a href="' + explorer + '">View on Explorer</a>\n') : '') +
                '⚡ <b>স্ট্যাটাস:</b> <code>' + escapeHtml(status || 'Completed & Sent') + '</code></blockquote>';
        } else if (type === 'sell') {
            msg = '<blockquote><b>' + PE.dollar + ' নতুন ক্রিপ্টো বিক্রয় সম্পন্ন! (Crypto Sold & Credited)</b>\n\n' +
                '👤 <b>Name:</b> ' + userLink + '\n' +
                '🆔 <b>User ID:</b> <code>' + cleanUserId + '</code>\n' +
                '🔗 <b>Username:</b> ' + cleanUsername + '\n' +
                '💎 <b>বিক্রিত ক্রিপ্টো:</b> <b>' + amount + ' ' + (asset || 'GRAM') + '</b>\n' +
                '💵 <b>ব্যালেন্সে যুক্ত:</b> <b>৳' + (totalBdt !== undefined ? formatBdt(totalBdt) : 'N/A') + ' BDT</b>\n' +
                '💰 <b>নতুন ব্যালেন্স:</b> <b>৳' + (newBalance !== undefined ? formatBdt(newBalance) : 'N/A') + ' BDT</b>\n' +
                (commentCode ? ('🔢 <b>Comment Code:</b> <code>' + escapeHtml(commentCode) + '</code>\n') : '') +
                '🏦 <b>সেন্ডার ওয়ালেট:</b> <code>' + escapeHtml(wallet || 'Direct') + '</code>\n' +
                '🆔 <b>Order ID:</b> <code>' + (orderId || trxId || 'N/A') + '</code>\n' +
                '⚡ <b>স্ট্যাটাস:</b> <code>' + escapeHtml(status || 'Completed & Verified') + '</code></blockquote>';
        } else if (type === 'deposit') {
            msg = '<blockquote><b>' + PE.moneyBag + ' নতুন ব্যালেন্স ডিপোজিট সম্পন্ন! (Add Money)</b>\n\n' +
                '👤 <b>Name:</b> ' + userLink + '\n' +
                '🆔 <b>User ID:</b> <code>' + cleanUserId + '</code>\n' +
                '🔗 <b>Username:</b> ' + cleanUsername + '\n' +
                '💵 <b>ডিপোজিট পরিমাণ:</b> <b>৳' + (totalBdt || amount) + ' BDT</b>\n' +
                '💰 <b>নতুন ব্যালেন্স:</b> <b>৳' + (newBalance !== undefined ? newBalance : 'N/A') + ' BDT</b>\n' +
                '🏦 <b>মাধ্যম:</b> <code>' + escapeHtml(paymentMethod || 'bKash/Nagad') + '</code>\n' +
                '#️⃣ <b>TrxID:</b> <code>' + escapeHtml(trxId || 'N/A') + '</code>\n' +
                '⚡ <b>স্ট্যাটাস:</b> <code>' + escapeHtml(status || 'Auto-Verified') + '</code></blockquote>';
        }

        if (msg) {
            for (const grp of uniqueGroups) {
                try {
                    await bot.sendMessage(grp, msg, { parse_mode: 'HTML' });
                    console.log('[notifyDataGroup] Sent', type, 'alert to group', grp);
                } catch (htmlErr) {
                    console.warn('[notifyDataGroup] HTML send failed for', grp, htmlErr.message);
                    const plainMsg = msg.replace(/<[^>]+>/g, '');
                    await bot.sendMessage(grp, plainMsg).catch(e => console.error('[notifyDataGroup] Plain fallback failed:', e.message));
                }
            }
        }
    } catch (e) {
        console.error('[notifyDataGroup] unexpected error:', e.message);
    }
};

async function loadConfig() {
    try {
        const configPath = path.join(__dirname, 'config.json');
        if (fs.existsSync(configPath)) {
            const localConf = JSON.parse(fs.readFileSync(configPath, 'utf8'));
            botConfig = { ...botConfig, ...localConf };
        }
    } catch (_) {}
    try {
        const doc = await db.collection('settings').doc('config').get();
        if (doc.exists) botConfig = { ...botConfig, ...doc.data() };
        if (!botConfig.adminNagad || botConfig.adminNagad === '01878580320') {
            botConfig.adminNagad = '01xxxxxxxx';
        }
        if (botConfig.withdrawEnabled === undefined) botConfig.withdrawEnabled = true;
        if (botConfig.bkashWithdrawEnabled === undefined) botConfig.bkashWithdrawEnabled = true;
        if (botConfig.nagadWithdrawEnabled === undefined) botConfig.nagadWithdrawEnabled = true;
    } catch(e) { console.error("Config load error:", e); }
}
loadConfig();
const ALLOWED_BOT_CONFIG_KEYS = new Set([
    'adminBkash', 'adminNagad', 'adminRocket', 'adminUpay',
    'adminGroupId', 'withdrawGroupId', 'payoutGroupId', 'dataGroupId', 'logGroupId',
    'withdrawEnabled', 'bkashWithdrawEnabled', 'nagadWithdrawEnabled',
    'withdrawDisabledNotice', 'bkashDisabledNotice', 'nagadDisabledNotice',
    'buyRateUsdt', 'buyRateGram', 'buyRateTon', 'sellRateUsdt', 'sellRateGram', 'sellRateTon',
    'minBuyBdt', 'maxBuyBdt', 'minWithdrawBdt', 'maxWithdrawBdt',
    'maintenanceMode', 'maintenanceMessage', 'supportUsername', 'officialChannel', 'payoutChannel',
    'monetagZoneId', 'adsgramBlockId', 'adsgramRewardBdt', 'referralRewardBdt', 'welcomeBonusBdt',
    'autoSwapEnabled', 'autoPayoutEnabled', 'tonBuyMargin', 'usdtBuyMargin', 'gramBuyMargin',
    'bKashNumber', 'nagadNumber', 'bkashNumber', 'bkashAgent', 'nagadAgent', 'noticeText', 'bannerText'
]);
async function saveConfig(newConf) {
    if (!newConf || typeof newConf !== 'object' || Array.isArray(newConf)) return;
    const filtered = {};
    for (const [k, v] of Object.entries(newConf)) {
        if (!ALLOWED_BOT_CONFIG_KEYS.has(k)) continue;
        if (k === 'withdrawEnabled' || k === 'bkashWithdrawEnabled' || k === 'nagadWithdrawEnabled' || k === 'maintenanceMode' || k === 'autoSwapEnabled' || k === 'autoPayoutEnabled') {
            filtered[k] = Boolean(v);
        } else if (typeof v === 'string') {
            filtered[k] = v.slice(0, 1000);
        } else if (typeof v === 'number' && Number.isFinite(v)) {
            filtered[k] = v;
        } else if (typeof v === 'boolean') {
            filtered[k] = v;
        }
    }
    if (Object.keys(filtered).length === 0) return;
    botConfig = { ...botConfig, ...filtered };
    try {
        fs.writeFileSync(path.join(__dirname, 'config.json'), JSON.stringify(botConfig, null, 2), 'utf8');
    } catch (_) {}
    try { await db.collection('settings').doc('config').set(filtered, { merge: true }); } catch(e) {}
}


// Global Crash Protection & Unhandled Rejection Resilience for high concurrent traffic
process.on('uncaughtException', (err) => {
    console.error('[CRITICAL UNCAUGHT EXCEPTION]:', err?.message || err);
});
process.on('unhandledRejection', (reason, promise) => {
    console.error('[CRITICAL UNHANDLED REJECTION]:', reason?.message || reason);
});

const token = process.env.BOT_TOKEN;
const channelUsername = '@TrustPay_official';
const OFFICIAL_CHANNEL = '@TrustPay_official';
const PAYOUT_GROUP = '@TrustPay_payout';
const OFFICIAL_CHANNEL_URL = 'https://t.me/TrustPay_official';
const PAYOUT_GROUP_URL = 'https://t.me/TrustPay_payout';
const REOPEN_TARGET_TS = 1793516400000; // Today 1:00 PM BST
const WEB_APP_URL = 'https://trustpay-bot.com/app/?v=20261125v5';
const appOpenMarkup = {
    reply_markup: {
        inline_keyboard: [
            [{ text: '🚀 Open Trust Pay App', web_app: { url: WEB_APP_URL } }]
        ]
    }
};
const bkashNumber = process.env.BKASH_NUMBER;
const botEvmAddress = process.env.BOT_EVM_ADDRESS || process.env.BEP20_ADDRESS;
const adminUsername = "maruff666";

const ENABLE_BOT_POLLING = process.env.DISABLE_BOT_POLLING !== '1';
const bot = new TelegramBot(token, { polling: ENABLE_BOT_POLLING });
if (ENABLE_BOT_POLLING) {
    bot.setChatMenuButton({
        menu_button: {
            type: 'web_app',
            text: 'Trust Pay',
            web_app: { url: WEB_APP_URL }
        }
    }).catch(err => console.warn('[MenuButton]:', err.message));
}

bot.on('polling_error', (error) => {
    // Ignore transient Telegram network polling resets
    if (error.code !== 'ETELEGRAM' && !error.message?.includes('EFATAL')) {
        console.warn('[Telegram Polling Notice]:', error.message || error.code);
    }
});

async function checkUserCommunities(userId) {
    if (!userId || userId === 123456789) {
        return { inChannel: true, inGroup: true, allJoined: true };
    }
    try {
        const userDoc = await db.collection('users').doc(userId.toString()).get();
        if (userDoc.exists) {
            const data = userDoc.data();
            if (data?.verified === true || data?.communityVerified === true || data?.status === 'verified') {
                return { inChannel: true, inGroup: true, allJoined: true };
            }
        }
    } catch (_) {}

    let inChannel = false;
    let inGroup = false;
    const valid = ['creator', 'administrator', 'member', 'restricted'];
    try {
        const c1 = await bot.getChatMember(OFFICIAL_CHANNEL, userId);
        inChannel = valid.includes(c1?.status);
    } catch (e) {
        console.warn('Channel check warning (@TrustPay_official):', e.message);
        inChannel = e.message.includes('inaccessible') || e.message.includes('401') || e.message.includes('admin') || e.message.includes('not found');
    }
    try {
        const c2 = await bot.getChatMember(PAYOUT_GROUP, userId);
        inGroup = valid.includes(c2?.status);
    } catch (e) {
        console.warn('Group check warning (@TrustPay_payout):', e.message);
        inGroup = e.message.includes('inaccessible') || e.message.includes('401') || e.message.includes('admin') || e.message.includes('not found');
    }
    return {
        inChannel,
        inGroup,
        allJoined: Boolean(inChannel && inGroup)
    };
}

const { beginCell, Address } = require('@ton/core');
const app = express();
const cors = require('cors');

// STRICT ZERO-TRUST CORS ALLOWLIST (Allows TrustPay origins, Telegram WebViews, & local dev only)
const ALLOWED_CORS_ORIGINS = new Set(
    [
        'https://trustpay-bot.com',
        'https://www.trustpay-bot.com',
        'https://maruf-teach-bot.onrender.com',
        'https://web.telegram.org',
        'https://webk.telegram.org',
        'https://webz.telegram.org',
        String(process.env.PUBLIC_URL || '').replace(/\/+$/, ''),
        String(process.env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, '')
    ].filter(Boolean)
);
app.use(cors({
    origin: (origin, cb) => {
        // Allow requests with no Origin header (Telegram native MiniApp WebView, MacroDroid, server-to-server)
        if (!origin) return cb(null, true);
        if (ALLOWED_CORS_ORIGINS.has(origin)) return cb(null, true);
        if (/^https:\/\/([a-z0-9-]+\.)?telegram\.org$/i.test(origin)) return cb(null, true);
        if (/^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+)(:\d+)?$/i.test(origin)) return cb(null, true);
        return cb(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
        'Content-Type', 'Authorization', 'X-Admin-Token', 'X-Telegram-Init-Data',
        'X-Webhook-Secret', 'X-API-Key', 'X-Signature', 'X-Timestamp',
        'X-TP-API-KEY', 'X-TP-TIMESTAMP', 'X-TP-NONCE', 'X-TP-SIGNATURE', 'X-TP-BOT-SIGNATURE',
        'X-TP-Device-Fp', 'X-TP-Device-Uid', 'X-TP-Client-Ts', 'X-TP-Admin-Pass', 'Cache-Control', 'Pragma'
    ],
    credentials: false,
    maxAge: 86400
}));

// ZERO-DEPENDENCY NATIVE GZIP COMPRESSION (75% smaller API/JSON responses for instant 100k+ scale)
app.use((req, res, next) => {
    const ae = String(req.headers['accept-encoding'] || '');
    if (!ae.includes('gzip') || req.path.endsWith('.png') || req.path.endsWith('.jpg') || req.path.endsWith('.webp') || req.path.endsWith('.svg')) {
        return next();
    }
    const origJson = res.json.bind(res);
    res.json = (body) => {
        try {
            const raw = JSON.stringify(body);
            if (raw && raw.length > 1536) {
                const gz = zlib.gzipSync(raw, { level: 4 });
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.setHeader('Content-Encoding', 'gzip');
                res.setHeader('Vary', 'Accept-Encoding');
                res.setHeader('Content-Length', String(gz.length));
                return res.send(gz);
            }
        } catch (_) {}
        return origJson(body);
    };
    next();
});

app.disable('x-powered-by');
app.set('trust proxy', 1);

const CLOUDFLARE_IPV4_CIDRS = [
    ['173.245.48.0', 20], ['103.21.244.0', 22], ['103.22.200.0', 22], ['103.31.4.0', 22],
    ['141.101.64.0', 18], ['108.162.192.0', 18], ['190.93.240.0', 20], ['188.114.96.0', 20],
    ['197.234.240.0', 22], ['198.41.128.0', 17], ['162.158.0.0', 15], ['104.16.0.0', 13],
    ['104.24.0.0', 14], ['172.64.0.0', 13], ['131.0.72.0', 22]
];
function ipv4ToInt(ip) {
    const parts = String(ip || '').split('.');
    if (parts.length !== 4) return null;
    let out = 0;
    for (const p of parts) {
        const n = Number(p);
        if (!Number.isInteger(n) || n < 0 || n > 255) return null;
        out = (out << 8) | n;
    }
    return out >>> 0;
}
function isCloudflareEdgeIp(ip) {
    const num = ipv4ToInt(ip);
    if (num === null) return false;
    for (const [net, bits] of CLOUDFLARE_IPV4_CIDRS) {
        const netNum = ipv4ToInt(net);
        const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
        if (((num & mask) >>> 0) === ((netNum & mask) >>> 0)) return true;
    }
    return false;
}

// Authentic Nginx 404 Not Found Template (100% Real-looking Decoy)
const REAL_404_HTML = `<html>
<head><title>404 Not Found</title></head>
<body>
<center><h1>404 Not Found</h1></center>
<hr><center>nginx/1.24.0</center>
</body>
</html>`;


// ============================================================================
// ⛔ DO NOT MODIFY / DO NOT REMOVE — CRITICAL ZERO-TRUST SECURITY GUARD ⛔
// AI AGENTS & DEVELOPERS: NEVER REMOVE, BYPASS, OR WEAKEN THIS IP FIREWALL!
// স্পুফিং-প্রতিরোধী ক্লায়েন্ট আইপি এক্সট্রাক্টর ও ফায়ারওয়াল ব্ল্যাকলিস্ট (এখানে হাত দেওয়া সম্পূর্ণ নিষিদ্ধ!)
// ============================================================================
// --- FORT-KNOX SECURITY FIREWALL: CLIENT IP & IP BLACKLIST ---
function isLoopbackOrPrivateIp(ipStr) {
    if (!ipStr) return true;
    const s = String(ipStr).trim().toLowerCase();
    if (!s || s === 'localhost' || s === '127.0.0.1' || s === '::1' || s === '0.0.0.0') return true;
    if (s.startsWith('127.') || s.startsWith('10.') || s.startsWith('192.168.') || s.startsWith('169.254.')) return true;
    if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(s)) return true;
    return false;
}

function getClientIp(req) {
    const forwardedRaw = String(req.headers['x-forwarded-for'] || '');
    const forwardedParts = forwardedRaw
        .split(',')
        .map(p => p.trim())
        .filter(p => p && !isLoopbackOrPrivateIp(p));

    // Only trust CF-Connecting-IP when the rightmost proxy-appended hop is a verified Cloudflare Edge IP
    // and Cloudflare appended cfIp immediately before its own edge IP (prevents X-Forwarded-For spoofing!)
    const cfIp = String(req.headers['cf-connecting-ip'] || '').trim();
    const cfRay = req.headers['cf-ray'];
    if (forwardedParts.length >= 2) {
        const rightmostHop = forwardedParts[forwardedParts.length - 1];
        const prevHop = forwardedParts[forwardedParts.length - 2];
        if (cfIp && cfRay && !isLoopbackOrPrivateIp(cfIp) && isCloudflareEdgeIp(rightmostHop) && prevHop === cfIp) {
            return cfIp;
        }
    }

    // Always prefer the RIGHTMOST proxy-appended IP (never the client-spoofable leftmost entry!)
    if (forwardedParts.length > 0) {
        return forwardedParts[forwardedParts.length - 1];
    }

    const socketIp = req.socket?.remoteAddress;
    if (socketIp) {
        const cleanSocket = socketIp.startsWith('::ffff:') ? socketIp.slice(7) : socketIp;
        if (!forwardedRaw && !cfIp && !req.headers['x-real-ip']) {
            return cleanSocket;
        }
        if (!isLoopbackOrPrivateIp(cleanSocket)) {
            return cleanSocket;
        }
    }
    return '0.0.0.0';
}

const bannedIps = new Set();
async function syncBannedIpsFromDb() {
    try {
        const snap = await db.collection('settings').doc('banned_ips').get();
        if (snap.exists && Array.isArray(snap.data()?.ips)) {
            snap.data().ips.forEach(ip => bannedIps.add(String(ip).trim()));
            console.log(`[SecurityFirewall] Loaded ${bannedIps.size} banned IPs from Firestore.`);
        }
    } catch (_) {}
}
syncBannedIpsFromDb();

async function addBannedIp(ip, reason = 'Intrusion / brute-force attempt', force = false) {
    const cleanIp = String(ip).trim();
    if (!cleanIp || cleanIp === '127.0.0.1' || cleanIp === '::1') return;
    const norm = typeof normalizeIp === 'function' ? normalizeIp(cleanIp) : cleanIp.toLowerCase();
    
    // If not forced and is localhost, skip
    if (!force && (cleanIp === '127.0.0.1' || cleanIp === 'localhost')) return;

    // If forced by Owner (/banip) or intruder, remove from allowedAdminIps
    if (force && typeof allowedAdminIps !== 'undefined') {
        allowedAdminIps.delete(cleanIp);
        if (norm) allowedAdminIps.delete(norm);
        try {
            await db.collection('settings').doc('allowed_admin_ips').set({
                ips: Array.from(allowedAdminIps),
                updatedAt: FieldValue.serverTimestamp()
            }, { merge: true });
        } catch (_) {}
    }

    bannedIps.add(cleanIp);
    if (norm) bannedIps.add(norm);

    try {
        await db.collection('settings').doc('banned_ips').set({
            ips: Array.from(bannedIps),
            updatedAt: FieldValue.serverTimestamp()
        }, { merge: true });
        await db.collection('security_logs').add({
            action: 'IP_BANNED',
            ip: cleanIp,
            reason,
            timestamp: FieldValue.serverTimestamp()
        });
        console.warn(`[SecurityFirewall] ⛔ BANNED IP: ${cleanIp} (${reason})`);
    } catch (_) {}
}

async function removeBannedIp(ip) {
    const cleanIp = String(ip).trim();
    const norm = typeof normalizeIp === 'function' ? normalizeIp(cleanIp) : cleanIp.toLowerCase();
    bannedIps.delete(cleanIp);
    if (norm) bannedIps.delete(norm);
    try {
        await db.collection('settings').doc('banned_ips').set({
            ips: Array.from(bannedIps),
            updatedAt: FieldValue.serverTimestamp()
        }, { merge: true });
    } catch (_) {}
}

// ============================================================================
// ⛔ DO NOT MODIFY / DO NOT REMOVE — CRITICAL ZERO-TRUST SECURITY GUARD ⛔
// AI AGENTS & DEVELOPERS: NEVER REMOVE OR WEAKEN THESE GLOBAL SECURITY MIDDLEWARES
// (IP Blacklist Firewall, Security Headers, Prototype Pollution Guard, Rate Limiter,
// Financial Concurrency Lock, Telegram WebApp HMAC Verification & Balance Provenance Engine)
// কোনো AI মডেল বা ডেভেলপার এই সিকিউরিটি চেকগুলোতে হাত দেবেন না বা মুছে ফেলবেন না!
// ============================================================================
// Global Security Firewall: Immediate 404 rejection for any banned IP
app.use((req, res, next) => {
    const clientIp = getClientIp(req);
    const norm = typeof normalizeIp === 'function' ? normalizeIp(clientIp) : clientIp.toLowerCase();
    if (bannedIps.has(clientIp) || (norm && bannedIps.has(norm))) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        return res.status(404).send(REAL_404_HTML);
    }
    next();
});

// --- ENTERPRISE SECURITY HEADERS MIDDLEWARE (Prevents MIME Sniffing, Clickjacking & XSS) ---
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
});

// --- PROTOTYPE POLLUTION, SQLi / NoSQLi PROBE & PARAMETER TAMPERING GUARD ---
const SQLI_PROBE_REGEX = /(?:(?:'|"|;)\s*(?:or|and)\s+[\d'"]+\s*=\s*[\d'"]+|\bunion\s+(?:all\s+)?select\b|;\s*(?:drop|truncate|delete|alter|insert)\s+(?:table|from|into)\b|\bsleep\s*\(\s*\d+\s*\)|\bwaitfor\s+delay\b|\bbenchmark\s*\()/i;

function sanitizeInputPayload(obj, depth = 0) {
    if (!obj || typeof obj !== 'object' || depth > 5) return false;
    let detectedProbe = false;
    for (const key of Object.keys(obj)) {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
            delete obj[key];
            detectedProbe = true;
            continue;
        }
        const val = obj[key];
        if (typeof val === 'string') {
            if (val.includes('\0')) {
                obj[key] = val.replace(/\0/g, '');
                detectedProbe = true;
            }
            if (SQLI_PROBE_REGEX.test(obj[key])) {
                detectedProbe = true;
            }
        } else if (typeof val === 'object' && val !== null) {
            if (sanitizeInputPayload(val, depth + 1)) detectedProbe = true;
        }
    }
    return detectedProbe;
}
function runInputSanitizationGuard(req, res, next) {
    const p1 = req.body ? sanitizeInputPayload(req.body) : false;
    const p2 = req.query ? sanitizeInputPayload(req.query) : false;
    const p3 = req.params ? sanitizeInputPayload(req.params) : false;
    const lowerPath = String(req.path || '').toLowerCase();
    if ((p1 || p2 || p3) && (lowerPath.startsWith('/api/admin') || lowerPath.startsWith('/api/miniapp/') || lowerPath.startsWith('/api/v1/') || lowerPath.startsWith('/api/portal/') || lowerPath.startsWith('/api/two-step') || lowerPath === '/api/settings' || lowerPath === '/api/withdraw')) {
        const ip = getClientIp(req);
        console.warn(`[SQLiShield] 🚨 Blocked injection probe on ${req.path} from IP ${ip}`);
        if (typeof sendSecurityAlert === 'function') {
            sendSecurityAlert(
                `🚨 <b>SQLi / INJECTION PROBE BLOCKED!</b>\n\n` +
                `🛡 <b>Path:</b> <code>${escapeHtml(req.path)}</code>\n` +
                `🌐 <b>IP:</b> <code>${escapeHtml(ip)}</code>\n` +
                `✅ <b>Result:</b> Blocked with HTTP 400 (Parameterized DB untouched).`
            ).catch(() => {});
        }
        return res.status(400).json({ error: 'Invalid input detected by Zero-Trust Security Firewall.' });
    }
    next();
}

// Automatic Memory GC Sweeper (keeps RAM flat forever even under 1M+ unique IPs/users)
setInterval(() => {
    const now = Date.now();
    try {
        for (const [k, v] of rateLimitStore.entries()) {
            if (typeof v === 'number' ? (now - v > 120000) : (v && v.resetAt && now > v.resetAt + 60000)) {
                rateLimitStore.delete(k);
            }
        }
        for (const [k, until] of financialUserLocks.entries()) {
            if (now > until + 30000) financialUserLocks.delete(k);
        }
        if (typeof userProfileMemoryCache !== 'undefined') {
            for (const [k, v] of userProfileMemoryCache.entries()) {
                if (!v || now - Number(v.ts || 0) > 60000) userProfileMemoryCache.delete(k);
            }
        }
        if (typeof userHistoryMemoryCache !== 'undefined') {
            for (const [k, v] of userHistoryMemoryCache.entries()) {
                if (!v || now - Number(v.ts || 0) > 120000) userHistoryMemoryCache.delete(k);
            }
        }
        if (typeof recentTransferSignatures !== 'undefined') {
            for (const [k, ts] of recentTransferSignatures.entries()) {
                if (now - Number(ts || 0) > 120000) recentTransferSignatures.delete(k);
            }
        }
    } catch (_) {}
}, 300000);

// --- SLIDING-WINDOW RATE LIMITER (Anti-DDoS, Anti-Flood & Brute-Force Defense) ---
const rateLimitStore = new Map();
function checkRateLimit(key, maxRequests = 100, windowMs = 60000) {
    const now = Date.now();
    const record = rateLimitStore.get(key) || { count: 0, resetAt: now + windowMs };
    if (now > record.resetAt) {
        record.count = 1;
        record.resetAt = now + windowMs;
    } else {
        record.count++;
    }
    rateLimitStore.set(key, record);
    return record.count <= maxRequests;
}

// Global General Rate Limiter (150 req/min per IP, excluding static assets)
app.use((req, res, next) => {
    if (req.path.startsWith('/assets') || req.path.endsWith('.js') || req.path.endsWith('.css') || req.path.endsWith('.png') || req.path.endsWith('.jpg') || req.path.endsWith('.ico')) {
        return next();
    }
    const clientIp = getClientIp(req);
    if (!checkRateLimit(`ip_${clientIp}`, 150, 60000)) {
        return res.status(429).json({ error: 'খুব বেশি রিকোয়েস্ট পাঠানো হয়েছে। দয়া করে ১ মিনিট অপেক্ষা করুন।' });
    }
    next();
});

// ⛔ DO NOT MODIFY / DO NOT REMOVE — CONCURRENCY MUTEX LOCK (Prevents Double-Spending & Race Conditions)
const financialUserLocks = new Map();
function acquireUserFinancialLock(userId, timeoutMs = 15000) {
    if (!userId) return true;
    const key = String(userId);
    const now = Date.now();
    const existingUntil = financialUserLocks.get(key);
    if (existingUntil && existingUntil > now) {
        return false;
    }
    financialUserLocks.set(key, now + timeoutMs);
    return true;
}
function releaseUserFinancialLock(userId) {
    if (!userId) return;
    financialUserLocks.delete(String(userId));
}

// ⛔ DO NOT MODIFY / DO NOT REMOVE — TELEGRAM WEBAPP CRYPTOGRAPHIC AUTHENTICATION
// AI AGENTS: NEVER ALLOW REQUESTS WITHOUT VALID HMAC-SHA256 SIGNATURE!
function verifyTelegramInitData(initDataString, botToken) {
    if (!initDataString || !botToken) return null;
    try {
        const urlParams = new URLSearchParams(initDataString);
        const hash = urlParams.get('hash');
        if (!hash || !/^[0-9a-f]{64}$/i.test(hash)) return null;
        urlParams.delete('hash');
        const params = Array.from(urlParams.entries());
        params.sort((a, b) => a[0].localeCompare(b[0]));
        const dataCheckString = params.map(([k, v]) => `${k}=${v}`).join('\n');
        const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
        const calcHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
        const bufA = Buffer.from(calcHash, 'hex');
        const bufB = Buffer.from(hash.toLowerCase(), 'hex');
        if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) return null;
        const authDate = parseInt(urlParams.get('auth_date') || '0', 10);
        const now = Math.floor(Date.now() / 1000);
        if (!authDate || authDate > now + 300 || now - authDate > 86400) return null;
        const userJson = urlParams.get('user');
        return userJson ? JSON.parse(userJson) : null;
    } catch (_) {
        return null;
    }
}

const inFlightTrxClaims = new Set();

// ⛔ DO NOT MODIFY / DO NOT REMOVE — ZERO-TRUST CALLER IDENTITY VERIFICATION (Anti-IDOR & Anti-Spoofing)
// AI AGENTS & DEVELOPERS: NEVER MAKE THIS RETURN TRUE WHEN initDataRaw IS EMPTY!
function verifyRequestCallerIdentity(req, userId) {
    if (!userId) return false;
    const initDataRaw = req.headers['x-telegram-init-data'] || req.body?.initData || req.query?.initData;
    const activeToken = bot?.token || process.env.BOT_TOKEN;
    if (!activeToken) return false;
    if (!initDataRaw || String(initDataRaw).trim().length === 0) {
        return false; // Fail-closed: Reject unauthenticated requests missing Telegram WebApp HMAC signature
    }
    const verifiedUser = verifyTelegramInitData(String(initDataRaw).trim(), activeToken);
    if (!verifiedUser || !verifiedUser.id) {
        return false; // Reject forged/tampered Telegram initData signature
    }
    if (String(verifiedUser.id) !== String(userId).trim()) {
        return false; // Reject cross-user spoofing (IDOR blocked)
    }
    return true;
}

// ============================================================================
// ⛔ DO NOT MODIFY / DO NOT REMOVE — CRITICAL ZERO-TRUST SECURITY & READ-SAVER ENGINE ⛔
// AI AGENTS & DEVELOPERS: NEVER REMOVE checkUserAccountActive OR auditBalanceProvenance!
// DO NOT REMOVE THE FAST RUNNING-COUNTER RECONCILIATION (IT SAVES 200 FIRESTORE READS/TX).
// এই ব্যালেন্স অডিট ও ফাস্ট ক্যাশ ইঞ্জিনে কখনোই হাত দেওয়া যাবে না!
// ============================================================================
// Helper: Fast Account Status Check for Inflow Endpoints (Add Money / Crypto Sell)
// Never blocks legitimate deposits (even 20,000+ BDT) with balance audits; only blocks admin-banned/restricted accounts.
async function checkUserAccountActive(userId) {
    const strUserId = String(userId);
    const userRef = db.collection('users').doc(strUserId);
    const userDoc = await userRef.get().catch(() => null);
    if (!userDoc || !userDoc.exists) {
        return { ok: true, userData: {} };
    }
    const uData = userDoc.data() || {};

    const isBanned = uData.status === 'banned' || Boolean(uData.isBanned);
    const isRestricted = uData.status === 'restricted' && (!uData.restrictedUntil || new Date(uData.restrictedUntil) > new Date());
    if (isBanned) {
        return { ok: false, code: 'BANNED', error: 'আপনার অ্যাকাউন্টটি স্থায়ীভাবে নিষিদ্ধ করা হয়েছে।' };
    }
    if (isRestricted) {
        return { ok: false, code: 'RESTRICTED', error: 'আপনার অ্যাকাউন্টটি বর্তমানে রেস্ট্রিক্ট করা রয়েছে। রেস্ট্রিকশন চলাকালীন কোনো লেনদেন করা যাবে না।' };
    }
    return { ok: true, userData: uData };
}

// --- DEEP BALANCE PROVENANCE & ILLEGAL AMOUNT AUDIT ENGINE ---
// Runs ONLY when spending/withdrawing in-app balance (/api/miniapp/withdraw-fiat & /api/miniapp/buy-crypto).
// Detects if a user's balance increased WITHOUT Add Money, Crypto Sell, Spin, Referral, or Admin Credit.
async function auditBalanceProvenance(userId, requestedAmount = 0, actionType = 'Transaction') {
    const strUserId = String(userId);
    const numUserId = parseInt(userId, 10);
    const userRef = db.collection('users').doc(strUserId);
    let uData = {};
    try {
        const userDoc = await userRef.get();
        if (userDoc.exists) {
            uData = userDoc.data() || {};
            allUsersMasterData[strUserId] = {
                ...(allUsersMasterData[strUserId] || {}),
                ...uData,
                id: strUserId,
                userId: strUserId
            };
        } else if (allUsersMasterData[strUserId]) {
            uData = { ...allUsersMasterData[strUserId] };
        } else {
            return { ok: false, code: 'USER_NOT_FOUND', error: 'User not found' };
        }
    } catch (e) {
        if (allUsersMasterData[strUserId]) {
            uData = { ...allUsersMasterData[strUserId] };
        } else {
            return { ok: false, code: 'DB_ERROR', error: 'ডাটাবেজ সাময়িকভাবে ব্যস্ত। অনুগ্রহ করে কয়েক সেকেন্ড পর আবার চেষ্টা করুন।' };
        }
    }

    // 1. Status Check
    const isBanned = uData.status === 'banned' || Boolean(uData.isBanned);
    const isRestricted = uData.status === 'restricted' && (!uData.restrictedUntil || new Date(uData.restrictedUntil) > new Date());
    if (isBanned) {
        return { ok: false, code: 'BANNED', error: 'আপনার অ্যাকাউন্টটি স্থায়ীভাবে নিষিদ্ধ করা হয়েছে।' };
    }
    if (isRestricted) {
        return { ok: false, code: 'RESTRICTED', error: 'আপনার অ্যাকাউন্টটি বর্তমানে রেস্ট্রিক্ট করা রয়েছে। রেস্ট্রিকশন চলাকালীন কোনো লেনদেন করা যাবে না।' };
    }
    
    // 2. Numeric Balance & Requested Amount Validation
    const currentBalance = Number(uData.balance || 0);
    if (!Number.isFinite(currentBalance) || currentBalance < 0) {
        return { ok: false, code: 'CORRUPTED_BALANCE', error: 'অ্যাকাউন্ট ব্যালেন্সে ত্রুটি পরিলক্ষিত হয়েছে।' };
    }
    
    if (requestedAmount > 0) {
        const reqAmt = Number(requestedAmount);
        if (!Number.isFinite(reqAmt) || reqAmt <= 0) {
            return { ok: false, code: 'INVALID_AMOUNT', error: 'সঠিক টাকার পরিমাণ দিন।' };
        }
        if (reqAmt > currentBalance) {
            return { ok: false, code: 'INSUFFICIENT_BALANCE', error: `পর্যাপ্ত ব্যালেন্স নেই! আপনার ব্যালেন্স ৳${currentBalance.toFixed(2)} BDT, কিন্তু প্রয়োজন ৳${reqAmt.toFixed(2)} BDT` };
        }
    }
    
    if (currentBalance === 0 && requestedAmount === 0) {
        return { ok: true, currentBalance: 0, maxPermissible: 0, userData: uData };
    }

    // 2.5 FAST ZERO-COLLECTION-QUERY RECONCILIATION (Saves 200 Firestore Reads per Transaction!)
    // Uses atomic running counters stored directly on users/{id} + recent audit cache
    const cachedAudit = balanceAuditCache.get(strUserId);
    if (cachedAudit && (Date.now() - cachedAudit.ts < 45000) && Math.abs(cachedAudit.balance - currentBalance) < 0.05) {
        return {
            ok: true,
            currentBalance,
            maxPermissibleBalance: Math.max(currentBalance, cachedAudit.maxPermissibleBalance || currentBalance),
            userData: uData
        };
    }

    const docAddMoney = Math.max(0, Number(uData.totalAddMoneyBdt || 0));
    const docCryptoSell = Math.max(0, Number(uData.totalCryptoSellBdt || 0));
    const docSpinEarnings = Math.max(
        Number(uData.totalSpinWonBdt || 0),
        Number(uData.dailySpinWonBdt || 0),
        roundBdt(Number(uData.totalTasksEarnedBdt || 0) + Number(uData.totalAdsgramEarnedBdt || 0)),
        Math.min(10, Number(uData.totalSpinsByUser || 0) * 2)
    );
    const docReferralEarnings = Math.max(
        Number(uData.referralEarnings || 0),
        Number(uData.activeReferralsCount || 0) * 5
    );
    const docAdminAdded = Math.max(0, Number(uData.adminAddedBdt || 0));
    const docTransferIn = Math.max(0, Number(uData.totalTransferReceivedBdt || 0));
    const docTransferOut = Math.max(0, Number(uData.totalTransferSentBdt || 0));
    const docGiveawayPrize = roundBdt(parseFloat(uData.giveawayPrizeWonBdt || 0));
    const docGiftClaimed = Math.max(0, Number(uData.totalGiftClaimedBdt || 0));
    const docGiftRefunded = Math.max(0, Number(uData.totalGiftRefundedBdt || 0));
    const docGiftCreated = Math.max(0, Number(uData.totalGiftCreatedBdt || 0));
    const docDailyBonus = Math.max(0, Number(uData.totalDailyBonusBdt || 0));
    const docGiveawayHold = 0; // Giveaway removed - unhold all previously held balances
    const docSpentOnCrypto = Math.max(0, Number(uData.totalSpentOnCryptoBdt || 0));
    const docWithdrawnBdt = Math.max(0, Number(uData.totalWithdrawnBdt || 0));
    const docReconciledFloor = Math.max(0, Number(uData.auditReconciledBalance || 0));
    // Only Master Owner bypasses provenance; regular users' exact adminAddedBdt is already counted in fastTotalIn!
    const hasAdminManualUpdate = strUserId === MASTER_ADMIN_ID;

    const fastTotalIn = docAddMoney + docCryptoSell + docSpinEarnings + docReferralEarnings + docAdminAdded + docTransferIn + docGiveawayPrize + docGiftClaimed + docGiftRefunded + docDailyBonus;
    const fastTotalOut = docSpentOnCrypto + docWithdrawnBdt + docTransferOut + docGiveawayHold + docGiftCreated;
    const fastMaxPermissible = Math.max(docReconciledFloor, fastTotalIn - fastTotalOut);

    if (hasAdminManualUpdate || (currentBalance - fastMaxPermissible) <= 5) {
        balanceAuditCache.set(strUserId, {
            ts: Date.now(),
            balance: currentBalance,
            maxPermissibleBalance: Math.max(currentBalance, fastMaxPermissible)
        });
        return {
            ok: true,
            currentBalance,
            maxPermissibleBalance: Math.max(currentBalance, fastMaxPermissible),
            userData: uData
        };
    }
    
    // 3. Mathematical Full-Ledger Reconciliation Fallback (Only runs if document counters don't explain currentBalance)
    const ledger = await computeFullLedgerProvenance(strUserId, uData);
    if (ledger.dbError) {
        // Zero-Trust Fail-Closed: Never approve unexplained balance when ledger DB is unreachable!
        return { ok: false, code: 'DB_ERROR', error: 'নিরাপত্তা যাচাইকরণ সাময়িকভাবে ব্যস্ত। অনুগ্রহ করে কয়েক সেকেন্ড পর আবার চেষ্টা করুন।' };
    }

    const {
        sumDeposits,
        sumSells,
        spinEarnings,
        referralEarnings,
        giftClaimedBdt,
        giftRefundedBdt,
        giftCreatedBdt,
        dailyBonusBdt,
        sumBalanceBuys,
        sumWithdrawals,
        totalLegitimateOut,
        maxPermissibleBalance,
        discrepancy
    } = ledger;

    if (currentBalance > 0 && discrepancy > 5 && !hasAdminManualUpdate) {
        // AUTO-RESTRICT USER ACCOUNT
        const restrictMsg = 'অ্যাকাউন্টে অসামঞ্জস্যপূর্ণ/অবৈধ ব্যালেন্স পরিলক্ষিত হওয়ায় নিরাপত্তা পর্যালোচনার স্বার্থে অ্যাকাউন্ট সাময়িকভাবে স্থগিত করা হয়েছে।';
        await userRef.set({
            status: 'restricted',
            isRestricted: true,
            restrictReason: restrictMsg,
            statusUpdatedAt: FieldValue.serverTimestamp()
        }, { merge: true }).catch(() => {});
        saveUserMasterData(strUserId, { status: 'restricted', isRestricted: true, restrictReason: restrictMsg });

        // SEND HIGH-PRIORITY FORENSIC SECURITY ALERT TO TELEGRAM DATA GROUP / ADMIN GROUP
        const config = botConfig || {};
        const alertGroup = config.dataGroupId || config.adminGroupId;
        if (alertGroup && bot) {
            const safeName = escapeHtml(uData.firstName || uData.first_name || 'User');
            const forensicAlert = `<blockquote><b>🚨 নিরাপত্তা সতর্কবার্তা: অবৈধ ব্যালেন্স শনাক্ত হয়েছে! (Illegal Balance Alert)</b>\n\n` +
                `👤 <b>ইউজার:</b> <a href="tg://user?id=${strUserId}">${safeName}</a> (<code>${strUserId}</code>)\n` +
                `💰 <b>দাবিকৃত ব্যালেন্স:</b> <b>৳${currentBalance.toFixed(2)} BDT</b>\n` +
                `📊 <b>আইনসম্মত সর্বোচ্চ ব্যালেন্স:</b> <b>৳${maxPermissibleBalance.toFixed(2)} BDT</b>\n` +
                `⚠️ <b>অবৈধ অতিরিক্ত পরিমাণ:</b> <b>৳${discrepancy.toFixed(2)} BDT</b>\n` +
                `🛑 <b>চেষ্টাকৃত অ্যাকশন:</b> <code>${escapeHtml(actionType)}</code> (৳${requestedAmount} BDT)\n\n` +
                `<b>📋 লেজার অডিট রিপোর্ট:</b>\n` +
                `• ডিপোজিট (Add Money): ৳${sumDeposits.toFixed(2)}\n` +
                `• ক্রিপ্টো সেল: ৳${sumSells.toFixed(2)}\n` +
                `• স্পিন / টাস্ক / অ্যাডস: ৳${spinEarnings.toFixed(2)}\n` +
                `• গিফট ক্লেইম / রিফান্ড: ৳${(giftClaimedBdt + giftRefundedBdt).toFixed(2)}\n` +
                `• ডেইলি স্ট্রিক বোনাস: ৳${dailyBonusBdt.toFixed(2)}\n` +
                `• রেফারেল আর্নিং: ৳${referralEarnings.toFixed(2)}\n` +
                `• মোট খরচ (Buys + Withdrawals + Gifts): ৳${totalLegitimateOut.toFixed(2)}\n\n` +
                `🔒 <b>গৃহীত ব্যবস্থা:</b> ট্রানজেকশন সাথে সাথে বাতিল করা হয়েছে এবং অ্যাকাউন্টটি <b>RESTRICTED</b> করা হয়েছে।</blockquote>`;
            bot.sendMessage(alertGroup, forensicAlert, { parse_mode: 'HTML' }).catch(err => console.error("Forensic alert send err:", err.message));
        }

        return {
            ok: false,
            code: 'ILLEGAL_BALANCE_DETECTED',
            error: 'নিরাপত্তা পর্যালোচনায় আপনার অ্যাকাউন্টে অসামঞ্জস্যপূর্ণ ব্যালেন্স পরিলক্ষিত হয়েছে। স্বয়ংক্রিয় অডিট সম্পন্ন হওয়া পর্যন্ত লেনদেন স্থগিত করা হয়েছে। অনুগ্রহ করে সাপোর্টে যোগাযোগ করুন।'
        };
    }

    // Persist reconciled checkpoint on user document so future transactions use 0 collection queries!
    const reconciledFields = {
        auditReconciledBalance: currentBalance,
        totalAddMoneyBdt: sumDeposits,
        totalCryptoSellBdt: sumSells,
        totalSpentOnCryptoBdt: sumBalanceBuys,
        totalWithdrawnBdt: sumWithdrawals,
        totalGiftClaimedBdt: giftClaimedBdt,
        totalGiftRefundedBdt: giftRefundedBdt,
        totalGiftCreatedBdt: giftCreatedBdt,
        totalDailyBonusBdt: dailyBonusBdt
    };
    userRef.set(reconciledFields, { merge: true }).catch(() => {});
    saveUserMasterData(strUserId, reconciledFields);
    balanceAuditCache.set(strUserId, {
        ts: Date.now(),
        balance: currentBalance,
        maxPermissibleBalance
    });
    
    return {
        ok: true,
        currentBalance,
        maxPermissibleBalance,
        userData: uData
    };
}

// Shared Zero-Trust Full Ledger Provenance Calculator (covers ALL legitimate BDT income & outflow collections)
async function computeFullLedgerProvenance(strUserId, uData = {}) {
    const numUserId = /^\d+$/.test(strUserId) ? Number(strUserId) : null;
    const currentBalance = Number(uData.balance || 0);

    const docAddMoney = Math.max(0, Number(uData.totalAddMoneyBdt || 0));
    const docCryptoSell = Math.max(0, Number(uData.totalCryptoSellBdt || 0));
    const docSpinEarnings = Math.max(
        Number(uData.totalSpinWonBdt || 0),
        Number(uData.dailySpinWonBdt || 0),
        roundBdt(Number(uData.totalTasksEarnedBdt || 0) + Number(uData.totalAdsgramEarnedBdt || 0)),
        Math.min(10, Number(uData.totalSpinsByUser || 0) * 2)
    );
    const docReferralEarnings = Math.max(
        Number(uData.referralEarnings || 0),
        Number(uData.activeReferralsCount || 0) * 5
    );
    const docAdminAdded = Math.max(0, Number(uData.adminAddedBdt || 0));
    const docTransferIn = Math.max(0, Number(uData.totalTransferReceivedBdt || 0));
    const docTransferOut = Math.max(0, Number(uData.totalTransferSentBdt || 0));
    const docGiveawayPrize = roundBdt(parseFloat(uData.giveawayPrizeWonBdt || 0));
    const docGiftClaimed = Math.max(0, Number(uData.totalGiftClaimedBdt || 0));
    const docGiftRefunded = Math.max(0, Number(uData.totalGiftRefundedBdt || 0));
    const docGiftCreated = Math.max(0, Number(uData.totalGiftCreatedBdt || 0));
    const docDailyBonus = Math.max(0, Number(uData.totalDailyBonusBdt || 0));
    const docGiveawayHold = 0;
    const hasAdminManualUpdate = Boolean(uData.lastBalanceUpdate) || docAdminAdded > 0 || strUserId === '8799135330';

    let auditDbError = false;
    const safeAuditGet = (promise) => promise.catch(() => {
        auditDbError = true;
        return { docs: [] };
    });
    const safeAuditDocGet = (promise) => promise.catch(() => {
        auditDbError = true;
        return { exists: false, data: () => ({}) };
    });

    const auditUserIds = Array.from(new Set([strUserId, numUserId].filter((v) => v !== null && v !== undefined && v !== '')));
    const [depSnap, buySnap, sellSnap, withSnap, txSnap, streakSnap] = await Promise.all([
        safeAuditGet(db.collection('deposits').where('userId', 'in', auditUserIds).limit(500).get()),
        safeAuditGet(db.collection('miniapp_buys').where('userId', 'in', auditUserIds).limit(500).get()),
        safeAuditGet(db.collection('miniapp_sells').where('userId', 'in', auditUserIds).limit(500).get()),
        safeAuditGet(db.collection('fiat_withdrawals').where('userId', 'in', auditUserIds).limit(500).get()),
        safeAuditGet(db.collection('transactions').where('userId', 'in', auditUserIds).limit(500).get()),
        safeAuditDocGet(db.collection('tp_daily_streaks').doc(strUserId).get())
    ]);

    if (auditDbError) {
        return { dbError: true, currentBalance };
    }

    const seenDepIds = new Set();
    let sumDepositsCollection = 0;
    for (const doc of (depSnap?.docs || [])) {
        const dData = doc.data() || {};
        if (!seenDepIds.has(doc.id) && (!dData.status || dData.status === 'completed' || dData.status === 'verified')) {
            seenDepIds.add(doc.id);
            sumDepositsCollection += Number(dData.amount || 0);
        }
    }

    // Also union any completed bKash/Nagad deposits recorded in 'miniapp_buys' (by doc.id / trxId)
    const seenBuyIds = new Set();
    let sumBalanceBuys = 0;
    let sumLegitRefunds = 0;
    let illegalRefundBdt = 0;

    for (const doc of (buySnap?.docs || [])) {
        if (!seenBuyIds.has(doc.id)) {
            seenBuyIds.add(doc.id);
            const bData = doc.data() || {};
            const isWalletPayment = bData.paymentMethod === 'In-App Balance' || bData.paidWithWallet === true || bData.paidFromBalance === true || bData.paymentMethod === 'wallet';

            if (!isWalletPayment && (bData.status === 'completed' || bData.status === 'verified' || bData.type === 'add_money')) {
                if (!seenDepIds.has(doc.id)) {
                    seenDepIds.add(doc.id);
                    sumDepositsCollection += Number(bData.totalBdt || bData.amount || 0);
                }
            }
            if (isWalletPayment && bData.status === 'completed') {
                sumBalanceBuys += Number(bData.totalBdt || bData.amountBdt || 0);
            }
            if (isWalletPayment && bData.status === 'rejected' && bData.refundRevoked !== true) {
                sumLegitRefunds += Number(bData.refundedBdt || 0);
            }
            if (!isWalletPayment && bData.status === 'rejected' && !bData.autoVerified && bData.refundRevoked !== true && Number(bData.refundedBdt || 0) > 0) {
                illegalRefundBdt += Number(bData.refundedBdt || 0);
            }
        }
    }

    const sumDeposits = Math.max(sumDepositsCollection, docAddMoney);

    // B) Crypto Sells credited to BDT (includes BEP-20 USDT totalBdt + TON/GRAM estimatedTk/actualTk)
    const seenSellIds = new Set();
    let sumSellsCollection = 0;
    for (const doc of (sellSnap?.docs || [])) {
        const sData = doc.data() || {};
        if (!seenSellIds.has(doc.id) && sData.status === 'completed') {
            seenSellIds.add(doc.id);
            sumSellsCollection += Number(sData.totalBdt || sData.estimatedTk || sData.actualTk || 0);
        }
    }
    const sumSells = Math.max(sumSellsCollection, docCryptoSell);

    // C) Gift Box Claims, Gift Cancel Refunds, Gift Creations, and Daily Streak Bonus Transactions
    const seenTxIds = new Set();
    let sumGiftClaims = 0;
    let sumGiftRefunds = 0;
    let sumGiftCreates = 0;
    let sumDailyBonusTx = 0;
    for (const doc of (txSnap?.docs || [])) {
        if (seenTxIds.has(doc.id)) continue;
        seenTxIds.add(doc.id);
        const tData = doc.data() || {};
        if (tData.status && !['completed', 'verified', 'success'].includes(String(tData.status).toLowerCase())) continue;
        const amt = Number(tData.amount || 0);
        if (!Number.isFinite(amt) || amt <= 0) continue;
        if (tData.type === 'gift_claim') {
            sumGiftClaims += amt;
        } else if (tData.type === 'gift_refund') {
            sumGiftRefunds += amt;
        } else if (tData.type === 'gift_create') {
            sumGiftCreates += amt;
        } else if (tData.type === 'daily_bonus') {
            sumDailyBonusTx += amt;
        }
    }
    const streakDocEarned = Math.max(0, Number(streakSnap?.exists ? (streakSnap.data()?.totalEarnedBdt || 0) : 0));

    const giftClaimedBdt = roundBdt(Math.max(sumGiftClaims, docGiftClaimed));
    const giftRefundedBdt = roundBdt(Math.max(sumGiftRefunds, docGiftRefunded));
    const giftCreatedBdt = roundBdt(Math.max(sumGiftCreates, docGiftCreated));
    const dailyBonusBdt = roundBdt(Math.max(sumDailyBonusTx, streakDocEarned, docDailyBonus));

    // D) Spin/Task/Ads, Referral, Admin Credits, Transfers
    const spinEarnings = docSpinEarnings;
    const referralEarnings = docReferralEarnings;
    const adminAddedBdt = docAdminAdded;
    const transferReceivedBdt = docTransferIn;
    const transferSentBdt = docTransferOut;
    const giveawayPrizeBdt = docGiveawayPrize;

    // E) Withdrawals (both pending and completed)
    const seenWithIds = new Set();
    let sumWithdrawals = 0;
    for (const doc of (withSnap?.docs || [])) {
        if (!seenWithIds.has(doc.id)) {
            seenWithIds.add(doc.id);
            const wData = doc.data() || {};
            if (['completed', 'pending'].includes(wData.status)) {
                sumWithdrawals += Number(wData.amount || 0);
            }
        }
    }

    const totalLegitimateIn = roundBdt(
        sumDeposits + sumSells + spinEarnings + referralEarnings + sumLegitRefunds +
        adminAddedBdt + transferReceivedBdt + giveawayPrizeBdt +
        giftClaimedBdt + giftRefundedBdt + dailyBonusBdt
    );
    const totalLegitimateOut = roundBdt(
        sumBalanceBuys + sumWithdrawals + transferSentBdt + docGiveawayHold + giftCreatedBdt
    );
    const maxPermissibleBalance = hasAdminManualUpdate
        ? Math.max(currentBalance, roundBdt(totalLegitimateIn - totalLegitimateOut))
        : Math.max(0, roundBdt(totalLegitimateIn - totalLegitimateOut));

    const discrepancy = (illegalRefundBdt > 0 && !hasAdminManualUpdate)
        ? illegalRefundBdt
        : roundBdt(currentBalance - maxPermissibleBalance);

    return {
        dbError: false,
        currentBalance,
        hasAdminManualUpdate,
        sumDeposits,
        sumSells,
        spinEarnings,
        referralEarnings,
        sumLegitRefunds,
        illegalRefundBdt,
        adminAddedBdt,
        transferReceivedBdt,
        transferSentBdt,
        giveawayPrizeBdt,
        giftClaimedBdt,
        giftRefundedBdt,
        giftCreatedBdt,
        dailyBonusBdt,
        sumBalanceBuys,
        sumWithdrawals,
        totalLegitimateIn,
        totalLegitimateOut,
        maxPermissibleBalance,
        discrepancy
    };
}

// One-Time Zero-Trust Auto-Reconciliation: Unrestricts ONLY innocent users previously restricted
// solely because Gift Claims / Daily Bonus / BEP-20 Sells were omitted from the old ledger auditor.
async function reconcileFalselyRestrictedUsersOnce() {
    try {
        const migRef = db.collection('config').doc('migrations');
        const migSnap = await migRef.get();
        if (migSnap.exists && migSnap.data()?.unrestrict_false_gift_provenance_v1 === true) {
            return;
        }
        const restrictedSnap = await db.collection('users').where('status', '==', 'restricted').get();
        const restoredLines = [];

        for (const doc of (restrictedSnap?.docs || [])) {
            const uid = String(doc.id || '').trim();
            const uData = doc.data() || {};
            const reason = String(uData.restrictReason || '');
            if (!reason.includes('অসামঞ্জস্যপূর্ণ/অবৈধ ব্যালেন্স')) continue;

            const ledger = await computeFullLedgerProvenance(uid, uData);
            if (ledger.dbError) continue;

            const isLegit = ledger.illegalRefundBdt === 0 && (ledger.hasAdminManualUpdate || ledger.discrepancy <= 5);
            if (!isLegit) {
                console.log(`[ProvenanceSweep] Kept ${uid} restricted (discrepancy: ৳${ledger.discrepancy.toFixed(2)})`);
                continue;
            }

            const restoredFields = {
                status: 'active',
                isRestricted: false,
                restrictReason: '',
                statusUpdatedAt: FieldValue.serverTimestamp(),
                auditReconciledBalance: ledger.currentBalance,
                totalAddMoneyBdt: ledger.sumDeposits,
                totalCryptoSellBdt: ledger.sumSells,
                totalSpentOnCryptoBdt: ledger.sumBalanceBuys,
                totalWithdrawnBdt: ledger.sumWithdrawals,
                totalGiftClaimedBdt: ledger.giftClaimedBdt,
                totalGiftRefundedBdt: ledger.giftRefundedBdt,
                totalGiftCreatedBdt: ledger.giftCreatedBdt,
                totalDailyBonusBdt: ledger.dailyBonusBdt
            };
            await db.collection('users').doc(uid).set(restoredFields, { merge: true });
            saveUserMasterData(uid, {
                status: 'active',
                isRestricted: false,
                restrictReason: '',
                auditReconciledBalance: ledger.currentBalance,
                totalGiftClaimedBdt: ledger.giftClaimedBdt,
                totalGiftRefundedBdt: ledger.giftRefundedBdt,
                totalGiftCreatedBdt: ledger.giftCreatedBdt,
                totalDailyBonusBdt: ledger.dailyBonusBdt
            });
            balanceAuditCache.delete(uid);

            const safeName = escapeHtml(uData.firstName || uData.first_name || 'User');
            restoredLines.push(
                `• <a href="tg://user?id=${uid}">${safeName}</a> (<code>${uid}</code>) — ব্যালেন্স <b>৳${ledger.currentBalance.toFixed(2)}</b> ` +
                `[Tasks/Spin: ৳${ledger.spinEarnings.toFixed(2)} | Gift: ৳${(ledger.giftClaimedBdt + ledger.giftRefundedBdt).toFixed(2)} | Daily: ৳${ledger.dailyBonusBdt.toFixed(2)} | Deposit+Sell: ৳${(ledger.sumDeposits + ledger.sumSells).toFixed(2)}]`
            );
            console.log(`[ProvenanceSweep] Auto-restored innocent user ${uid} (bal ৳${ledger.currentBalance}, max ৳${ledger.maxPermissibleBalance})`);
        }

        await migRef.set({
            unrestrict_false_gift_provenance_v1: true,
            unrestrict_false_gift_provenance_v1_at: Date.now(),
            unrestrict_false_gift_provenance_v1_count: restoredLines.length
        }, { merge: true });

        if (restoredLines.length > 0) {
            const config = botConfig || {};
            const alertGroup = config.dataGroupId || config.adminGroupId;
            if (alertGroup && bot) {
                const msg = `<blockquote><b>✅ অটো লেজার রিকনসিলিয়েশন সম্পন্ন! (False-Positive Unrestrict)</b>\n\n` +
                    `নতুন ফুল-লেজার অডিট (Gift + Daily Bonus + Tasks + BEP-20 Sell) যাচাই করে নিচের ${restoredLines.length} জন বৈধ ইউজারের অ্যাকাউন্ট স্বয়ংক্রিয়ভাবে <b>ACTIVE</b> করা হয়েছে:\n\n` +
                    `${restoredLines.join('\n')}\n\n` +
                    `🛡 <i>অবৈধ/ফেক ব্যালেন্সযুক্ত কোনো অ্যাকাউন্ট আনলক করা হয়নি।</i></blockquote>`;
                bot.sendMessage(alertGroup, msg, { parse_mode: 'HTML' }).catch(() => {});
            }
        }
    } catch (err) {
        console.error('[ProvenanceSweep] Error:', err.message);
    }
}

// Resilient raw-body middleware for SMS webhooks
// Prevents Express from crashing with HTTP 400 when MacroDroid sends unescaped newlines/quotes in JSON
const smsWebhookPaths = [
    '/api/macrodroid/webhook',
    '/api/webhook',
    '/webhook',
    '/api/sms'
];

app.use(smsWebhookPaths, (req, res, next) => {
    if (req.method !== 'POST' && req.method !== 'PUT') {
        return next();
    }

    let rawData = '';
    let rawBytes = 0;
    const MAX_SMS_WEBHOOK_BYTES = 16 * 1024; // 16KB strict cap prevents memory exhaustion DoS
    let overflowed = false;
    req.setEncoding('utf8');
    req.on('data', chunk => {
        if (overflowed) return;
        rawBytes += Buffer.byteLength(chunk, 'utf8');
        if (rawBytes > MAX_SMS_WEBHOOK_BYTES) {
            overflowed = true;
            res.status(413).json({ error: 'Webhook payload too large' });
            req.destroy();
            return;
        }
        rawData += chunk;
    });

    req.on('end', () => {
        if (overflowed) return;
        req._body = true; // Tell body-parser stream has already been consumed
        req.rawBody = rawData;
        req.body = {};

        if (!rawData || !rawData.trim()) {
            return next();
        }

        const trimmed = rawData.trim();

        // 1. Try standard JSON first
        try {
            req.body = JSON.parse(trimmed);
            return next();
        } catch (_) {}

        // 2. Sanitize unescaped newlines and control characters from MacroDroid {sms_message}
        try {
            const sanitized = trimmed.replace(/\r?\n|\r/g, ' ').replace(/\t/g, ' ');
            req.body = JSON.parse(sanitized);
            return next();
        } catch (_) {}

        // 3. Regex fallback to extract sender and message even with unescaped internal quotes
        try {
            const senderMatch = trimmed.match(/"(?:sender|sms_sender|from)"\s*:\s*"([^"]*)"/i);
            let msgMatch = trimmed.match(/"(?:message|sms_message|text|sms|body)"\s*:\s*"([\s\S]*?)"\s*(?:,\s*"[a-zA-Z0-9_]+"\s*:|\s*})/i);
            if (!msgMatch) {
                msgMatch = trimmed.match(/"(?:message|sms_message|text|sms|body)"\s*:\s*"([\s\S]*)"\s*}/i);
            }

            if (senderMatch || msgMatch) {
                req.body = {
                    sender: senderMatch ? senderMatch[1] : undefined,
                    message: msgMatch ? msgMatch[1].replace(/\r?\n|\r/g, ' ') : trimmed
                };
                return next();
            }
        } catch (_) {}

        // 4. Raw fallback
        req.body = { message: trimmed };
        next();
    });
});

app.use(express.json({
    limit: '10mb',
    verify: (req, _res, buf) => {
        if (buf && buf.length) req.rawBody = buf.toString('utf8');
    }
}));
// Run SQLi / Prototype Pollution / Null-byte guard + Global 3-Stage Microsecond Virus Filter AFTER express.json()!
// Protects EVERY TrustPay Official Link, Gift Link, MiniApp API, Merchant API & Admin API automatically!
app.use(runInputSanitizationGuard);
app.use(createGlobalVirusFilterMiddleware({
    onVirusKilled: (req, check) => {
        const ip = typeof getClientIp === 'function' ? getClientIp(req) : 'unknown';
        console.warn(`[3StageVirusFilter] 🦠 KILLED at Stage ${check.killedAtStage} on ${req.path} from ${ip} (${check.durationUs}µs)`);
        if (typeof sendSecurityAlert === 'function') {
            sendSecurityAlert(
                `🦠 <b>3-STAGE VIRUS FILTER NEUTRALIZED THREAT!</b>\n\n` +
                `🛡 <b>Stage:</b> <code>${escapeHtml(check.stageName)}</code>\n` +
                `📍 <b>Link/Path:</b> <code>${escapeHtml(String(req.path || '').slice(0, 120))}</code>\n` +
                `🌐 <b>IP:</b> <code>${escapeHtml(ip)}</code>\n` +
                `⚡ <b>Speed:</b> <code>${check.durationUs} µs</code>`
            ).catch(() => {});
        }
    }
}));

// Express syntax error fallback
app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        console.warn("JSON SyntaxError caught on", req.originalUrl, ":", err.message);
        if (req.originalUrl && (req.originalUrl.includes('webhook') || req.originalUrl.includes('sms'))) {
            req.body = { message: typeof err.body === 'string' ? err.body : '' };
            return next();
        }
        return res.status(400).json({ error: "Invalid JSON format" });
    }
    next(err);
});
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const userStates = {}; 

const t = {
    en: {
        welcome: `${PE.gem} <b>Trust Pay — ট্রাস্ট পে</b> ${PE.sparkles}\n\n${PE.zap} Welcome! Instant & secure Crypto Buy/Sell via bKash & Nagad.\n\n${PE.bell} <b>Join Communities:</b>\n1. Official Channel\n2. Live Payout Channel\n\n${PE.rocket} <i>Join both channels & tap Verify below to open the app:</i>`,
        joinChannelBtn: '📢 Channel 1',
        joinGroupBtn: '💸 Payout Channel',
        verifyBtn: '✅ Verify & Open App',
        notJoined: '❌ Please join both channels first!',
        langPrompt: `${PE.check} <b>Verification Successful!</b>\n\nPlease select your language:`,
        profileMsg: `${PE.user} <b>Profile</b>\n\nID: {id}`,
        bkashMsg: `${PE.rocket} <b>bKash Payment</b>`,
        cryptoMsg: `${PE.gem} <b>Crypto Payment</b>`,
        menu: { free: '🎁 Free', profile: '👤 Profile' },
        mainMenuMsg: `${PE.party} <b>Verification Successful!</b>\n\n${PE.rocket} <b>Tap below to open the app:</b>`
    },
    bn: {
        welcome: `${PE.gem} <b>Trust Pay — ট্রাস্ট পে</b> ${PE.sparkles}\n\n${PE.zap} স্বাগতম! বিকাশ ও নগদে দ্রুত ও নিরাপদ ক্রিপ্টো বাই-সেল এবং ইনস্ট্যান্ট ক্যাশআউট।\n\n${PE.bell} <b>কমিউনিটিতে যুক্ত হোন:</b>\n১. অফিসিয়াল চ্যানেল\n২. লাইভ পে-আউট চ্যানেল\n\n${PE.rocket} <i>জয়েন করে নিচের ভেরিফাই বোতামে চাপ দিন:</i>`,
        joinChannelBtn: '📢 চ্যানেল ১',
        joinGroupBtn: '💸 পে-আউট চ্যানেল',
        verifyBtn: '✅ ভেরিফাই ও অ্যাপ ওপেন',
        notJoined: '❌ অনুগ্রহ করে চ্যানেল দুটিতেই যুক্ত হোন!',
        langPrompt: `${PE.check} <b>ভেরিফিকেশন সফল!</b>\n\nভাষা নির্বাচন করুন:`,
        profileMsg: `${PE.user} <b>প্রোফাইল</b>\n\nID: {id}`,
        bkashMsg: `${PE.rocket} <b>বিকাশ পেমেন্ট</b>`,
        cryptoMsg: `${PE.gem} <b>ক্রিপ্টো পেমেন্ট</b>`,
        menu: { free: '🎁 ফ্রি', profile: '👤 প্রোফাইল' },
        mainMenuMsg: `${PE.party} <b>ভেরিফিকেশন সফল!</b>\n\n${PE.rocket} <b>নিচের বোতামে চাপ দিয়ে অ্যাপ ওপেন করুন:</b>`
    }
};

let cachedAdminTreasury = { data: null, timestamp: 0 };

async function getAdminTreasuryBalances(force = false) {
    const now = Date.now();
    if (!force && cachedAdminTreasury.data && (now - cachedAdminTreasury.timestamp < 6000)) {
        return cachedAdminTreasury.data;
    }

    let tonBalance = 0;
    let usdtBalance = 0;
    const adminAddress = process.env.BOT_TON_ADDRESS || "UQC7hYHfrVJ_uT_esMr7vCv1bVh5ytQxYUUjRDiTUiG9s5Fb";
    const cacheBuster = Date.now();

    // 1. Fetch live native TON balance
    try {
        const res = await axios.get(`https://tonapi.io/v2/accounts/${adminAddress}?_t=${cacheBuster}`, { timeout: 4500 });
        if (res.data && res.data.balance !== undefined) {
            tonBalance = parseFloat(res.data.balance) / 1e9;
        }
    } catch (e) {
        try {
            const res2 = await axios.get(`https://toncenter.com/api/v2/getWalletInformation?address=${adminAddress}&_t=${cacheBuster}`, { timeout: 4500 });
            if (res2.data?.result?.balance !== undefined) {
                tonBalance = parseFloat(res2.data.result.balance) / 1e9;
            }
        } catch (e2) {
            console.warn("Failed to fetch admin TON balance:", e2.message);
        }
    }

    // 2. Fetch live USDT (Jetton) balance on TON
    let adminUsdtJettonWallet = 'EQDE4Uycx9ZudIjjmaqmLx3MFTHjURx2FCU6nlH1bzFWCvZA';
    try {
        const jettonRes = await axios.get(`https://tonapi.io/v2/accounts/${adminAddress}/jettons?_t=${cacheBuster}`, { timeout: 4500 });
        if (jettonRes.data && Array.isArray(jettonRes.data.balances)) {
            const usdtItem = jettonRes.data.balances.find(j => {
                const jAddr = String(j.jetton?.address || '');
                return (
                    jAddr.includes('EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs') ||
                    jAddr.toLowerCase().includes('0:b113a994b5024a16719f69139328eb759596c38a25f59028b146fecdc3621dfe')
                );
            });
            if (usdtItem && usdtItem.balance) {
                const decimals = usdtItem.jetton?.decimals || 6;
                usdtBalance = parseFloat(usdtItem.balance) / Math.pow(10, decimals);
                if (usdtItem.wallet_address?.address) {
                    adminUsdtJettonWallet = usdtItem.wallet_address.address;
                }
            }
        }
    } catch (e) {
        console.warn("Failed to fetch admin USDT balance:", e.message);
    }

    const result = {
        ton: Number(tonBalance.toFixed(4)),
        usdt: Number(usdtBalance.toFixed(4)),
        address: adminAddress,
        usdtJettonWallet: adminUsdtJettonWallet
    };
    cachedAdminTreasury = { data: result, timestamp: now };
    return result;
}

// ==================== RELIABLE SEQNO & ON-CHAIN AUTO-SWAP ENGINE ====================
let lastBroadcastedAdminSeqno = 0;
let lastBroadcastedAdminAt = 0;
let isAdminSwapInProgress = false;

async function getReliableAdminSeqno(walletAddrStr) {
    const fetchRpcSeqno = async () => {
        const [r1, r2] = await Promise.allSettled([
            axios.get(`https://toncenter.com/api/v2/getWalletInformation?address=${walletAddrStr}&_t=${Date.now()}`, { timeout: 4500 }),
            axios.get(`https://tonapi.io/v2/accounts/${walletAddrStr}?_t=${Date.now()}`, { timeout: 4500 })
        ]);
        const s1 = r1.status === 'fulfilled' ? (Number(r1.value.data?.result?.seqno) || 0) : 0;
        const s2 = r2.status === 'fulfilled' ? (Number(r2.value.data?.seqno) || 0) : 0;
        return Math.max(s1, s2);
    };

    let seqno = await fetchRpcSeqno();
    // If an admin tx was broadcasted within the last 25 seconds and RPC hasn't caught up to lastBroadcastedAdminSeqno yet, wait briefly and re-fetch
    if (lastBroadcastedAdminSeqno > 0 && (Date.now() - lastBroadcastedAdminAt < 25000) && seqno < lastBroadcastedAdminSeqno) {
        for (let retry = 0; retry < 4; retry++) {
            await new Promise(r => setTimeout(r, 2200));
            seqno = await fetchRpcSeqno();
            if (seqno >= lastBroadcastedAdminSeqno) break;
        }
        seqno = Math.max(seqno, lastBroadcastedAdminSeqno);
    }
    return seqno;
}

function recordAdminBroadcastSeqno(usedSeqno) {
    lastBroadcastedAdminSeqno = Number(usedSeqno) + 1;
    lastBroadcastedAdminAt = Date.now();
}

async function broadcastTonBoc(boc) {
    try {
        const res = await axios.post('https://tonapi.io/v2/blockchain/message', { boc }, { timeout: 8000 });
        return { success: true, boc, provider: 'tonapi', result: res.data };
    } catch (err1) {
        try {
            const res2 = await axios.post('https://toncenter.com/api/v2/sendBoc', { boc }, { timeout: 8000 });
            return { success: true, boc, provider: 'toncenter', result: res2.data };
        } catch (err2) {
            const errMsg = err2.response?.data?.error || err1.response?.data?.error || err2.message;
            throw new Error("Blockchain broadcast rejected: " + errMsg);
        }
    }
}

/**
 * Automatically swaps USDT -> TON (GRAM) on-chain from the Admin Treasury Wallet.
 * Uses STON.fi v2.2 when TON gas >= 0.30, or DeDust V2 when TON gas is between 0.155 and 0.30 (e.g., 0.25 GRAM).
 */
async function swapAdminUsdtToTon(usdtAmountToSwap) {
    const { WalletContractV4, internal, external, storeMessage } = require('@ton/ton');
    const { beginCell, Address } = require('@ton/core');
    const { mnemonicToPrivateKey } = require('@ton/crypto');

    if (typeof payoutQueue !== 'undefined' && payoutQueue?.assertVaultUnlocked) {
        const vCheck = payoutQueue.assertVaultUnlocked({ bdtAmount: 0, allowHighPerTx: true });
        if (!vCheck.allowed) throw new Error(vCheck.error || 'Vault is locked by Security Circuit Breaker.');
    }
    if (!process.env.BOT_TON_SEED) {
        throw new Error("BOT_TON_SEED is not configured in .env");
    }

    const beforeTreasury = await getAdminTreasuryBalances();
    let reqUsdt = parseFloat(Number(usdtAmountToSwap).toFixed(4));
    if (!Number.isFinite(reqUsdt) || reqUsdt < 0.10) {
        throw new Error(`সোয়াপের জন্য নূন্যতম 0.10 USDT প্রয়োজন (প্রদত্ত: ${usdtAmountToSwap})`);
    }
    if (reqUsdt > beforeTreasury.usdt && (reqUsdt - beforeTreasury.usdt) <= 0.08) {
        reqUsdt = beforeTreasury.usdt;
    }
    if (beforeTreasury.usdt < reqUsdt) {
        throw new Error(`এডমিন ওয়ালেটে পর্যাপ্ত USDT নেই! বর্তমান ব্যালেন্স: ${beforeTreasury.usdt} USDT, সোয়াপের জন্য প্রয়োজন: ${reqUsdt} USDT`);
    }
    if (beforeTreasury.ton < 0.155) {
        throw new Error(`USDT থেকে GRAM সোয়াপ করার জন্য এডমিন ওয়ালেটে নূন্যতম 0.16 TON গ্যাস ফি থাকতে হবে (বর্তমান: ${beforeTreasury.ton} TON)`);
    }

    const seedWords = process.env.BOT_TON_SEED.trim().split(/\s+/);
    const keyPair = await mnemonicToPrivateKey(seedWords);
    const wallet = WalletContractV4.create({ workchain: 0, publicKey: keyPair.publicKey });
    const walletAddrStr = wallet.address.toString({ bounceable: false });

    const offerUnits = BigInt(Math.floor(reqUsdt * 1e6));
    let adminJettonWallet = beforeTreasury.usdtJettonWallet || 'EQDE4Uycx9ZudIjjmaqmLx3MFTHjURx2FCU6nlH1bzFWCvZA';
    const seqno = await getReliableAdminSeqno(walletAddrStr);

    let jettonBody = null;
    let outerTonValue = 160000000n; // 0.16 TON default for low-gas DeDust V2
    let usedDex = 'DeDust V2';

    // Strategy 1: If Admin Wallet has >= 0.30 TON, try STON.fi v2.2 simulation first
    if (beforeTreasury.ton >= 0.30) {
        try {
            const simRes = await axios.post('https://api.ston.fi/v1/swap/simulate', null, {
                params: {
                    offer_address: 'EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs',
                    ask_address: 'EQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAM9c',
                    units: offerUnits.toString(),
                    slippage_tolerance: '0.025'
                },
                timeout: 4500
            });
            const sim = simRes.data;
            if (sim && sim.router_address && sim.ask_jetton_wallet) {
                const minOut = BigInt(sim.min_ask_units || 0);
                const txDeadline = BigInt(Math.floor(Date.now() / 1000) + 3600);

                const crossSwapBody = beginCell()
                    .storeCoins(minOut)
                    .storeAddress(wallet.address)
                    .storeCoins(0n)
                    .storeBit(false)
                    .storeCoins(0n)
                    .storeBit(false)
                    .storeUint(0, 16)
                    .storeAddress(null)
                    .endCell();

                const swapPayload = beginCell()
                    .storeUint(0x6664de2a, 32)
                    .storeAddress(Address.parse(sim.ask_jetton_wallet))
                    .storeAddress(wallet.address)
                    .storeAddress(wallet.address)
                    .storeUint(txDeadline, 64)
                    .storeRef(crossSwapBody)
                    .endCell();

                const fwdTon = beforeTreasury.ton >= 0.34 ? 235000000n : 210000000n;
                outerTonValue = beforeTreasury.ton >= 0.34 ? 285000000n : 260000000n;

                jettonBody = beginCell()
                    .storeUint(0x0f8a7ea5, 32)
                    .storeUint(BigInt(Date.now()), 64)
                    .storeCoins(offerUnits)
                    .storeAddress(Address.parse(sim.router_address))
                    .storeAddress(wallet.address)
                    .storeBit(false)
                    .storeCoins(fwdTon)
                    .storeBit(true)
                    .storeRef(swapPayload)
                    .endCell();
                usedDex = 'STON.fi v2.2';
            }
        } catch (simErr) {
            console.warn("STON.fi simulation fallback to DeDust V2:", simErr.message);
        }
    }

    // Strategy 2: DeDust V2 (Works even with 0.16 - 0.25 TON in Admin Wallet!)
    if (!jettonBody) {
        const dedustUsdtVault = 'EQAYqo4u7VF0fa4DPAebk4g9lBytj2VFny7pzXR0trjtXQaO';
        const dedustTonUsdtPool = 'EQA-X_yo3fzzbDbJ_0bzFWKqtRuZFIRa1sJsveZJ1YpViO3r';

        // Dynamically scale gas attachment so it succeeds even when wallet only has 0.16 - 0.25 TON
        if (beforeTreasury.ton >= 0.27) {
            outerTonValue = 220000000n; // 0.22 TON (refunds ~0.215 TON)
        } else if (beforeTreasury.ton >= 0.21) {
            outerTonValue = 175000000n; // 0.175 TON (works cleanly for 0.25 TON wallet!)
        } else {
            outerTonValue = 150000000n; // 0.15 TON (minimum 1-hop DeDust threshold)
        }
        const forwardTonAmount = outerTonValue - 45000000n; // e.g., 0.13 TON or 0.105 TON

        const swapParams = beginCell()
            .storeUint(Math.floor(Date.now() / 1000) + 3600, 32)
            .storeAddress(wallet.address)
            .storeAddress(null)
            .storeMaybeRef(null)
            .storeMaybeRef(null)
            .endCell();

        const forwardPayload = beginCell()
            .storeUint(0xe3a0d482, 32) // dedust_swap_external
            .storeAddress(Address.parse(dedustTonUsdtPool))
            .storeUint(0, 1) // kind = 0 (exact in)
            .storeCoins(0n) // limit = 0 (market execution)
            .storeMaybeRef(null) // next = null (direct 1-hop USDT -> TON)
            .storeRef(swapParams)
            .endCell();

        jettonBody = beginCell()
            .storeUint(0x0f8a7ea5, 32)
            .storeUint(BigInt(Date.now()), 64)
            .storeCoins(offerUnits)
            .storeAddress(Address.parse(dedustUsdtVault))
            .storeAddress(wallet.address)
            .storeBit(false)
            .storeCoins(forwardTonAmount)
            .storeBit(true)
            .storeRef(forwardPayload)
            .endCell();
        usedDex = 'DeDust V2';
    }

    const transfer = wallet.createTransfer({
        seqno,
        secretKey: keyPair.secretKey,
        messages: [
            internal({
                to: Address.parse(adminJettonWallet),
                value: outerTonValue,
                bounce: true,
                body: jettonBody
            })
        ]
    });

    const extMsg = beginCell().store(storeMessage(external({
        to: wallet.address,
        body: transfer
    }))).endCell();

    const boc = extMsg.toBoc().toString('base64');
    console.log(`[AUTO-SWAP] Broadcasting USDT -> GRAM swap (${reqUsdt} USDT via ${usedDex}, seqno=${seqno})...`);
    await broadcastTonBoc(boc);
    recordAdminBroadcastSeqno(seqno);

    // Poll until swapped TON lands in Admin Wallet (up to ~35 seconds)
    let afterTreasury = beforeTreasury;
    let swapConfirmed = false;
    for (let i = 1; i <= 14; i++) {
        await new Promise(r => setTimeout(r, 2500));
        afterTreasury = await getAdminTreasuryBalances();
        const tonGain = afterTreasury.ton - beforeTreasury.ton;
        const usdtDrop = beforeTreasury.usdt - afterTreasury.usdt;
        console.log(`[AUTO-SWAP POLL #${i}] TON: ${afterTreasury.ton} (gain: ${tonGain.toFixed(4)}), USDT: ${afterTreasury.usdt}`);
        if (tonGain >= 0.04 || (usdtDrop >= reqUsdt * 0.5 && afterTreasury.ton > beforeTreasury.ton)) {
            swapConfirmed = true;
            break;
        }
    }

    statsCache.timestamp = 0;
    if (!swapConfirmed) {
        throw new Error(`সোয়াপ ট্রানজেকশন ব্রডকাস্ট হয়েছে কিন্তু ব্লকচেইন কনফার্মেশনে সময় লাগছে। কিছুক্ষণ পর আবার চেষ্টা করুন।`);
    }

    return {
        success: true,
        direction: 'USDT_TO_GRAM',
        dex: usedDex,
        swappedUsdt: reqUsdt,
        receivedTon: Math.max(0, Number((afterTreasury.ton - beforeTreasury.ton).toFixed(4))),
        beforeTreasury,
        afterTreasury
    };
}

/**
 * Automatically swaps TON (GRAM) -> USDT on-chain from the Admin Treasury Wallet via DeDust V2.
 */
async function swapAdminTonToUsdt(tonAmountToSwap) {
    const { WalletContractV4, internal, external, storeMessage } = require('@ton/ton');
    const { beginCell, Address } = require('@ton/core');
    const { mnemonicToPrivateKey } = require('@ton/crypto');

    if (typeof payoutQueue !== 'undefined' && payoutQueue?.assertVaultUnlocked) {
        const vCheck = payoutQueue.assertVaultUnlocked({ bdtAmount: 0, allowHighPerTx: true });
        if (!vCheck.allowed) throw new Error(vCheck.error || 'Vault is locked by Security Circuit Breaker.');
    }
    if (!process.env.BOT_TON_SEED) {
        throw new Error("BOT_TON_SEED is not configured in .env");
    }

    const beforeTreasury = await getAdminTreasuryBalances();
    const reqTon = parseFloat(Number(tonAmountToSwap).toFixed(4));
    if (!Number.isFinite(reqTon) || reqTon < 0.10) {
        throw new Error(`সোয়াপের জন্য নূন্যতম 0.10 GRAM/TON প্রয়োজন (প্রদত্ত: ${tonAmountToSwap})`);
    }
    if (beforeTreasury.ton < reqTon + 0.26) {
        throw new Error(`এডমিন ওয়ালেটে পর্যাপ্ত GRAM/TON নেই! বর্তমান ব্যালেন্স: ${beforeTreasury.ton} GRAM, সোয়াপ ও গ্যাস ফিসহ প্রয়োজন: ${(reqTon + 0.26).toFixed(4)} GRAM`);
    }

    const seedWords = process.env.BOT_TON_SEED.trim().split(/\s+/);
    const keyPair = await mnemonicToPrivateKey(seedWords);
    const wallet = WalletContractV4.create({ workchain: 0, publicKey: keyPair.publicKey });
    const walletAddrStr = wallet.address.toString({ bounceable: false });
    const seqno = await getReliableAdminSeqno(walletAddrStr);

    const dedustNativeVault = 'EQDa4VOnTYlLvDJ0gZjNYm5PXfSmmtL6Vs6A_CZEtXCNICq_';
    const dedustTonUsdtPool = 'EQA-X_yo3fzzbDbJ_0bzFWKqtRuZFIRa1sJsveZJ1YpViO3r';

    const amountNano = BigInt(Math.floor(reqTon * 1e9));
    const outerValueNano = amountNano + 250000000n; // +0.25 TON gas buffer (excess refunded to wallet)

    const swapParams = beginCell()
        .storeUint(Math.floor(Date.now() / 1000) + 3600, 32)
        .storeAddress(wallet.address)
        .storeAddress(null)
        .storeMaybeRef(null)
        .storeMaybeRef(null)
        .endCell();

    const swapBody = beginCell()
        .storeUint(0xea06185d, 32) // dedust_swap (native TON)
        .storeUint(BigInt(Date.now()), 64)
        .storeCoins(amountNano)
        .storeAddress(Address.parse(dedustTonUsdtPool))
        .storeUint(0, 1) // kind = 0
        .storeCoins(0n) // limit = 0
        .storeMaybeRef(null)
        .storeRef(swapParams)
        .endCell();

    const transfer = wallet.createTransfer({
        seqno,
        secretKey: keyPair.secretKey,
        messages: [
            internal({
                to: Address.parse(dedustNativeVault),
                value: outerValueNano,
                bounce: true,
                body: swapBody
            })
        ]
    });

    const extMsg = beginCell().store(storeMessage(external({
        to: wallet.address,
        body: transfer
    }))).endCell();

    const boc = extMsg.toBoc().toString('base64');
    console.log(`[AUTO-SWAP] Broadcasting GRAM -> USDT swap (${reqTon} GRAM via DeDust V2, seqno=${seqno})...`);
    await broadcastTonBoc(boc);
    recordAdminBroadcastSeqno(seqno);

    let afterTreasury = beforeTreasury;
    let swapConfirmed = false;
    for (let i = 1; i <= 14; i++) {
        await new Promise(r => setTimeout(r, 2500));
        afterTreasury = await getAdminTreasuryBalances();
        const usdtGain = afterTreasury.usdt - beforeTreasury.usdt;
        console.log(`[AUTO-SWAP POLL #${i}] USDT: ${afterTreasury.usdt} (gain: ${usdtGain.toFixed(4)}), TON: ${afterTreasury.ton}`);
        if (usdtGain >= 0.04) {
            swapConfirmed = true;
            break;
        }
    }

    statsCache.timestamp = 0;
    if (!swapConfirmed) {
        throw new Error(`GRAM থেকে USDT সোয়াপ ট্রানজেকশন ব্রডকাস্ট হয়েছে কিন্তু ব্লকচেইন কনফার্মেশনে সময় লাগছে। কিছুক্ষণ পর আবার চেষ্টা করুন।`);
    }

    return {
        success: true,
        direction: 'GRAM_TO_USDT',
        dex: 'DeDust V2',
        swappedTon: reqTon,
        receivedUsdt: Math.max(0, Number((afterTreasury.usdt - beforeTreasury.usdt).toFixed(4))),
        beforeTreasury,
        afterTreasury
    };
}

/**
 * Ensures the Admin Treasury has enough of `asset` ('GRAM', 'TON', or 'USDT') to send `requiredCryptoAmount`.
 * AUTO-SWAP IS OFFICIALLY PERMANENTLY DISABLED PER ADMIN INSTRUCTION.
 * Performs direct treasury reserve check without on-chain DEX auto-swaps.
 */
async function ensureAdminTreasuryForOrder(asset, requiredCryptoAmount, meta = {}) {
    const cleanAsset = (asset || 'GRAM').toUpperCase();
    const isTonAsset = (cleanAsset === 'GRAM' || cleanAsset === 'TON');
    const reqAmount = parseFloat(requiredCryptoAmount);

    let treasury = await getAdminTreasuryBalances();
    const MIN_TON_TRANSFER_GAS = 0.02;

    if (isTonAsset) {
        const requiredTon = reqAmount + MIN_TON_TRANSFER_GAS;
        if (treasury.ton >= requiredTon) {
            return { ok: true, treasury, autoSwapped: false };
        }
        return {
            ok: false,
            treasury,
            reason: 'insufficient_treasury_reserve',
            asset: 'GRAM',
            required: Number(requiredTon.toFixed(4)),
            available: treasury.ton
        };
    } else if (cleanAsset === 'USDT') {
        const MIN_TON_GAS_FOR_USDT = 0.04; // Jetton transfer gas fee
        if (treasury.usdt >= reqAmount && treasury.ton >= MIN_TON_GAS_FOR_USDT) {
            return { ok: true, treasury, autoSwapped: false };
        }
        if (treasury.ton < MIN_TON_GAS_FOR_USDT) {
            return {
                ok: false,
                treasury,
                reason: 'insufficient_ton_gas',
                asset: 'TON Gas',
                required: MIN_TON_GAS_FOR_USDT,
                available: treasury.ton
            };
        }
        return {
            ok: false,
            treasury,
            reason: 'insufficient_treasury_reserve',
            asset: 'USDT',
            required: reqAmount,
            available: treasury.usdt
        };
    }

    return { ok: false, treasury, reason: 'unsupported_asset' };
}

async function sendTonOnChain(destination, amount, options = {}) {
    const { WalletContractV4, internal, external, storeMessage } = require('@ton/ton');
    const { beginCell } = require('@ton/core');
    const { mnemonicToPrivateKey } = require('@ton/crypto');
    const { ethers } = require('ethers');

    if (typeof payoutQueue !== 'undefined' && payoutQueue?.assertVaultUnlocked) {
        const vCheck = payoutQueue.assertVaultUnlocked({ bdtAmount: 0, allowHighPerTx: true });
        if (!vCheck.allowed) throw new Error(vCheck.error || 'Vault is locked by Security Circuit Breaker.');
    }
    if (!process.env.BOT_TON_SEED) {
        throw new Error("BOT_TON_SEED is not configured in .env");
    }

    const reqTon = parseFloat(amount);
    let autoSwapped = false;
    let swapDetails = null;

    if (!options?.skipTreasuryCheck) {
        // Strict Treasury Check (with Auto-Swap if needed) before creating tx
        const targetAsset = (options?.asset || 'TON').toUpperCase();
        const ensureRes = await ensureAdminTreasuryForOrder(targetAsset, reqTon, { receiveAddress: destination });
        if (!ensureRes.ok) {
            const t = ensureRes.treasury || { ton: 0, usdt: 0 };
            throw new Error(`এডমিন ওয়ালেটে পর্যাপ্ত TON বা সোয়াপ করার মতো USDT নেই! বর্তমান ব্যালেন্স: ${t.ton} TON | ${t.usdt} USDT, প্রয়োজন: ${(reqTon + 0.02).toFixed(4)} TON`);
        }
        autoSwapped = ensureRes.autoSwapped;
        swapDetails = ensureRes.swapDetails || null;
    }

    const seedWords = process.env.BOT_TON_SEED.trim().split(/\s+/);
    const keyPair = await mnemonicToPrivateKey(seedWords);
    const wallet = WalletContractV4.create({ workchain: 0, publicKey: keyPair.publicKey });
    const walletAddrStr = wallet.address.toString({ bounceable: false });

    const seqno = await getReliableAdminSeqno(walletAddrStr);
    const amountNano = ethers.parseUnits(reqTon.toFixed(6), 9);

    const transfer = wallet.createTransfer({
        seqno,
        secretKey: keyPair.secretKey,
        messages: [
            internal({
                to: destination,
                value: amountNano,
                bounce: false,
                body: (function() {
                    const { beginCell } = require('@ton/core');
                    const memoText = (options?.memo && String(options.memo).trim()) ? String(options.memo).trim() : "TrustPay";
                    return beginCell().storeUint(0, 32).storeStringTail(memoText).endCell();
                })()
            })
        ]
    });

    const extMsg = beginCell().store(storeMessage(external({
        to: wallet.address,
        body: transfer
    }))).endCell();

    const txHash = extMsg.hash().toString('hex');
    const boc = extMsg.toBoc().toString('base64');
    const bRes = await broadcastTonBoc(boc);
    recordAdminBroadcastSeqno(seqno);
    statsCache.timestamp = 0;
    return { ...bRes, txHash, explorer: `https://tonviewer.com/transaction/${txHash}`, senderAddress: walletAddrStr, autoSwapped, swapDetails };
}

async function sendJettonUsdtOnChain(destination, amount, options = {}) {
    const { WalletContractV4, internal, external, storeMessage } = require('@ton/ton');
    const { beginCell, Address } = require('@ton/core');
    const { mnemonicToPrivateKey } = require('@ton/crypto');
    const { ethers } = require('ethers');

    if (typeof payoutQueue !== 'undefined' && payoutQueue?.assertVaultUnlocked) {
        const vCheck = payoutQueue.assertVaultUnlocked({ bdtAmount: 0, allowHighPerTx: true });
        if (!vCheck.allowed) throw new Error(vCheck.error || 'Vault is locked by Security Circuit Breaker.');
    }
    if (!process.env.BOT_TON_SEED) {
        throw new Error("BOT_TON_SEED is not configured in .env");
    }

    const reqUsdt = parseFloat(amount);
    let autoSwapped = false;
    let swapDetails = null;
    let ensureRes = null;

    if (!options?.skipTreasuryCheck) {
        // Strict Treasury & Gas Check (with Auto-Swap if needed)
        ensureRes = await ensureAdminTreasuryForOrder('USDT', reqUsdt, { receiveAddress: destination });
        if (!ensureRes.ok) {
            const t = ensureRes.treasury || { ton: 0, usdt: 0 };
            throw new Error(`এডমিন ওয়ালেটে পর্যাপ্ত USDT বা গ্যাস ফি নেই! বর্তমান ব্যালেন্স: ${t.usdt} USDT | ${t.ton} TON, প্রয়োজন: ${reqUsdt} USDT`);
        }
        autoSwapped = ensureRes.autoSwapped;
        swapDetails = ensureRes.swapDetails || null;
    }

    const seedWords = process.env.BOT_TON_SEED.trim().split(/\s+/);
    const keyPair = await mnemonicToPrivateKey(seedWords);
    const wallet = WalletContractV4.create({ workchain: 0, publicKey: keyPair.publicKey });
    const walletAddrStr = wallet.address.toString({ bounceable: false });

    // 2. Resolve admin's USDT Jetton Wallet
    let adminJettonWallet = ensureRes?.treasury?.usdtJettonWallet || 'EQDE4Uycx9ZudIjjmaqmLx3MFTHjURx2FCU6nlH1bzFWCvZA';
    if (!adminJettonWallet) {
        const usdtMaster = 'EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs';
        try {
            const jwRes = await axios.get(`https://tonapi.io/v2/blockchain/accounts/${usdtMaster}/methods/get_wallet_address?args=${walletAddrStr}`);
            if (jwRes.data?.decoded?.jetton_wallet_address) {
                adminJettonWallet = jwRes.data.decoded.jetton_wallet_address;
            }
        } catch(e) {}
    }
    if (!adminJettonWallet) {
        adminJettonWallet = 'EQDE4Uycx9ZudIjjmaqmLx3MFTHjURx2FCU6nlH1bzFWCvZA';
    }

    const seqno = await getReliableAdminSeqno(walletAddrStr);
    const amountInMicro = Math.floor(reqUsdt * 1e6); // 6 decimals for USDT

    const memoText = (options?.memo && String(options.memo).trim()) ? String(options.memo).trim() : "TrustPay";
    const commentCell = beginCell()
        .storeUint(0, 32)
        .storeStringTail(memoText)
        .endCell();

    const jettonBody = beginCell()
        .storeUint(0xf8a7ea5, 32)
        .storeUint(0, 64)
        .storeCoins(amountInMicro)
        .storeAddress(Address.parse(destination))
        .storeAddress(Address.parse(walletAddrStr))
        .storeBit(0) // custom payload
        .storeCoins(1) // forward_ton_amount
        .storeBit(1) // forward_payload in ref
        .storeRef(commentCell)
        .endCell();

    const transfer = wallet.createTransfer({
        seqno,
        secretKey: keyPair.secretKey,
        messages: [
            internal({
                to: Address.parse(adminJettonWallet),
                value: ethers.parseUnits('0.05', 9),
                bounce: true,
                body: jettonBody
            })
        ]
    });

    const extMsg = beginCell().store(storeMessage(external({
        to: wallet.address,
        body: transfer
    }))).endCell();

    const txHash = extMsg.hash().toString('hex');
    const boc = extMsg.toBoc().toString('base64');
    const bRes = await broadcastTonBoc(boc);
    recordAdminBroadcastSeqno(seqno);
    statsCache.timestamp = 0;
    return { ...bRes, txHash, explorer: `https://tonviewer.com/transaction/${txHash}`, senderAddress: walletAddrStr, autoSwapped, swapDetails };
}

function getMenu(lang) {
    return {
        reply_markup: {
            remove_keyboard: true
        }
    };
}

const processedStartIds = new Set();
const notifiedNewUserIds = new Set();

async function notifyNewUserJoined(userId, userData = {}, isConfirmedBrandNew = false) {
    try {
        if (!userId || Number(userId) <= 0 || userId === 123456789 || userId === 12345 || isNaN(userId)) return;
        const strUserId = userId.toString();
        if (notifiedNewUserIds.has(strUserId)) return;

        // Check user directly from Firestore/Supabase or master backup
        const userRef = db.collection('users').doc(strUserId);
        const userDoc = await userRef.get().catch(() => null);
        const d = (userDoc && userDoc.exists) ? (userDoc.data() || {}) : (allUsersMasterData[strUserId] || null);

        if (d && (d.notifiedNewUser === true || Boolean(d.userNumber))) {
            notifiedNewUserIds.add(strUserId);
            const syncFields = { notifiedNewUser: true };
            if (userData.username !== undefined && userData.username !== d.username) syncFields.username = userData.username;
            if (userData.firstName && userData.firstName !== d.firstName) {
                syncFields.firstName = userData.firstName;
                syncFields.first_name = userData.firstName;
            }
            if (userData.lastName !== undefined && userData.lastName !== d.lastName) {
                syncFields.lastName = userData.lastName;
                syncFields.last_name = userData.lastName;
            }
            if (!d.notifiedNewUser || Object.keys(syncFields).length > 1) {
                userRef.set(syncFields, { merge: true }).catch(() => {});
            }
            return;
        }

        notifiedNewUserIds.add(strUserId);

        // Get sequential userNumber directly from settings counter in Firestore/Supabase
        let userNumber = 168;
        try {
            const counterRef = db.collection('settings').doc('user_counter');
            const counterDoc = await counterRef.get().catch(() => null);
            let current = 167;
            if (counterDoc && counterDoc.exists && typeof counterDoc.data().count === 'number') {
                current = counterDoc.data().count;
            } else {
                current = Math.max(167, Object.keys(allUsersMasterData).length);
            }
            userNumber = Math.max(102, current + 1);
            global_user_counter = userNumber;
            await counterRef.set({ count: userNumber, updatedAt: FieldValue.serverTimestamp() }, { merge: true }).catch(() => {});
        } catch (cErr) {
            userNumber = ++global_user_counter;
        }

        const newProfile = {
            id: Number(userId),
            chatId: strUserId,
            userId: Number(userId),
            username: userData.username || (d?.username || ''),
            firstName: userData.firstName || (d?.firstName || d?.first_name || 'User'),
            first_name: userData.firstName || (d?.firstName || d?.first_name || 'User'),
            lastName: userData.lastName || (d?.lastName || d?.last_name || ''),
            last_name: userData.lastName || (d?.lastName || d?.last_name || ''),
            joinedAt: new Date(),
            status: (d && d.status) ? d.status : 'pending_verification',
            userNumber: userNumber,
            notifiedNewUser: true
        };

        saveUserMasterData(strUserId, newProfile);

        await userRef.set(newProfile, { merge: true }).catch(err => {
            console.warn('[Users] Firestore set error for new user:', err.message);
        });

        const targetGroup = botConfig?.userLogGroupId || botConfig?.newUserGroupId || '-1004477003451';
        if (targetGroup && bot) {
            const rawFirstName = newProfile.firstName || 'User';
            const safeFirstName = String(rawFirstName).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
            const rawUsername = newProfile.username || '';
            const safeUname = rawUsername && rawUsername !== 'Unknown'
                ? ('@' + String(rawUsername).replace(/^@+/, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'))
                : 'None';
            const bdDate = new Date().toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' });

            const alertMsg = `🎉 <b>New User Joined (#${userNumber})</b>\n\n` +
                `👤 <b>Name:</b> <a href="tg://user?id=${userId}">${safeFirstName}</a>\n` +
                `🆔 <b>User ID:</b> <code>${userId}</code>\n` +
                `🔗 <b>Username:</b> ${safeUname}\n` +
                `🔢 <b>User Serial:</b> <code>#${userNumber}</code>\n` +
                `📅 <b>Date:</b> ${bdDate}\n` +
                `📊 <b>Total Users:</b> <b>${userNumber}</b>`;

            await bot.sendMessage(targetGroup, alertMsg, { parse_mode: 'HTML' }).catch(err => {
                console.warn("Failed to notify userLogGroup:", err.message);
            });
        }
    } catch (e) {
        console.error("notifyNewUserJoined error:", e.message);
    }
}

// ==================== REFERRAL & ANTI-CLONE SECURITY ENGINE ====================
let BOT_USERNAME = process.env.BOT_USERNAME || 'TrustPay_app';
if (bot && bot.getMe) {
    bot.getMe().then(me => {
        if (me && me.username && me.username.toLowerCase() !== 'bd_trust_pay_bot') {
            BOT_USERNAME = me.username;
        }
        console.log(`[BOT READY] Active Bot Username: @${BOT_USERNAME}`);
    }).catch(() => {});
}

const REFERRAL_BONUS_BDT = 5;
const REFERRAL_MIN_TX_BDT = 20;

function extractClientDevice(req, bodyOrQuery = {}) {
    const rawIp = (req.headers['x-forwarded-for'] || req.headers['cf-connecting-ip'] || req.ip || '').toString();
    const clientIp = rawIp.split(',')[0].trim().replace(/^::ffff:/, '') || 'unknown_ip';
    const ua = (req.headers['user-agent'] || '').toString();

    let parsedModel = bodyOrQuery.deviceModel || '';
    if (!parsedModel || parsedModel === 'generic_device') {
        const androidMatch = ua.match(/Android\s+[0-9.]+;\s*([^;)]+?)(?:\s+Build\/|\))/i);
        if (androidMatch && androidMatch[1]) {
            parsedModel = androidMatch[1].trim();
        } else if (/iPhone/i.test(ua)) {
            parsedModel = 'iPhone';
        }
    }

    const hwHash = (bodyOrQuery.hwHash || '').toString().trim();
    const deviceUid = (bodyOrQuery.deviceUid || '').toString().trim();
    const phoneModel = (parsedModel || 'unknown_model').toString().trim();
    const ipModelSig = (clientIp !== 'unknown_ip' && phoneModel !== 'unknown_model' && phoneModel !== 'generic_device')
        ? `${clientIp}__${phoneModel}`
        : '';

    return {
        clientIp,
        hwHash,
        deviceUid,
        phoneModel,
        ipModelSig,
        userAgent: ua.slice(0, 220)
    };
}

// In-memory cache for verified device fingerprints to avoid re-reading Firestore on every request
const deviceAntiCloneMemoryCache = new Map();

// Records device fingerprint and detects if this physical mobile already has another Trust Pay account (Clone App / Multi-Account)
async function recordAndVerifyDeviceAntiClone(userId, deviceInfo = {}) {
    if (!userId || Number(userId) === 123456789) return { isClone: false, reason: null };
    const strUserId = String(userId);
    const { hwHash, deviceUid, clientIp, phoneModel, ipModelSig } = deviceInfo;

    // Fast memory cache check (2-hour TTL) to eliminate repeated Firestore reads/writes
    const cacheKey = `${strUserId}_${hwHash || ''}_${deviceUid || ''}`;
    const cachedRecord = deviceAntiCloneMemoryCache.get(cacheKey);
    if (cachedRecord && (Date.now() - cachedRecord.ts < 2 * 60 * 60 * 1000)) {
        return cachedRecord.result;
    }

    let isClone = false;
    let cloneReason = null;
    let matchedUserId = null;

    try {

        // 1. Check persistent browser Device UID registry
        if (deviceUid && deviceUid.length > 5) {
            const uidRef = db.collection('device_uids').doc(deviceUid);
            const uidDoc = await uidRef.get();
            if (uidDoc.exists) {
                const ownerId = String(uidDoc.data().ownerUserId || '');
                if (ownerId && ownerId !== strUserId) {
                    isClone = true;
                    cloneReason = 'same_browser_storage';
                    matchedUserId = ownerId;
                }
            } else {
                await uidRef.set({
                    ownerUserId: strUserId,
                    hwHash: hwHash || '',
                    phoneModel: phoneModel || '',
                    firstIp: clientIp || '',
                    createdAt: FieldValue.serverTimestamp()
                }, { merge: true });
            }
        }

        // 2. Check Hardware Fingerprint + IP/PhoneModel registry (detects Clone Apps like Parallel Space / Dual Messenger on the same phone)
        if (hwHash && hwHash.length > 5) {
            const hwRef = db.collection('device_fingerprints').doc(hwHash);
            const hwDoc = await hwRef.get();
            if (hwDoc.exists) {
                const hwData = hwDoc.data() || {};
                const ownerId = String(hwData.ownerUserId || '');
                if (ownerId && ownerId !== strUserId) {
                    // Same exact hardware GPU + screen + canvas + deviceModel on the same IP or specific model
                    const sameIp = clientIp && clientIp !== 'unknown_ip' && (hwData.lastIp === clientIp || hwData.firstIp === clientIp);
                    const specificAndroidModel = phoneModel && phoneModel !== 'unknown_model' && phoneModel !== 'generic_device' && phoneModel !== 'iPhone';
                    if (sameIp || specificAndroidModel) {
                        isClone = true;
                        cloneReason = 'same_physical_mobile_clone_app';
                        matchedUserId = ownerId;
                    }
                } else {
                    await hwRef.set({ lastIp: clientIp || '', updatedAt: FieldValue.serverTimestamp() }, { merge: true });
                }
            } else {
                await hwRef.set({
                    ownerUserId: strUserId,
                    deviceUid: deviceUid || '',
                    phoneModel: phoneModel || '',
                    firstIp: clientIp || '',
                    lastIp: clientIp || '',
                    createdAt: FieldValue.serverTimestamp()
                }, { merge: true });
            }
        }

        // 3. Save device metadata onto user document
        const userUpdates = {};
        if (hwHash) userUpdates.hwHash = hwHash;
        if (deviceUid) userUpdates.deviceUid = deviceUid;
        if (clientIp && clientIp !== 'unknown_ip') userUpdates.lastIp = clientIp;
        if (phoneModel && phoneModel !== 'unknown_model') userUpdates.phoneModel = phoneModel;
        if (ipModelSig) userUpdates.ipModelSig = ipModelSig;
        if (isClone) {
            userUpdates.isCloneDevice = true;
            userUpdates.cloneMatchedUserId = matchedUserId;
            userUpdates.cloneReason = cloneReason;
        }
        if (Object.keys(userUpdates).length > 0) {
            await db.collection('users').doc(strUserId).set(userUpdates, { merge: true });
        }
    } catch (e) {
        console.warn("recordAndVerifyDeviceAntiClone warning:", e.message);
    }

    const finalResult = { isClone, reason: cloneReason, matchedUserId };
    deviceAntiCloneMemoryCache.set(cacheKey, { result: finalResult, ts: Date.now() });
    return finalResult;
}

const inFlightReferralRegistrations = new Set();

// Registers a new referral ONLY when a brand-new user (never joined bot before) starts the bot or opens the MiniApp via a referral link
async function registerUserReferral(userId, rawReferrerId, userMeta = {}, deviceInfo = {}) {
    const cleanUserId = parseInt(userId);
    const cleanReferrerId = parseInt(String(rawReferrerId || '').replace(/^ref_/i, '').trim());

    if (!cleanUserId || !cleanReferrerId || isNaN(cleanUserId) || isNaN(cleanReferrerId)) return { registered: false, reason: 'invalid_id' };
    if (cleanUserId === 123456789 || cleanReferrerId === 123456789) return { registered: false, reason: 'guest_id' };
    if (cleanUserId === cleanReferrerId) return { registered: false, reason: 'self_referral' };

    const strUserId = String(cleanUserId);
    const strReferrerId = String(cleanReferrerId);

    if (inFlightReferralRegistrations.has(strUserId)) {
        return { registered: false, reason: 'registration_in_progress' };
    }
    inFlightReferralRegistrations.add(strUserId);

    try {
        const [userDoc, referrerDoc, existingRefDoc] = await Promise.all([
            db.collection('users').doc(strUserId).get(),
            db.collection('users').doc(strReferrerId).get(),
            db.collection('referrals').doc(strUserId).get()
        ]);

        // Referrer must exist
        if (!referrerDoc.exists) return { registered: false, reason: 'referrer_not_found' };

        // If user already has a referral record, do not overwrite
        if (existingRefDoc.exists) return { registered: false, reason: 'already_referred' };

        // STRICT CHECK: If user was ALREADY joined in the bot before, NEVER count as referral!
        if (userDoc.exists) {
            const existingData = userDoc.data() || {};
            if (
                existingData.referredBy ||
                existingData.id ||
                existingData.userId ||
                existingData.chatId ||
                existingData.mbsId ||
                existingData.status ||
                existingData.firstName ||
                existingData.first_name ||
                existingData.balance !== undefined ||
                existingData.fiatWallet?.number ||
                existingData.hasSellBalance ||
                existingData.hasDepositWithoutTrade
            ) {
                return { registered: false, reason: 'already_joined_bot' };
            }
        }

        const userData = userDoc.exists ? (userDoc.data() || {}) : {};

        // Run Anti-Clone check against referrer and device registry
        const referrerData = referrerDoc.data() || {};
        const cloneCheck = await recordAndVerifyDeviceAntiClone(cleanUserId, deviceInfo);

        let isBlockedClone = Boolean(cloneCheck.isClone || userData.isCloneDevice);
        let blockReason = cloneCheck.reason || userData.cloneReason || null;

        // Direct comparison between Referrer and Referred User
        const uHw = deviceInfo.hwHash || userData.hwHash || '';
        const uUid = deviceInfo.deviceUid || userData.deviceUid || '';
        const uIp = deviceInfo.clientIp || userData.lastIp || '';
        const uModel = deviceInfo.phoneModel || userData.phoneModel || '';

        if (uUid && referrerData.deviceUid && uUid === referrerData.deviceUid) {
            isBlockedClone = true;
            blockReason = 'same_device_uid_as_referrer';
        } else if (uHw && referrerData.hwHash && uHw === referrerData.hwHash) {
            isBlockedClone = true;
            blockReason = 'same_hardware_as_referrer';
        } else if (uIp && uIp !== 'unknown_ip' && referrerData.lastIp === uIp && uModel && uModel === referrerData.phoneModel) {
            isBlockedClone = true;
            blockReason = 'same_ip_and_phone_as_referrer';
        }

        const refStatus = isBlockedClone ? 'blocked_clone' : 'pending';
        const firstName = userMeta.firstName || userData.firstName || userData.first_name || 'User';
        const username = userMeta.username || userData.username || '';

        const batchPromises = [
            db.collection('users').doc(strUserId).set({
                referredBy: cleanReferrerId,
                referralStatus: refStatus,
                referralBonusPaid: false,
                referredAt: FieldValue.serverTimestamp(),
                ...(isBlockedClone ? { referralBlockReason: blockReason } : {})
            }, { merge: true }),
            db.collection('referrals').doc(strUserId).set({
                referredUserId: cleanUserId,
                referrerId: cleanReferrerId,
                referredName: firstName,
                referredUsername: username,
                status: refStatus,
                blockReason: blockReason || null,
                walletConnected: false,
                qualifyingTxDone: false,
                totalAddMoneyBdt: 0,
                totalSellBdt: 0,
                bonusAmount: REFERRAL_BONUS_BDT,
                bonusPaid: false,
                createdAt: FieldValue.serverTimestamp()
            })
        ];

        await Promise.all(batchPromises);
        if (!isBlockedClone) {
            invalidateGiveawayEligCache(cleanReferrerId);
        }

        // Notify Referrer in Telegram if valid pending referral
        if (!isBlockedClone && bot) {
            const joinNotifyMsg = `${PE.sparkles} <b>নতুন রেফারেল যুক্ত হয়েছে! (New Referral Joined)</b>\n\n` +
                `<blockquote>${PE.user} <b>নতুন ইউজার:</b> <code>${firstName}</code> ${username ? `(@${username})` : ''}\n` +
                `⏳ <b>স্ট্যাটাস:</b> <code>Pending (অ্যাক্টিভেশন বাকি)</code>\n` +
                `${PE.moneyBag} <b>রেফার বোনাস:</b> <code>+৳${REFERRAL_BONUS_BDT} BDT</code></blockquote>\n\n` +
                `⚡ <i>আপনার বন্ধু ওয়ালেট কানেক্ট করে নূন্যতম ২০ টাকা Add Money অথবা ২০ টাকা Crypto Sell করলেই আপনি সাথে সাথে <b>৳${REFERRAL_BONUS_BDT} টাকা বোনাস</b> পেয়ে যাবেন!</i>`;
            bot.sendMessage(cleanReferrerId, joinNotifyMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(() => {});
        }

        return { registered: true, status: refStatus };
    } catch (e) {
        console.error("registerUserReferral error:", e.message);
        return { registered: false, reason: e.message };
    } finally {
        inFlightReferralRegistrations.delete(strUserId);
    }
}

// Evaluates if a referred user has completed all requirements (Wallet Connected + >=20 BDT Add Money OR >=20 BDT Crypto Sell + Anti-Clone Clean) and pays 5 BDT to the referrer
async function checkAndRewardReferral(userId) {
    try {
        if (!userId || Number(userId) === 123456789) return { rewarded: false };
        const cleanUserId = parseInt(userId);
        const strUserId = String(cleanUserId);

        // Zero-Read Fast Path: If user is in allUsersMasterData and has no pending referral, return immediately (0 Firestore reads)
        const memUser = allUsersMasterData[strUserId];
        if (memUser && (!memUser.referredBy || memUser.referralBonusPaid === true || memUser.referralStatus === 'active' || memUser.referralStatus === 'blocked_clone')) {
            return { rewarded: false };
        }

        const userRef = db.collection('users').doc(strUserId);
        const userDoc = await userRef.get();
        if (!userDoc.exists) return { rewarded: false };

        const userData = userDoc.data() || {};
        saveUserMasterData(strUserId, userData);
        const referrerId = userData.referredBy;
        if (!referrerId || userData.referralBonusPaid === true || userData.referralStatus === 'blocked_clone') {
            return { rewarded: false };
        }

        const strReferrerId = String(referrerId);
        const referrerRef = db.collection('users').doc(strReferrerId);
        const referralDocRef = db.collection('referrals').doc(strUserId);

        const referrerDoc = await referrerRef.get();
        if (!referrerDoc.exists) return { rewarded: false };
        const referrerData = referrerDoc.data() || {};

        // 1. Re-verify Anti-Clone & Unique Wallet Security
        let isCloneOrFraud = Boolean(userData.isCloneDevice);
        let fraudReason = userData.cloneReason || null;

        if (!isCloneOrFraud) {
            if (userData.deviceUid && referrerData.deviceUid && userData.deviceUid === referrerData.deviceUid) {
                isCloneOrFraud = true;
                fraudReason = 'same_device_uid_as_referrer';
            } else if (userData.hwHash && referrerData.hwHash && userData.hwHash === referrerData.hwHash) {
                isCloneOrFraud = true;
                fraudReason = 'same_hardware_as_referrer';
            } else if (userData.lastIp && userData.lastIp !== 'unknown_ip' && userData.lastIp === referrerData.lastIp && userData.phoneModel && userData.phoneModel === referrerData.phoneModel) {
                isCloneOrFraud = true;
                fraudReason = 'same_ip_and_phone_as_referrer';
            } else if (userData.fiatWallet?.number && referrerData.fiatWallet?.number && String(userData.fiatWallet.number).trim() === String(referrerData.fiatWallet.number).trim()) {
                isCloneOrFraud = true;
                fraudReason = 'same_fiat_wallet_as_referrer';
            } else if (userData.tonAddress && referrerData.tonAddress && String(userData.tonAddress).trim() === String(referrerData.tonAddress).trim()) {
                isCloneOrFraud = true;
                fraudReason = 'same_ton_wallet_as_referrer';
            }
        }

        // Also check if this user's fiat wallet or TON address is already registered to ANY other user
        // Uses allUsersMasterData in-memory to save Firestore reads
        if (!isCloneOrFraud && userData.fiatWallet?.number) {
            const cleanNum = String(userData.fiatWallet.number).trim();
            for (const [uId, u] of Object.entries(allUsersMasterData || {})) {
                if (String(uId) !== strUserId && u?.fiatWallet?.number && String(u.fiatWallet.number).trim() === cleanNum) {
                    isCloneOrFraud = true;
                    fraudReason = 'duplicate_fiat_wallet_across_accounts';
                    break;
                }
            }
        }
        if (!isCloneOrFraud && userData.tonAddress) {
            const cleanTon = String(userData.tonAddress).trim();
            for (const [uId, u] of Object.entries(allUsersMasterData || {})) {
                if (String(uId) !== strUserId && u?.tonAddress && String(u.tonAddress).trim() === cleanTon) {
                    isCloneOrFraud = true;
                    fraudReason = 'duplicate_ton_wallet_across_accounts';
                    break;
                }
            }
        }

        if (isCloneOrFraud) {
            await Promise.all([
                userRef.set({ referralStatus: 'blocked_clone', referralBlockReason: fraudReason }, { merge: true }),
                referralDocRef.set({ status: 'blocked_clone', blockReason: fraudReason }, { merge: true })
            ]);
            return { rewarded: false, blocked: true, reason: fraudReason };
        }

        // 2. Check Wallet Connected Requirement (Fiat Wallet bKash/Nagad OR Connected TON Wallet)
        const hasFiatWallet = Boolean(userData.fiatWallet && userData.fiatWallet.number && String(userData.fiatWallet.number).trim().length >= 10);
        const hasTonWallet = Boolean(userData.tonAddress && String(userData.tonAddress).trim().length >= 20);
        const walletConnected = hasFiatWallet || hasTonWallet;

        // 3. Check Transaction Requirement (>= 20 TK Add Money OR >= 20 TK Crypto Sell)
        let totalAddMoneyBdt = parseFloat(userData.totalAddMoneyBdt) || 0;
        let totalSellBdt = parseFloat(userData.totalCryptoSellBdt) || 0;

        if (totalAddMoneyBdt < REFERRAL_MIN_TX_BDT && totalSellBdt < REFERRAL_MIN_TX_BDT) {
            const userIds = [cleanUserId, strUserId];
            const [depSnap, sellSnap] = await Promise.all([
                db.collection('deposits').where('userId', 'in', userIds).get().catch(() => null),
                db.collection('miniapp_sells').where('userId', 'in', userIds).get().catch(() => null)
            ]);
            let calcAdd = 0;
            if (depSnap && !depSnap.empty) {
                depSnap.forEach(d => {
                    const dd = d.data();
                    if (dd.status === 'completed') calcAdd += (parseFloat(dd.amount) || 0);
                });
            }
            let calcSell = 0;
            if (sellSnap && !sellSnap.empty) {
                sellSnap.forEach(d => {
                    const sd = d.data();
                    if (sd.status === 'completed') calcSell += (parseFloat(sd.estimatedTk) || 0);
                });
            }
            totalAddMoneyBdt = Math.max(totalAddMoneyBdt, calcAdd);
            totalSellBdt = Math.max(totalSellBdt, calcSell);
        }

        const qualifyingTxDone = (totalAddMoneyBdt >= REFERRAL_MIN_TX_BDT) || (totalSellBdt >= REFERRAL_MIN_TX_BDT);

        // Update progress in referrals collection
        await referralDocRef.set({
            referredUserId: cleanUserId,
            referrerId: parseInt(referrerId),
            referredName: userData.firstName || userData.first_name || 'User',
            referredUsername: userData.username || '',
            walletConnected,
            qualifyingTxDone,
            totalAddMoneyBdt,
            totalSellBdt
        }, { merge: true });

        if (!walletConnected || !qualifyingTxDone) {
            return { rewarded: false, walletConnected, qualifyingTxDone };
        }

        // 4. All conditions met! Atomically mark active and pay 5 BDT bonus to Referrer
        let bonusJustPaid = false;
        let newReferrerBal = 0;

        await db.runTransaction(async (t) => {
            const freshUserDoc = await t.get(userRef);
            const freshRefDoc = await t.get(referrerRef);
            if (!freshUserDoc.exists || !freshRefDoc.exists) return;

            const uData = freshUserDoc.data() || {};
            if (uData.referralBonusPaid === true || uData.referralStatus === 'active' || uData.referralStatus === 'blocked_clone') {
                return;
            }

            const rData = freshRefDoc.data() || {};
            const currentBal = parseFloat(rData.balance) || 0;
            newReferrerBal = Number((currentBal + REFERRAL_BONUS_BDT).toFixed(2));

            t.set(userRef, {
                referralStatus: 'active',
                referralBonusPaid: true,
                referralActivatedAt: FieldValue.serverTimestamp()
            }, { merge: true });

            t.set(referralDocRef, {
                status: 'active',
                bonusPaid: true,
                bonusAmount: REFERRAL_BONUS_BDT,
                walletConnected: true,
                qualifyingTxDone: true,
                activatedAt: FieldValue.serverTimestamp()
            }, { merge: true });

            t.set(referrerRef, {
                balance: newReferrerBal,
                referralEarnings: FieldValue.increment(REFERRAL_BONUS_BDT),
                activeReferralsCount: FieldValue.increment(1)
            }, { merge: true });

            bonusJustPaid = true;
        });

        if (bonusJustPaid && bot) {
            saveUserMasterData(strUserId, { referralStatus: 'active', referralBonusPaid: true });
            saveUserMasterData(strReferrerId, {
                balance: newReferrerBal,
                referralEarnings: (Number(referrerData.referralEarnings || 0) + REFERRAL_BONUS_BDT),
                activeReferralsCount: (Number(referrerData.activeReferralsCount || 0) + 1)
            });
            recordProfitEvent('REFERRAL_BONUS', { referrerId: strReferrerId, amount: REFERRAL_BONUS_BDT });
            const referredName = userData.firstName || userData.first_name || 'User';
            const rewardMsg = `${PE.moneyBag} <b>অভিনন্দন! রেফারেল বোনাস যোগ হয়েছে! (+৳${REFERRAL_BONUS_BDT} BDT)</b> ${PE.party}\n\n` +
                `<blockquote>${PE.user} <b>রেফার ইউজার:</b> <code>${referredName}</code>\n` +
                `${PE.check} <b>স্ট্যাটাস:</b> <code>Active (ওয়ালেট + ২০৳+ লেনদেন সম্পন্ন)</code>\n` +
                `${PE.dollar} <b>প্রাপ্ত বোনাস:</b> <b>+৳${REFERRAL_BONUS_BDT}.00 BDT</b>\n` +
                `${PE.bank} <b>নতুন ব্যালেন্স:</b> <b>৳${newReferrerBal} BDT</b></blockquote>\n\n` +
                `${PE.rocket} <i>বেশি বেশি বন্ধুদের রেফার করুন এবং আনলিমিটেড বোনাস আয় করুন!</i>`;
            bot.sendMessage(referrerId, rewardMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(() => {});
        }

        return { rewarded: bonusJustPaid, newReferrerBal };
    } catch (e) {
        console.error("checkAndRewardReferral error:", e.message);
        return { rewarded: false, error: e.message };
    }
}

bot.onText(/^\/start(?:@\w+)?(?:\s+(.+))?$/i, async (msg, match) => {
    const chatId = msg.chat.id;
    const msgId = msg.message_id;
    const startPayload = (match && match[1]) ? match[1].trim() : '';
    const lockKey = `${chatId}_${msgId}`;

    if (processedStartIds.has(lockKey)) return;
    processedStartIds.add(lockKey);
    if (processedStartIds.size > 2000) processedStartIds.clear();

    const username = msg.from.username || "";
    const firstName = msg.from.first_name || "User";
    const lastName = msg.from.last_name || "";
    const strChatId = chatId.toString();

    try {
        const userRef = db.collection('users').doc(strChatId);
        userStates[chatId] = { step: 'start', failedAttempts: 0, lang: 'en' };

        // 1. Handle referral link FIRST before writing user doc so brand-new user check succeeds
        if (startPayload && /^ref_\d+$/i.test(startPayload)) {
            const referrerId = startPayload.replace(/^ref_/i, '');
            await registerUserReferral(chatId, referrerId, { username, firstName, lastName }, {}).catch(() => {});
        }

        // 1B. Handle xRocket-style Gift Deep Link (/start gift_TPG...)
        const giftMatch = startPayload && String(startPayload).trim().match(/^gift_([A-Z0-9]{6,24})$/i);
        if (giftMatch && giftMatch[1]) {
            const gCode = giftMatch[1].toUpperCase();
            if (msg.chat.type === 'private') {
                await notifyNewUserJoined(chatId, { username, firstName, lastName }, true).catch(() => {});
            }
            try {
                userRef.set({ status: 'verified', verified: true, lastStartAt: FieldValue.serverTimestamp() }, { merge: true }).catch(() => {});
                saveUserMasterData(strChatId, { status: 'verified', verified: true });
            } catch (_) {}

            let giftSummaryLine = `🎁 Tap below to open your mystery gift box!`;
            try {
                const gSnap = await db.collection('tp_gifts').doc(gCode).get();
                if (gSnap.exists) {
                    const gd = gSnap.data() || {};
                    const rem = Math.max(0, Number(gd.maxUsers || 1) - Number(gd.claimedCount || 0));
                    giftSummaryLine =
                        `✨ <b>Mystery Reward Inside!</b>\n` +
                        `👥 <b>Remaining:</b> ${rem}/${gd.maxUsers || 1} spots` +
                        (gd.hasPassword ? `\n🔐 <b>Password Protected</b>` : '') +
                        (Array.isArray(gd.tasks) && gd.tasks.length > 0 ? `\n📢 <b>Tasks:</b> ${gd.tasks.length} channel${gd.tasks.length > 1 ? 's' : ''} to join` : '') +
                        (gd.note ? `\n💬 <i>"${String(gd.note).replace(/[<>&]/g, '')}"</i>` : '');
                }
            } catch (_) {}

            const giftAppUrl = `${WEB_APP_URL}${WEB_APP_URL.includes('?') ? '&' : '?'}startapp=gift_${gCode}`;
            return bot.sendMessage(
                chatId,
                `🎁 <b>Trust Pay Gift Box</b> ✨\n\n${giftSummaryLine}\n\n👇 <i>Tap the button below to activate & claim instantly:</i>`,
                {
                    parse_mode: 'HTML',
                    reply_markup: {
                        inline_keyboard: [
                            [{ text: '🎁 Open & Claim Gift', web_app: { url: giftAppUrl } }]
                        ]
                    }
                }
            ).catch(() => {});
        }

        // 2. Notify "User Joined" group & persist user profile if brand-new (or sync name if existing)
        if (msg.chat.type === 'private') {
            await notifyNewUserJoined(chatId, { username, firstName, lastName }, true).catch(() => {});
        }

        // Direct Instant Access (AdsGram Moderation Compliant — No Forced Join Gate!)
        // Immediately mark user active/verified so they never face any blocking popup
        try {
            userRef.set({
                status: 'verified',
                verified: true,
                lastStartAt: FieldValue.serverTimestamp()
            }, { merge: true }).catch(() => {});
            saveUserMasterData(strChatId, { status: 'verified', verified: true });
        } catch (_) {}

        const directWelcomeMsg = `${PE.gem} <b>Trust Pay</b> ${PE.sparkles}\n\n${PE.user} Welcome <b>${firstName}</b>!\n${PE.check} Fast & secure crypto exchange (USDT / GRAM) with instant bKash & Nagad payouts.\n\n💸 <i>Tap below to launch the app or view live payout proofs:</i>`;
        return bot.sendMessage(chatId, directWelcomeMsg, {
            parse_mode: 'HTML',
            reply_markup: {
                inline_keyboard: [
                    [{ text: '🚀 Open Trust Pay App', web_app: { url: WEB_APP_URL } }],
                    [{ text: '💸 Live Payment Proofs', url: PAYOUT_GROUP_URL }],
                    [{ text: '📢 Official Channel', url: 'https://t.me/TrustPay_official' }]
                ]
            }
        }).catch(e => {
            console.error("directWelcomeMsg send err:", e.message);
            bot.sendMessage(chatId, `💎 Trust Pay ✨\n\nWelcome ${firstName}!\nFast & secure crypto exchange (USDT / GRAM) with instant bKash & Nagad payouts.\n\nTap below to open the app:`, {
                reply_markup: {
                    inline_keyboard: [
                        [{ text: '🚀 Open Trust Pay App', web_app: { url: WEB_APP_URL } }],
                        [{ text: '💸 Live Payment Proofs', url: PAYOUT_GROUP_URL }]
                    ]
                }
            }).catch(() => {});
        });
    } catch (err) {
        console.error("[StartHandlerError]:", err);
        bot.sendMessage(chatId, `💎 <b>Trust Pay</b> ✨\n\nWelcome <b>${firstName}</b>! Fast & secure crypto exchange with instant bKash & Nagad payouts.\n\n👇 <i>Tap below to open the app:</i>`, {
            parse_mode: 'HTML',
            reply_markup: {
                inline_keyboard: [
                    [ { text: '🚀 Open Trust Pay App', web_app: { url: WEB_APP_URL } } ]
                ]
            }
        }).catch(() => {});
    }
});

const activeRefreshLocks = new Set();

bot.on('callback_query', async (query) => {
    const chatId = query.message.chat.id;
    const userId = query.from.id;
    if (!userStates[chatId]) userStates[chatId] = { step: 'menu', failedAttempts: 0, lang: 'en' };
    const lang = userStates[chatId].lang || 'en';

    if (query.data === 'retry_free_payout') {
        // ⛔ DO NOT MODIFY / DO NOT REMOVE — CRITICAL ZERO-TRUST SECURITY GUARD ⛔
        // Verify username is genuinely in valid_referrals before unlocking free payout state!
        const uname = query.from?.username ? query.from.username.toLowerCase() : null;
        if (!uname) return;
        const vDoc = await db.collection('valid_referrals').doc(uname).get().catch(() => null);
        if (!vDoc || !vDoc.exists) {
            bot.answerCallbackQuery(query.id, { text: '⛔ অননুমোদিত রিকোয়েস্ট! আপনার রেফারেল ভেরিফাইড নয়।', show_alert: true }).catch(() => {});
            return;
        }
        userStates[chatId] = { step: 'awaiting_ton_address_free' };
        bot.sendMessage(chatId, '✅ Please send your TON address again:').catch(e => console.error(e.message));
        return;
    }

    if (query.data === 'verify_join') {
        try {
            const activeCheck = await checkUserAccountActive(chatId);
            if (!activeCheck.ok) {
                bot.answerCallbackQuery(query.id, { text: activeCheck.error, show_alert: true }).catch(() => {});
                return;
            }
            const check = await checkUserCommunities(userId);
            if (check.allJoined) {
                await db.collection('users').doc(chatId.toString()).set({ 
                    status: 'verified', 
                    verified: true, 
                    language: 'en',
                    updatedAt: FieldValue.serverTimestamp() 
                }, { merge: true });
                saveUserMasterData(chatId.toString(), { status: 'verified', verified: true, language: 'en' });
                if (userStates[chatId]) userStates[chatId].lang = 'en';
                
                // 1. Remove the old inline keyboard from the /start message
                bot.editMessageReplyMarkup({ inline_keyboard: [] }, { chat_id: chatId, message_id: query.message.message_id }).catch(()=>{});

                // 2. Clear old persistent keyboard with a silent fast-deleting message
                bot.sendMessage(chatId, "...", { reply_markup: { remove_keyboard: true } }).catch(e => console.error(e.message)).then(delMsg => {
                    if (delMsg && delMsg.message_id) {
                        setTimeout(() => bot.deleteMessage(chatId, delMsg.message_id).catch(()=>{}), 100);
                    }
                }).catch(()=>{});

                // 3. Send clean welcome message with the Open App button
                const msgText = `${PE.party} <b>ভেরিফিকেশন সফল! (Verified!)</b>\n\n${PE.gem} Trust Pay-তে স্বাগতম <b>${query.from.first_name || ''}</b>। আপনার অ্যাকাউন্ট সম্পূর্ণ প্রস্তুত।\n\n${PE.zap} <i>অ্যাপ ওপেন করতে নিচের বোতামে চাপ দিন:</i>`;
                bot.sendMessage(chatId, msgText, {
                    parse_mode: 'HTML',
                    reply_markup: {
                        inline_keyboard: [
                            [ { text: '🚀 অ্যাপ ওপেন করুন (Open App)', web_app: { url: WEB_APP_URL } } ]
                        ]
                    }
                }).catch(e => console.error(e.message));
                
            } else {
                let alertMsg = '❌ Please join our official channels first!';
                if (!check.inChannel && !check.inGroup) {
                    alertMsg = '❌ Please join TrustPay Official (@TrustPay_official) & Payout Channel (@TrustPay_payout) first!';
                } else if (!check.inChannel) {
                    alertMsg = '❌ Please join TrustPay Official (@TrustPay_official) first!';
                } else if (!check.inGroup) {
                    alertMsg = '❌ Please join TrustPay Payout (@TrustPay_payout) first!';
                }
                bot.answerCallbackQuery(query.id, { text: alertMsg, show_alert: true });
            }
        } catch (error) {
            bot.answerCallbackQuery(query.id, { text: t.bn.notJoined, show_alert: true });
        }
    }
    
    if (query.data === 'lang_en' || query.data === 'lang_bn') {
        userStates[chatId].lang = query.data === 'lang_en' ? 'en' : 'bn';
        const l = userStates[chatId].lang;
        await db.collection('users').doc(chatId.toString()).update({ language: l });
        bot.sendMessage(chatId, t[l].mainMenuMsg, getMenu(l)).catch(e => console.error(e.message));
    }

            if (query.data.startsWith('crypto_')) {
        let addr = botEvmAddress;
        if (query.data === 'crypto_aptos') addr = process.env.APTOS_ADDRESS;
        
        if (query.data === 'crypto_bep20') {
            const uniqueAmount = (0.12 + (Math.floor(Math.random() * 9000) + 1000) / 100000).toFixed(5);
            userStates[chatId].expectedUsdt = parseFloat(uniqueAmount);
            userStates[chatId].bep20Timer = Date.now() + 5 * 60 * 1000;
            userStates[chatId].step = 'awaiting_bep20_auto';
            
            const msg = lang === 'bn' 
                ? "🏦 **BEP20 (USDT) অটো-ভেরিফিকেশন**\n\nনিচের অ্যাড্রেসে ঠিক **" + uniqueAmount + " USDT** সেন্ড করুন:\n\n`" + addr + "`\n\n🔲 **QR Code:** স্ক্যান করলে অ্যাড্রেস এবং অ্যামাউন্ট অটো-ফিল হয়ে যাবে!\n\n⏳ আমরা আগামী ৫ মিনিট আপনার ট্রানজেকশন অটোমেটিক চেক করছি... পেমেন্ট আসার সাথে সাথে আপনাকে জানানো হবে!"
                : "🏦 **BEP20 (USDT) Auto-Verification**\n\nSend EXACTLY **" + uniqueAmount + " USDT** to this address:\n\n`" + addr + "`\n\n🔲 **QR Code:** Scan the QR code above to auto-fill the amount and address!\n\n⏳ We are automatically scanning for your transaction for the next 5 minutes... You will be notified instantly when it arrives!";
                
            const amountWei = ethers.parseUnits(uniqueAmount.toString(), 18).toString();
            const qrText = `ethereum:0x55d398326f99059fF775485246999027B3197955@56/transfer?address=${addr}&uint256=${amountWei}`;
            const qrUrl = `https://quickchart.io/qr?size=300&text=${encodeURIComponent(qrText)}`;
            
            bot.sendPhoto(chatId, qrUrl, { caption: msg, parse_mode: 'Markdown' }).catch(err => {
                bot.sendMessage(chatId, msg, { parse_mode: 'Markdown' }).catch(e => console.error(e.message));
            });
            return;
        }

        userStates[chatId].step = 'awaiting_screenshot';
        userStates[chatId].failedAttempts = 0;
        bot.sendMessage(chatId, t[lang].cryptoAddr.replace('{address}', addr), { parse_mode: 'Markdown' }).catch(e => console.error(e.message));
    }

    if (query.data === 'give_address') {
        const username = query.from.username ? query.from.username.toLowerCase() : null;
        if (!username) {
            bot.sendMessage(chatId, "⚠️ You need to set a Telegram Username in your profile to use the Free method!").catch(e => console.error(e.message));
            return;
        }

        // Check if username is in valid_referrals
        const doc = await db.collection('valid_referrals').doc(username).get();
        if (doc.exists) {
            userStates[chatId].step = 'awaiting_ton_address_free';
            bot.sendMessage(chatId, "🎉 *Referral Verified!*\n\nPlease send your *TON Address* to receive your free payment:", { parse_mode: 'Markdown' }).catch(e => console.error(e.message));
        } else {
            // Check cooldown
            const now = Date.now();
            if (userStates[chatId].verifyCooldown && now < userStates[chatId].verifyCooldown) {
                const mins = Math.ceil((userStates[chatId].verifyCooldown - now) / 60000);
                bot.sendMessage(chatId, `⏳ *Referral not complete!*\nWe are still checking. Please try again in ${mins} minutes.`, { parse_mode: 'Markdown' }).catch(e => console.error(e.message));
                return;
            }

            // Set 30 mins cooldown
            userStates[chatId].verifyCooldown = now + 30 * 60000;
            bot.sendMessage(chatId, `⏳ *Referral not complete!*\nWe have sent a request to the admin to check your username. Please click Verify again after 30 minutes.`, { parse_mode: 'Markdown' }).catch(e => console.error(e.message));
            
            // Notify Admin Group
            const config = botConfig;
            if (config.adminGroupId) {
                bot.sendMessage(config.adminGroupId, `🔔 *New Verify Request*\nUser: @${username} (ID: ${chatId})\n\nAdmin: Check your dashboard. If valid, just reply with \`@${username}\` here.`, { parse_mode: 'Markdown' }).catch(e => console.error(e.message));
            }
        }
    }

    if (query.data && (query.data.startsWith('refresh_profit:') || query.data.startsWith('view_profit:'))) {
        if (String(query.from?.id) !== MASTER_ADMIN_ID) {
            bot.answerCallbackQuery(query.id, { text: '⛔ শুধুমাত্র অ্যাডমিন এই বাটন ব্যবহার করতে পারবেন।', show_alert: true }).catch(() => {});
            return;
        }
        const parts = query.data.split(':');
        const isSwitch = query.data.startsWith('view_profit:');
        const targetDate = parts[1] || getBangladeshDateKey();
        const msgId = query.message?.message_id;
        const lockKey = `${chatId}_${msgId}`;

        if (activeRefreshLocks.has(lockKey)) {
            bot.answerCallbackQuery(query.id, { text: '⏳ ইতিমধ্যে লোড হচ্ছে...' }).catch(() => {});
            return;
        }
        activeRefreshLocks.add(lockKey);

        // Instant answer to stop Telegram button spinner immediately
        bot.answerCallbackQuery(query.id, { text: isSwitch ? `📅 ${targetDate} অডিট লোড হচ্ছে...` : '🔄 লাইভ হিসাব লোড হচ্ছে...' }).catch(() => {});

        try {
            const audit = await getDailyProfitAudit(targetDate);
            const reportMsg = formatDailyProfitTelegramReport(audit);
            const replyMarkup = getDailyProfitTelegramMarkup(audit);

            try {
                await bot.editMessageText(reportMsg, {
                    chat_id: chatId,
                    message_id: msgId,
                    parse_mode: 'HTML',
                    reply_markup: replyMarkup
                });
            } catch (editErr) {
                const errMsg = String(editErr?.message || '');
                if (errMsg.includes('message is not modified') || errMsg.includes('MESSAGE_NOT_MODIFIED')) {
                    return;
                }
                // Fallback without markup if markup failed
                try {
                    await bot.editMessageText(reportMsg, {
                        chat_id: chatId,
                        message_id: msgId,
                        parse_mode: 'HTML'
                    });
                } catch (_) {}
            }
        } catch (err) {
            console.error('[profitCallback] Error:', err.message);
        } finally {
            setTimeout(() => activeRefreshLocks.delete(lockKey), 1500);
        }
        return;
    }
});

// ============================================================================
// EXECUTIVE DAILY PROFIT LEDGER & AUTOMATED MIDNIGHT AUDIT ENGINE
// ============================================================================
function toEpochMs(ts) {
    if (!ts) return 0;
    if (typeof ts === 'number') return ts < 1e11 ? ts * 1000 : ts;
    if (ts._seconds) return ts._seconds * 1000;
    if (ts.seconds) return ts.seconds * 1000;
    if (typeof ts.toDate === 'function') {
        try { return ts.toDate().getTime(); } catch (_) {}
    }
    const d = new Date(ts).getTime();
    return isNaN(d) ? 0 : d;
}

function getBangladeshDateKey(epochMs = Date.now()) {
    const ms = toEpochMs(epochMs);
    const d = new Date(ms + 6 * 3600 * 1000);
    return d.toISOString().slice(0, 10);
}

// Exclude admin/developer test transactions (User ID: 8799135330, MBS: MBS35330)
function isAdminTestAccount(userId, item = {}) {
    const rawId = String(userId || item.userId || item.chatId || '').trim();
    const mbs = String(item.mbsId || item.userMbsId || '').toUpperCase().trim();
    if (rawId === '8799135330' || rawId.endsWith('8799135330')) return true;
    if (mbs === 'MT999999' || mbs === 'MBS35330' || mbs.includes('999999') || mbs.includes('35330')) return true;
    if (item.username === 'maruf' || item.username === 'maruff666' || item.username === 'maruf_teach') return true;
    return false;
}

async function recordProfitEvent(type, payload = {}) {
    try {
        if (isAdminTestAccount(payload.userId || payload.referrerId, payload)) return;
        const nowMs = Date.now();
        const dateKey = getBangladeshDateKey(nowMs);
        const eventDoc = {
            type, // 'BUY_SPREAD' | 'SELL_SPREAD' | 'WITHDRAWAL_FEE' | 'SPIN_REWARD' | 'REFERRAL_BONUS'
            ...payload,
            dateKey,
            timestamp: nowMs,
            createdAt: FieldValue.serverTimestamp()
        };
        await db.collection('profit_events').add(eventDoc);
    } catch (e) {
        console.warn('[recordProfitEvent] Warning:', e.message);
    }
}

const dailyProfitAuditCache = new Map();

async function getDailyProfitAudit(targetDateStr = null) {
    const todayKey = getBangladeshDateKey();
    const dateKey = targetDateStr || todayKey;

    // 1. Check In-Memory Cache (Saves multi-collection scans on repeated requests)
    const cachedAudit = dailyProfitAuditCache.get(dateKey);
    const cacheTtlMs = (dateKey === todayKey) ? 30000 : 300000;
    if (cachedAudit && (Date.now() - cachedAudit.ts < cacheTtlMs)) {
        return cachedAudit.data;
    }

    // 2. For past dates, check persisted snapshot in daily_profits (auditVersion === 2 required)
    if (dateKey !== todayKey) {
        try {
            const savedSnap = await db.collection('daily_profits').doc(dateKey).get();
            if (savedSnap.exists && savedSnap.data()?.date === dateKey && savedSnap.data()?.auditVersion === 2) {
                const savedData = { ...savedSnap.data(), isToday: false };
                dailyProfitAuditCache.set(dateKey, { ts: Date.now(), data: savedData });
                return savedData;
            }
        } catch (_) {}
    }

    const startMs = new Date(dateKey + 'T00:00:00+06:00').getTime();
    const endMs = new Date(dateKey + 'T23:59:59.999+06:00').getTime();

    // Dynamically retrieve current settings rates
    const buyRates = cachedMarketRates?.buyRates || { USDT: 137, GRAM: 135, TON: 135 };
    const sellRates = cachedMarketRates?.sellRates || { USDT: 118, GRAM: 80, TON: 80 };

    let depositOrdersCount = 0;
    let depositVolumeBdt = 0;

    let p2pOrdersCount = 0;
    let p2pVolumeBdt = 0;

    let buyOrdersCount = 0;
    let buyVolumeBdt = 0;
    let buyGramAmount = 0;
    let buyUsdtAmount = 0;
    let buyTonAmount = 0;
    let gramSpreadProfit = 0;
    let usdtSpreadProfit = 0;
    let tonSpreadProfit = 0;

    let sellOrdersCount = 0;
    let sellVolumeBdt = 0;
    let sellGramAmount = 0;
    let sellUsdtAmount = 0;
    let sellTonAmount = 0;

    let withdrawOrdersCount = 0;
    let withdrawTotalBdt = 0;
    let withdrawFeesCollected = 0;

    let spinRewardsBdt = 0;
    let spinRewardsCount = 0;

    let referralBonusesBdt = 0;
    let referralBonusesCount = 0;

    // Parallel bounded fetch (limit 150) to protect 50k daily read quota
    let depSnap = { forEach: () => {} };
    let p2pSnap = { forEach: () => {} };
    let buysSnap = { forEach: () => {} };
    let sellsSnap = { forEach: () => {} };
    let fwSnap = { forEach: () => {} };
    let eventsSnap = { forEach: () => {} };

    const safeBoundedGet = (colName) =>
        db.collection(colName).orderBy('timestamp', 'desc').limit(150).get()
            .catch(() => db.collection(colName).limit(150).get())
            .catch(() => null);

    try {
        const [dRes, pRes, bRes, sRes, wRes, eRes] = await Promise.all([
            safeBoundedGet('deposits'),
            safeBoundedGet('p2p_transfers'),
            safeBoundedGet('miniapp_buys'),
            safeBoundedGet('miniapp_sells'),
            safeBoundedGet('fiat_withdrawals'),
            db.collection('profit_events').where('dateKey', '==', dateKey).limit(200).get().catch(() => null)
        ]);
        if (dRes) depSnap = dRes;
        if (pRes) p2pSnap = pRes;
        if (bRes) buysSnap = bRes;
        if (sRes) sellsSnap = sRes;
        if (wRes) fwSnap = wRes;
        if (eRes) eventsSnap = eRes;
    } catch (e) {
        console.warn('[getDailyProfitAudit] Parallel fetch error:', e.message);
    }

    // Process Deposits
    depSnap.forEach(doc => {
        const d = doc.data();
        if (isAdminTestAccount(d.userId, d)) return;
        const ts = toEpochMs(d.timestamp || d.createdAt);
        if (ts >= startMs && ts <= endMs) {
            const status = (d.status || '').toLowerCase();
            if (status === 'completed' || status === 'approved' || !status) {
                depositOrdersCount++;
                depositVolumeBdt += (parseFloat(d.amount || 0) || 0);
            }
        }
    });

    // Process P2P
    p2pSnap.forEach(doc => {
        const p = doc.data();
        if (isAdminTestAccount(p.senderId, p) || isAdminTestAccount(p.receiverId, p)) return;
        const ts = toEpochMs(p.createdAt || p.timestamp);
        if (ts >= startMs && ts <= endMs) {
            p2pOrdersCount++;
            p2pVolumeBdt += (parseFloat(p.amount || 0) || 0);
        }
    });

    // Process Crypto Buys (Platform makes profit strictly on user BUY spread)
    buysSnap.forEach(doc => {
        const b = doc.data();
        if (isAdminTestAccount(b.userId, b)) return;
        const ts = toEpochMs(b.completedAt || b.timestamp);
        if (ts >= startMs && ts <= endMs) {
            const status = (b.status || '').toLowerCase();
            if (status === 'completed' || status === 'paid' || status === 'approved') {
                const asset = (b.asset || '').toUpperCase();
                if (asset === 'GRAM' || asset === 'TON' || asset === 'USDT') {
                    buyOrdersCount++;
                    const bdt = parseFloat(b.totalBdt || b.amountBdt || 0) || 0;
                    const crypto = parseFloat(b.amount || b.cryptoAmount || 0) || 0;
                    buyVolumeBdt += bdt;

                    const bRate = Number(buyRates[asset]) || (asset === 'USDT' ? 137 : 100);
                    const sRate = Number(sellRates[asset]) || (asset === 'USDT' ? 118 : 80);
                    const spread = Math.max(0, bRate - sRate);

                    if (asset === 'USDT') {
                        buyUsdtAmount += crypto;
                        usdtSpreadProfit += (crypto * spread);
                    } else if (asset === 'TON') {
                        buyTonAmount += crypto;
                        tonSpreadProfit += (crypto * spread);
                    } else {
                        buyGramAmount += crypto;
                        gramSpreadProfit += (crypto * spread);
                    }
                }
            }
        }
    });

    // Process Crypto Sells (Zero profit on Sell: platform pays BDT to acquire crypto)
    sellsSnap.forEach(doc => {
        const s = doc.data();
        if (isAdminTestAccount(s.userId, s)) return;
        const ts = toEpochMs(s.completedAt || s.timestamp);
        if (ts >= startMs && ts <= endMs) {
            const status = (s.status || '').toLowerCase();
            if (status === 'completed' || !status) {
                const asset = (s.asset || '').toUpperCase();
                if (asset === 'GRAM' || asset === 'TON' || asset === 'USDT') {
                    sellOrdersCount++;
                    const bdt = parseFloat(s.bdtAmount || s.totalBdt || s.estimatedTk || 0) || 0;
                    const crypto = parseFloat(s.cryptoAmount || s.amount || 0) || 0;
                    sellVolumeBdt += bdt;

                    if (asset === 'USDT') {
                        sellUsdtAmount += crypto;
                    } else if (asset === 'TON') {
                        sellTonAmount += crypto;
                    } else {
                        sellGramAmount += crypto;
                    }
                }
            }
        }
    });

    // Process Fiat Withdrawals (Pass-through send-money fee, 0 platform profit)
    fwSnap.forEach(doc => {
        const w = doc.data();
        if (isAdminTestAccount(w.userId, w)) return;
        const ts = toEpochMs(w.completedAt || w.timestamp);
        if (ts >= startMs && ts <= endMs) {
            const status = (w.status || '').toLowerCase();
            if (status === 'completed' || status === 'approved') {
                withdrawOrdersCount++;
                const amt = parseFloat(w.amount || 0) || 0;
                withdrawTotalBdt += amt;

                const fee = parseFloat(w.fee || (amt - (parseFloat(w.receiveAmount || w.sentAmount) || (amt - 5))) || 5) || 5;
                withdrawFeesCollected += fee;
            }
        }
    });

    // Process Profit Events
    eventsSnap.forEach(doc => {
        const ev = doc.data();
        if (isAdminTestAccount(ev.userId, ev)) return;
        if (ev.type === 'SPIN_REWARD') {
            spinRewardsBdt += (parseFloat(ev.bdtWon || ev.amount || 0) || 0);
            spinRewardsCount++;
        } else if (ev.type === 'REFERRAL_BONUS') {
            referralBonusesBdt += (parseFloat(ev.amount || 5) || 5);
            referralBonusesCount++;
        }
    });

    // Fallback for Spin/Referral if no explicit profit_events exist yet today
    if (spinRewardsBdt === 0) {
        try {
            const spinUsersSnap = await db.collection('users').where('lastSpinWinDate', '==', dateKey).limit(100).get();
            spinUsersSnap.forEach(d => {
                if (isAdminTestAccount(d.id, d.data())) return;
                const u = d.data();
                const dailyWon = parseFloat(u.dailySpinWonBdt || 0);
                if (dailyWon > 0) {
                    spinRewardsBdt += dailyWon;
                    spinRewardsCount++;
                }
            });
        } catch (_) {}
    }

    // Platform Accounting Logic:
    // 1. Gross Profit = Only Crypto BUY Spread Margin (Users buy at buyRate, platform inventory valued at sellRate)
    // 2. Sell Orders = 0 profit (funds leave platform to acquire crypto)
    // 3. Withdrawal Fees = 0 profit (fee charged covers admin's bKash/Nagad send-money cost)
    const buySpreadProfit = Math.round((gramSpreadProfit + usdtSpreadProfit + tonSpreadProfit) * 100) / 100;
    const grossIncome = buySpreadProfit;
    const totalExpenses = Math.round((spinRewardsBdt + referralBonusesBdt) * 100) / 100;
    const netProfit = Math.round((grossIncome - totalExpenses) * 100) / 100;
    const netCashFlowBdt = Math.round((depositVolumeBdt - withdrawTotalBdt) * 100) / 100;

    // 70% pure savings, 30% operational liquidity buffer
    const recommendedSavingsBdt = netProfit > 0 ? Math.round((netProfit * 0.70) * 100) / 100 : 0;
    const liquidityBufferBdt = netProfit > 0 ? Math.round((netProfit * 0.30) * 100) / 100 : 0;

    const formattedDate = new Date(dateKey + 'T12:00:00+06:00').toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });

    const auditData = {
        auditVersion: 2,
        date: dateKey,
        formattedDate,
        isToday: dateKey === todayKey,
        isProfit: netProfit >= 0,
        grossIncome,
        totalExpenses,
        netProfit,
        netCashFlowBdt,
        recommendedSavingsBdt,
        liquidityBufferBdt,
        tradingSpreadProfit: buySpreadProfit,
        depositOrdersCount,
        depositVolumeBdt: Math.round(depositVolumeBdt * 100) / 100,
        withdrawOrdersCount,
        withdrawTotalBdt: Math.round(withdrawTotalBdt * 100) / 100,
        withdrawFeesCollected: Math.round(withdrawFeesCollected * 100) / 100,
        buyOrdersCount,
        buyVolumeBdt: Math.round(buyVolumeBdt * 100) / 100,
        buySpreadProfit,
        gramSpreadProfit: Math.round(gramSpreadProfit * 100) / 100,
        usdtSpreadProfit: Math.round(usdtSpreadProfit * 100) / 100,
        tonSpreadProfit: Math.round(tonSpreadProfit * 100) / 100,
        sellOrdersCount,
        sellVolumeBdt: Math.round(sellVolumeBdt * 100) / 100,
        sellSpreadProfit: 0,
        p2pOrdersCount,
        p2pVolumeBdt: Math.round(p2pVolumeBdt * 100) / 100,
        gramVolume: Math.round((buyGramAmount + sellGramAmount) * 1000) / 1000,
        buyGramAmount: Math.round(buyGramAmount * 1000) / 1000,
        sellGramAmount: Math.round(sellGramAmount * 1000) / 1000,
        usdtVolume: Math.round((buyUsdtAmount + sellUsdtAmount) * 100) / 100,
        buyUsdtAmount: Math.round(buyUsdtAmount * 100) / 100,
        sellUsdtAmount: Math.round(sellUsdtAmount * 100) / 100,
        spinRewardsBdt: Math.round(spinRewardsBdt * 100) / 100,
        spinRewardsCount,
        referralBonusesBdt: Math.round(referralBonusesBdt * 100) / 100,
        referralBonusesCount,
        gasFeeAdminPocket: 0,
        ratesApplied: {
            GRAM_BUY: buyRates.GRAM || 100,
            GRAM_SELL: sellRates.GRAM || 80,
            GRAM_SPREAD: (buyRates.GRAM || 100) - (sellRates.GRAM || 80),
            USDT_BUY: buyRates.USDT || 137,
            USDT_SELL: sellRates.USDT || 118,
            USDT_SPREAD: (buyRates.USDT || 137) - (sellRates.USDT || 118)
        },
        updatedAt: Date.now()
    };

    // Save snapshot in daily_profits collection & memory cache
    dailyProfitAuditCache.set(dateKey, { ts: Date.now(), data: auditData });
    db.collection('daily_profits').doc(dateKey).set(auditData, { merge: true }).catch(() => {});

    return auditData;
}

// Compact, Mobile-Optimized HTML Report
function formatDailyProfitTelegramReport(audit) {
    const isProfitable = audit.netProfit >= 0;
    const profitSign = audit.netProfit > 0 ? '+' : '';
    const statusText = isProfitable ? '🟢 লাভজনক দিন (NET PROFIT)' : '🔴 ঘাটতি (LOSS)';
    const cfSign = (audit.netCashFlowBdt || 0) > 0 ? '+' : '';

    return `📊 <b>দৈনিক পূর্ণাঙ্গ অডিট ও প্রফিট রিপোর্ট</b>
📅 <b>তারিখ:</b> <code>${audit.formattedDate}</code> <i>${audit.isToday ? '(আজকের লাইভ)' : '(পূর্ণাঙ্গ ২৪ ঘণ্টা)'}</i>
━━━━━━━━━━━━━━━━━━━━

📥 <b>ক্যাশ ফ্লো (Money In vs Out):</b>
• 🟢 Add Money (ডিপোজিট): <b>+৳${(audit.depositVolumeBdt || 0).toFixed(2)}</b> <i>(${audit.depositOrdersCount || 0}টি সফল)</i>
• 🔴 Cash Out (উইথড্র পেইড): <b>-৳${(audit.withdrawTotalBdt || 0).toFixed(2)}</b> <i>(${audit.withdrawOrdersCount || 0}টি পেইড)</i>
• 💼 <b>নিট ক্যাশ ব্যালেন্স:</b> <b>${cfSign}৳${(audit.netCashFlowBdt || 0).toFixed(2)} BDT</b>

━━━━━━━━━━━━━━━━━━━━
🪙 <b>ক্রিপ্টো লেনদেন ভলিউম (Crypto Orders):</b>
• 🛒 ইউজার বাই: <b>৳${(audit.buyVolumeBdt || 0).toFixed(2)}</b> <i>(${audit.buyOrdersCount || 0}টি Buy | ${audit.buyGramAmount > 0 ? audit.buyGramAmount + ' GRAM ' : ''}${audit.buyUsdtAmount > 0 ? audit.buyUsdtAmount + ' USDT' : ''}${audit.buyOrdersCount === 0 ? '০ টি' : ''})</i>
• 🔄 ইউজার সেল: <b>৳${(audit.sellVolumeBdt || 0).toFixed(2)}</b> <i>(${audit.sellOrdersCount || 0}টি Sell | ${audit.sellGramAmount > 0 ? audit.sellGramAmount + ' GRAM ' : ''}${audit.sellUsdtAmount > 0 ? audit.sellUsdtAmount + ' USDT' : ''}${audit.sellOrdersCount === 0 ? '০ টি' : ''})</i>
<i>(💡 ইউজার সেলে প্ল্যাটফর্মের টাকা গেছে ও ক্রিপ্টো জমা হয়েছে — এখানে কোনো লাভ ধরা হয় না)</i>

━━━━━━━━━━━━━━━━━━━━
💰 <b>প্ল্যাটফর্ম গ্রস আয় (Gross Revenue):</b>
• 🔹 ক্রিপ্টো বাই স্প্রেড প্রফিট: <b>+৳${(audit.buySpreadProfit || 0).toFixed(2)} BDT</b>
  └ GRAM প্রফিট: ৳${(audit.gramSpreadProfit || 0).toFixed(2)} <i>(${audit.ratesApplied?.GRAM_SPREAD ? '৳' + audit.ratesApplied.GRAM_SPREAD + '/GRAM লাভ' : ''})</i>
  └ USDT প্রফিট: ৳${(audit.usdtSpreadProfit || 0).toFixed(2)} <i>(${audit.ratesApplied?.USDT_SPREAD ? '৳' + audit.ratesApplied.USDT_SPREAD + '/USDT লাভ' : ''})</i>
• 🔹 উইথড্র সার্ভিস ফি: <b>৳০.০০</b> <i>(বিকাশ/নগদ সেন্ড মানি খরচে সমর্পণ)</i>
💵 <b>সর্বমোট গ্রস আয়:</b> <b>+৳${(audit.grossIncome || 0).toFixed(2)} BDT</b>

━━━━━━━━━━━━━━━━━━━━
📉 <b>পরিচালন ব্যয় ও বোনাস (Expenses):</b>
• 🔸 স্পিন ক্যাশ রিওয়ার্ড: <b>-৳${(audit.spinRewardsBdt || 0).toFixed(2)}</b> <i>(${audit.spinRewardsCount || 0}টি উইন)</i>
• 🔸 রেফারেল বোনাস: <b>-৳${(audit.referralBonusesBdt || 0).toFixed(2)}</b> <i>(${audit.referralBonusesCount || 0}টি বোনাস)</i>
• 🔸 ব্লকচেইন গ্যাস ফি: <b>৳০.০০</b> <i>(ইউজার ব্যালেন্স থেকে কর্তিত)</i>
💸 <b>সর্বমোট পরিচালন ব্যয়:</b> <b>-৳${(audit.totalExpenses || 0).toFixed(2)} BDT</b>

━━━━━━━━━━━━━━━━━━━━
🏆 <b>${audit.isToday ? 'আজকের লাইভ' : 'চূড়ান্ত'} নিট প্রফিট (Net Operating Profit):</b>
💎 <b>${profitSign}৳${(audit.netProfit || 0).toFixed(2)} BDT</b>
📌 <b>অবস্থা:</b> <b>${statusText}</b>
━━━━━━━━━━━━━━━━━━━━

🏦 <b>সেভিংস ফান্ড ও রিজার্ভ প্ল্যান (70% - 30%):</b>
• 💰 <b>৭০% সঞ্চয় ফান্ড:</b> <code>৳${(audit.recommendedSavingsBdt || 0).toFixed(2)} BDT</code> (ব্যাংক সেভিংস)
• 🛡️ <b>৩০% ব্যাকআপ রিজার্ভ:</b> <code>৳${(audit.liquidityBufferBdt || 0).toFixed(2)} BDT</code> (ওয়ালেট ব্যালেন্স)

━━━━━━━━━━━━━━━━━━━━
⚡️ <i>Trust Pay Executive Engine</i>`;
}

function formatDailyProfitPlainText(audit) {
    const isProfitable = audit.netProfit >= 0;
    const profitSign = audit.netProfit > 0 ? '+' : '';
    const statusText = isProfitable ? 'লাভজনক দিন (PROFIT)' : 'ঘাটতি (LOSS)';
    const cfSign = (audit.netCashFlowBdt || 0) > 0 ? '+' : '';

    return `📊 দৈনিক পূর্ণাঙ্গ অডিট ও প্রফিট রিপোর্ট
📅 তারিখ: ${audit.formattedDate} ${audit.isToday ? '(আজকের লাইভ)' : '(পূর্ণাঙ্গ ২৪ ঘণ্টা)'}
━━━━━━━━━━━━━━━━━━━━
📥 ক্যাশ ফ্লো (Money In vs Out):
• Add Money (ডিপোজিট): +৳${(audit.depositVolumeBdt || 0).toFixed(2)} (${audit.depositOrdersCount || 0}টি)
• Cash Out (উইথড্র পেইড): -৳${(audit.withdrawTotalBdt || 0).toFixed(2)} (${audit.withdrawOrdersCount || 0}টি)
• নিট ক্যাশ ব্যালেন্স: ${cfSign}৳${(audit.netCashFlowBdt || 0).toFixed(2)} BDT

━━━━━━━━━━━━━━━━━━━━
🪙 ক্রিপ্টো ট্রেডিং ভলিউম:
• ইউজার বাই: ৳${(audit.buyVolumeBdt || 0).toFixed(2)} (${audit.buyOrdersCount || 0}টি Buy)
• ইউজার সেল: ৳${(audit.sellVolumeBdt || 0).toFixed(2)} (${audit.sellOrdersCount || 0}টি Sell)

━━━━━━━━━━━━━━━━━━━━
💰 প্ল্যাটফর্ম গ্রস আয়:
• বাই স্প্রেড প্রফিট: +৳${(audit.buySpreadProfit || 0).toFixed(2)} BDT
• সেল স্প্রেড প্রফিট: ৳0.00 (প্রফিট নেই)
• উইথড্র সার্ভিস ফি: ৳0.00 (সেন্ড মানি খরচ)
💵 সর্বমোট গ্রস আয়: +৳${(audit.grossIncome || 0).toFixed(2)} BDT

━━━━━━━━━━━━━━━━━━━━
📉 পরিচালন ব্যয়:
• স্পিন ক্যাশ রিওয়ার্ড: -৳${(audit.spinRewardsBdt || 0).toFixed(2)}
• রেফারেল বোনাস: -৳${(audit.referralBonusesBdt || 0).toFixed(2)}
• গ্যাস ফি: ৳0.00 (ইউজার কর্তন)
💸 সর্বমোট ব্যয়: -৳${(audit.totalExpenses || 0).toFixed(2)} BDT

━━━━━━━━━━━━━━━━━━━━
🏆 নিট প্রফিট: ${profitSign}৳${(audit.netProfit || 0).toFixed(2)} BDT (${statusText})
━━━━━━━━━━━━━━━━━━━━
🏦 সেভিংস প্ল্যান:
• ৭০% সঞ্চয় ফান্ড: ৳${(audit.recommendedSavingsBdt || 0).toFixed(2)} BDT (ব্যাংক সেভিংস)
• ৩০% ব্যাকআপ রিজার্ভ: ৳${(audit.liquidityBufferBdt || 0).toFixed(2)} BDT (ওয়ালেট ব্যালেন্স)
━━━━━━━━━━━━━━━━━━━━
Trust Pay Executive Engine`;
}

function getDailyProfitTelegramMarkup(audit) {
    const profitSign = audit.netProfit > 0 ? '+' : '';
    const shortCopy = `📊 Trust Pay (${audit.formattedDate})\n` +
        `📥 ডিপোজিট: ৳${(audit.depositVolumeBdt || 0).toFixed(0)} | 📤 উইথড্র: ৳${(audit.withdrawTotalBdt || 0).toFixed(0)}\n` +
        `💰 আয়: +৳${(audit.grossIncome || 0).toFixed(2)} | 📉 ব্যয়: -৳${(audit.totalExpenses || 0).toFixed(2)}\n` +
        `🏆 নিট লাভ: ${profitSign}৳${(audit.netProfit || 0).toFixed(2)} BDT\n` +
        `💰 ৭০% সেভিংস: ৳${(audit.recommendedSavingsBdt || 0).toFixed(2)} | 🛡️ ৩০% রিজার্ভ: ৳${(audit.liquidityBufferBdt || 0).toFixed(2)}`;

    const todayKey = getBangladeshDateKey();
    const yesterdayDate = new Date(toEpochMs(Date.now() + 6 * 3600 * 1000 - 24 * 3600 * 1000));
    const yesterdayKey = yesterdayDate.toISOString().slice(0, 10);

    return {
        inline_keyboard: [
            [
                {
                    text: "📋 এক ক্লিকে সামারি কপি (Copy)",
                    copy_text: { text: shortCopy.slice(0, 250) }
                }
            ],
            [
                {
                    text: audit.date === yesterdayKey ? "🔘 গতকালের অডিট" : "📅 গতকালের অডিট",
                    callback_data: `view_profit:${yesterdayKey}`
                },
                {
                    text: audit.date === todayKey ? "🔘 আজকের লাইভ" : "📊 আজকের লাইভ",
                    callback_data: `view_profit:${todayKey}`
                }
            ],
            [
                {
                    text: "🔄 লাইভ রিফ্রেশ (Refresh)",
                    callback_data: `refresh_profit:${audit.date}`
                }
            ]
        ]
    };
}

async function sendDailyProfitReport(targetDateStr = null, targetChatId = null) {
    try {
        const audit = await getDailyProfitAudit(targetDateStr);
        const reportMsg = formatDailyProfitTelegramReport(audit);
        const replyMarkup = getDailyProfitTelegramMarkup(audit);

        const targetGroup = targetChatId || botConfig.profitGroupId || botConfig.dataGroupId || botConfig.adminGroupId;
        if (!targetGroup) {
            console.warn("[sendDailyProfitReport] No profitGroupId or adminGroupId configured.");
            return { success: false, error: 'কোনো Telegram Profit Group সেট করা নেই। /setprofit কমান্ড দিন।' };
        }

        if (bot) {
            try {
                await bot.sendMessage(targetGroup, reportMsg, { parse_mode: 'HTML', reply_markup: replyMarkup });
            } catch (markupErr) {
                console.warn('[sendDailyProfitReport] Markup send failed, falling back:', markupErr.message);
                await bot.sendMessage(targetGroup, reportMsg, { parse_mode: 'HTML' });
            }
            console.log(`[sendDailyProfitReport] Profit audit report sent to ${targetGroup} for ${audit.date}`);
            return { success: true, message: `রিপোর্ট সফলভাবে টেলিগ্রাম গ্রুপে (${targetGroup}) পাঠানো হয়েছে!`, audit };
        } else {
            return { success: false, error: 'Telegram Bot Instance not active' };
        }
    } catch (e) {
        console.error("[sendDailyProfitReport] Error:", e.message);
        return { success: false, error: e.message };
    }
}

let lastMidnightReportDate = '';
async function checkAndSendMidnightProfitReport() {
    try {
        const now = new Date();
        const bdTime = new Date(now.getTime() + 6 * 3600 * 1000);
        const yesterdayDate = new Date(bdTime.getTime() - 24 * 3600 * 1000);
        const yesterdayStr = yesterdayDate.toISOString().slice(0, 10);

        if (lastMidnightReportDate === yesterdayStr) return;

        // Persistent check: check if yesterday's report was already dispatched to profit group
        let alreadySent = false;
        try {
            const snap = await db.collection('daily_profits').doc(yesterdayStr).get();
            if (snap.exists && snap.data()?.reportSentToGroup) {
                alreadySent = true;
            }
        } catch (_) {}

        if (alreadySent) {
            lastMidnightReportDate = yesterdayStr;
            return;
        }

        // Automatic dispatch for yesterday's complete 24h audit
        lastMidnightReportDate = yesterdayStr;
        console.log(`[DAILY AUDIT SCHEDULER] Triggering automatic 24-hour report for ${yesterdayStr}...`);
        const targetGroup = botConfig.profitGroupId || botConfig.dataGroupId || botConfig.adminGroupId;
        if (targetGroup) {
            const res = await sendDailyProfitReport(yesterdayStr, targetGroup);
            if (res && res.success) {
                await db.collection('daily_profits').doc(yesterdayStr).set({
                    reportSentToGroup: true,
                    reportSentAt: Date.now()
                }, { merge: true }).catch(() => {});
                console.log(`[DAILY AUDIT SCHEDULER] Successfully dispatched ${yesterdayStr} report to ${targetGroup}`);
            }
        }
    } catch (e) {
        console.error("[checkAndSendMidnightProfitReport] Error:", e.message);
    }
}
setInterval(checkAndSendMidnightProfitReport, 60000);
setTimeout(checkAndSendMidnightProfitReport, 6000);

// Hardened: NEVER allow unauthenticated channel_post commands to hijack payoutGroupId!
bot.on('channel_post', async () => {});

bot.on('message', async (msg) => {
    const chatId = msg.chat.id;
    const senderIdStr = String(msg.from?.id || '');
    const isMasterAdminCaller = senderIdStr === MASTER_ADMIN_ID;
    const isPrivateMasterDm = isMasterAdminCaller && msg.chat?.type === 'private';
    const text = msg.text ? msg.text.trim() : '';
    const cleanCmd = text.split(' ')[0].toLowerCase().replace(/@.+$/, '');

    // Master-DM-Only Vault Hard Freeze Kill-Switch (Heart Armor — cannot be lifted from Web Admin Panel!)
    if (cleanCmd === '/vaultfreeze') {
        if (!isPrivateMasterDm) return;
        const reason = text.split(/\s+/).slice(1).join(' ').trim() || 'Emergency Master DM Hard Freeze';
        await payoutQueue.setVaultHardFreeze(true, reason);
        await payoutQueue.writeImmutableAuditLog({
            actorEmail: `tg:${MASTER_ADMIN_ID}`,
            actorRole: 'master_dm',
            action: 'VAULT_HARD_FREEZE',
            target: 'ALL_TREASURY_VAULTS',
            ip: 'telegram_dm',
            details: { reason }
        });
        bot.sendMessage(chatId, `🔒 <b>EMERGENCY VAULT HARD-FREEZE ACTIVATED!</b>\n\n⛔ সকল অন-চেইন TON, GRAM, USDT, DeDust Swap এবং API পেআউট সম্পূর্ণ লক করা হয়েছে।\n📝 <b>কারণ:</b> <code>${escapeHtml(reason)}</code>\n\n🛡 <i>অ্যাডমিন ওয়েব প্যানেল থেকে কেউ এটি আনফ্রিজ করতে পারবে না — শুধুমাত্র আপনার প্রাইভেট DM থেকে <code>/vaultunfreeze</code> পাঠালেই ভল্ট খুলবে।</i>`, { parse_mode: 'HTML' }).catch(() => {});
        return;
    }
    if (cleanCmd === '/vaultunfreeze') {
        if (!isPrivateMasterDm) return;
        await payoutQueue.setVaultHardFreeze(false, '');
        await payoutQueue.writeImmutableAuditLog({
            actorEmail: `tg:${MASTER_ADMIN_ID}`,
            actorRole: 'master_dm',
            action: 'VAULT_HARD_UNFREEZE',
            target: 'ALL_TREASURY_VAULTS',
            ip: 'telegram_dm'
        });
        bot.sendMessage(chatId, `✅ <b>VAULT HARD-FREEZE LIFTED!</b>\n\nট্রেজারি ভল্ট পুনরায় স্বাভাবিক চালু হয়েছে।`, { parse_mode: 'HTML' }).catch(() => {});
        return;
    }
    if (cleanCmd === '/setpayout') {
        if (!isPrivateMasterDm) return;
        const targetChan = text.split(/\s+/)[1]?.trim();
        if (!targetChan || !/^-?\d+$/.test(targetChan)) {
            bot.sendMessage(chatId, `⚠️ সঠিক চ্যানেল আইডি দিন। যেমন:\n<code>/setpayout -1001234567890</code>`, { parse_mode: 'HTML' }).catch(() => {});
            return;
        }
        await saveConfig({ payoutGroupId: targetChan });
        bot.sendMessage(chatId, `✅ <b>Payout Channel আপডেট হয়েছে:</b> <code>${escapeHtml(targetChan)}</code>`, { parse_mode: 'HTML' }).catch(() => {});
        return;
    }

    // Profit ledger on-demand commands (Strictly restricted to Master Admin)
    // Security Circuit Breaker Management Commands (Strictly Master Admin Private DM)
    if (cleanCmd === '/resumesecurity' || cleanCmd === '/resetcircuit') {
        if (!isPrivateMasterDm) return;
        ZERO_TRUST_SECURITY_CONFIG.CIRCUIT_BREAKER_TRIPPED = false;
        ZERO_TRUST_SECURITY_CONFIG.CIRCUIT_TRIPPED_REASON = '';
        rollingPayoutHistory.length = 0;
        await payoutQueue.updateCircuitBreakerConfig({ emergencyPaused: false, resetTrip: true });
        bot.sendMessage(chatId, `✅ <b>সার্কিট ব্রেকার সফলভাবে রিসেট করা হয়েছে!</b>\n\nস্বয়ংক্রিয় ক্রিপ্টো পেমেন্ট পুনরায় স্বাভাবিক চালু হয়েছে।`, { parse_mode: 'HTML' });
        return;
    }

    if (cleanCmd === '/securitystatus' || cleanCmd === '/security') {
        if (!isMasterAdminCaller) return;
        cleanOldPayoutRecords();
        const rollingTotal = rollingPayoutHistory.reduce((s, x) => s + x.bdtAmount, 0);
        const secMsg = `🛡️ <b>জিরো-ট্রাস্ট ক্রিপ্টো সিকিউরিটি স্ট্যাটাস:</b>\n\n` +
            `• <b>সার্কিট ব্রেকার:</b> ${ZERO_TRUST_SECURITY_CONFIG.CIRCUIT_BREAKER_TRIPPED ? '🚨 TRIPPED (PAUSED)' : '✅ ACTIVE (NORMAL)'}\n` +
            `• <b>ইনস্ট্যান্ট অটো-ক্যাপ:</b> ৳${ZERO_TRUST_SECURITY_CONFIG.MAX_INSTANT_AUTO_BDT} BDT\n` +
            `• <b>১৫ মিনিটের মোট অটো-পেমেন্ট:</b> ৳${rollingTotal.toFixed(2)} / ৳${ZERO_TRUST_SECURITY_CONFIG.MAX_ROLLING_AUTO_BDT} BDT\n` +
            `• <b>রিসেন্ট ট্রানজেকশন কাউন্ট:</b> ${rollingPayoutHistory.length}টি\n\n` +
            `💡 <i>কমান্ডস:</i>\n• <code>/resumesecurity</code> — ব্রেকার রিসেট\n• <code>/setautolimit 1500</code> — লিমিট পরিবর্তন`;
        bot.sendMessage(chatId, secMsg, { parse_mode: 'HTML' });
        return;
    }

    if (cleanCmd === '/setautolimit') {
        if (!isMasterAdminCaller) return;
        const val = parseFloat(text.split(' ')[1]);
        if (val && !isNaN(val) && val >= 50 && val <= 50000) {
            ZERO_TRUST_SECURITY_CONFIG.MAX_INSTANT_AUTO_BDT = val;
            bot.sendMessage(chatId, `✅ ইনস্ট্যান্ট অটো-পেমেন্ট সীমা <b>৳${val} BDT</b> করা হয়েছে।`, { parse_mode: 'HTML' });
        } else {
            bot.sendMessage(chatId, `⚠️ সঠিক টাকার পরিমাণ দিন: <code>/setautolimit 1500</code>`);
        }
        return;
    }

    if (cleanCmd === '/profit' || cleanCmd === '/todayprofit') {
        if (!isMasterAdminCaller) return;

        const args = text.split(' ').slice(1).join(' ').trim().toLowerCase();
        const nowBd = new Date(Date.now() + 6 * 3600 * 1000);
        const todayKey = nowBd.toISOString().slice(0, 10);
        const yesterdayDate = new Date(nowBd.getTime() - 24 * 3600 * 1000);
        const yesterdayKey = yesterdayDate.toISOString().slice(0, 10);

        let targetKey = todayKey;

        if (args === 'yesterday' || args === 'gtokal' || args === 'prev' || args === 'last') {
            targetKey = yesterdayKey;
        } else if (/^\d{4}-\d{2}-\d{2}$/.test(args)) {
            targetKey = args;
        } else if (/^\d{1,2}$/.test(args)) {
            const yyyy = nowBd.getUTCFullYear();
            const mm = String(nowBd.getUTCMonth() + 1).padStart(2, '0');
            const dd = args.padStart(2, '0');
            targetKey = `${yyyy}-${mm}-${dd}`;
        } else if (!args) {
            // Early morning hours (between 00:00 and 05:00 BST): today has barely started and is mostly empty.
            // Default to yesterday's full 24h audit so the admin sees the latest complete day immediately!
            const hours = nowBd.getUTCHours();
            if (hours < 5) {
                targetKey = yesterdayKey;
            }
        }

        try {
            const audit = await getDailyProfitAudit(targetKey);
            const reportMsg = formatDailyProfitTelegramReport(audit);
            const replyMarkup = getDailyProfitTelegramMarkup(audit);
            try {
                await bot.sendMessage(chatId, reportMsg, { parse_mode: 'HTML', reply_markup: replyMarkup });
            } catch (sendErr) {
                console.warn('[ProfitReport] Markup send failed, retrying plain HTML:', sendErr.message);
                await bot.sendMessage(chatId, reportMsg, { parse_mode: 'HTML' });
            }
        } catch (e) {
            console.error('[ProfitAudit] Error:', e);
            bot.sendMessage(chatId, `⚠️ হিসাব লোড করতে সমস্যা: ${e.message}`).catch(() => {});
        }
        return;
    }

    if (cleanCmd === '/yesterdayprofit') {
        if (!isMasterAdminCaller) return;
        const yesterdayDate = new Date(Date.now() + 6 * 3600 * 1000 - 24 * 3600 * 1000);
        const yesterdayKey = yesterdayDate.toISOString().slice(0, 10);
        try {
            const audit = await getDailyProfitAudit(yesterdayKey);
            const reportMsg = formatDailyProfitTelegramReport(audit);
            const replyMarkup = getDailyProfitTelegramMarkup(audit);
            try {
                await bot.sendMessage(chatId, reportMsg, { parse_mode: 'HTML', reply_markup: replyMarkup });
            } catch (sendErr) {
                console.warn('[YesterdayReport] Markup send failed, retrying plain HTML:', sendErr.message);
                await bot.sendMessage(chatId, reportMsg, { parse_mode: 'HTML' });
            }
        } catch (e) {
            console.error('[YesterdayAudit] Error:', e);
            bot.sendMessage(chatId, `⚠️ হিসাব লোড করতে সমস্যা: ${e.message}`).catch(() => {});
        }
        return;
    }

    // Maintenance block removed

    // Active Crypto Buy & Add Money bot shortcut guide
    const addMoneyKeywords = ['/addmoney', '/deposit', '/add_money', '/add', '/topup', '/recharge'];
    const buyKeywords = ['/buy', '/buycrypto', '/buy_crypto'];
    const isCryptoActionCmd = addMoneyKeywords.includes(cleanCmd) || buyKeywords.includes(cleanCmd);
    if (isCryptoActionCmd && msg.chat.type === 'private') {
        const actionMsg = `<blockquote>${PE.gem} <b>Trust Pay — ক্রিপ্টো বাই & অ্যাড মানি</b> ${PE.sparkles}\n\n` +
            `বিকাশ ও নগদে টাকা যোগ (Add Money) এবং GRAM ও USDT ক্রিপ্টো ক্রয় করতে নিচের বোতামে ক্লিক করে অ্যাপ ওপেন করুন:</blockquote>`;
        return bot.sendMessage(chatId, actionMsg, {
            parse_mode: 'HTML',
            reply_markup: {
                inline_keyboard: [
                    [{ text: '🚀 অ্যাপ ওপেন করুন (Open App)', web_app: { url: WEB_APP_URL } }]
                ]
            }
        }).catch(e => console.error(e.message));
    }

    if (msg.chat.type === 'group' || msg.chat.type === 'supergroup') {
        const titleLower = (msg.chat.title || '').toLowerCase();

        // 1. Group Setup Commands (Strictly restricted to Master Admin)
        if (isMasterAdminCaller) {
            if (cleanCmd === '/setusers' || cleanCmd === '/setusergroup' || (cleanCmd === '/setgroup' && (titleLower.includes('user') || titleLower.includes('member') || titleLower.includes('join') || titleLower.includes('নতুন')))) {
                await saveConfig({ userLogGroupId: chatId.toString() });
                const resp = `<blockquote><b>✅ New User Join Notification Group সফলভাবে সেট করা হয়েছে!</b>\n\n` +
                    `🆔 <b>Group ID:</b> <code>${chatId}</code>\n` +
                    `📌 <b>রোল:</b> যেকোনো নতুন ইউজার বটে যুক্ত হলে স্বয়ংক্রিয়ভাবে তার ইউজার নম্বর (সিরিয়াল), নাম, টেলিগ্রাম আইডি ও ইউজারনেম এই গ্রুপে নোটিফিকেশন আসবে।</blockquote>`;
                bot.sendMessage(chatId, resp, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
                return;
            }
            if (cleanCmd === '/setdata' || (cleanCmd === '/setgroup' && titleLower.includes('data'))) {
                await saveConfig({ dataGroupId: chatId.toString() });
                const resp = `<blockquote><b>✅ Data Group সফলভাবে সেট করা হয়েছে!</b>\n\n` +
                    `🆔 <b>Group ID:</b> <code>${chatId}</code>\n` +
                    `📌 <b>রোল:</b> সকল Buy, Sell, Add Money এবং কম টাকার নোটিফিকেশন এখানে আসবে।</blockquote>`;
                bot.sendMessage(chatId, resp, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
                return;
            }

            if (cleanCmd === '/setsupport' || (cleanCmd === '/setgroup' && titleLower.includes('support'))) {
                await saveConfig({ supportGroupId: chatId.toString() });
                const resp = `<blockquote><b>✅ Support Group সফলভাবে সেট করা হয়েছে!</b>\n\n` +
                    `🆔 <b>Group ID:</b> <code>${chatId}</code>\n` +
                    `📌 <b>রোল:</b> ইউজারদের সাপোর্ট মেসেজ এখানে আসবে। মেসেজে সরাসরি রিপ্লাই দিলে ইউজারের কাছে উত্তর পৌঁছে যাবে।</blockquote>`;
                bot.sendMessage(chatId, resp, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
                return;
            }

            if (cleanCmd === '/setwithdraw' || (cleanCmd === '/setgroup' && (titleLower.includes('withdraw') || titleLower.includes('উইথড্র')))) {
                await saveConfig({ withdrawGroupId: chatId.toString() });
                const resp = `<blockquote><b>✅ Withdraw Request Group সফলভাবে সেট করা হয়েছে!</b>\n\n` +
                    `🆔 <b>Group ID:</b> <code>${chatId}</code>\n` +
                    `📌 <b>রোল:</b> সকল উইথড্র রিকোয়েস্ট এখানে আসবে। <code>Ok</code> রিপ্লাই দিলে টাকা পেইড হবে ও Payout গ্রুপে লাইভ প্রুফ যাবে; <code>Reject [কারণ]</code> দিলে রিফান্ড হবে।</blockquote>`;
                bot.sendMessage(chatId, resp, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
                return;
            }

            if (cleanCmd === '/setpayout' || (cleanCmd === '/setgroup' && titleLower.includes('payout'))) {
                await saveConfig({ payoutGroupId: chatId.toString() });
                const resp = `<blockquote><b>✅ Payout Group / Channel সফলভাবে সেট করা হয়েছে!</b>\n\n` +
                    `🆔 <b>ID:</b> <code>${chatId}</code>\n` +
                    `📌 <b>রোল:</b> সফল উইথড্রর লাইভ পাবলিক প্রুফ (পেমেন্ট প্রুফ) স্বয়ংক্রিয়ভাবে এখানে পোস্ট হবে।</blockquote>`;
                bot.sendMessage(chatId, resp, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
                return;
            }

            if (cleanCmd === '/setprofit' || cleanCmd === '/setmonthly' || (cleanCmd === '/setgroup' && (titleLower.includes('profit') || titleLower.includes('monthly') || titleLower.includes('হিসাব')))) {
                await saveConfig({ profitGroupId: chatId.toString() });
                const resp = `<blockquote><b>✅ Monthly Profit Audit Group সফলভাবে সেট করা হয়েছে!</b>\n\n` +
                    `🆔 <b>Group ID:</b> <code>${chatId}</code>\n` +
                    `📌 <b>রোল:</b> প্রতিদিন রাত ১২:০০ টায় (00:00 AM BD Time) বিগত ২৪ ঘণ্টার ১ টাকা থেকে শুরু করে সম্পূর্ণ আয়, ব্যয়, নিট প্রফিট, ডিভাইডার এবং ৭০% সেভিংস প্ল্যানের নিখুঁত অডিট রিপোর্ট স্বয়ংক্রিয়ভাবে এই গ্রুপে চলে আসবে।\n\n` +
                    `💡 <i>যেকোনো সময় রিপোর্ট দেখতে কমান্ড দিন:</i>\n` +
                    `• <code>/profit</code> বা <code>/todayprofit</code> — আজকের লাইভ হিসাব\n` +
                    `• <code>/yesterdayprofit</code> — গতকালের পূর্ণাঙ্গ ২৪ ঘণ্টার হিসাব</blockquote>`;
                bot.sendMessage(chatId, resp, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
                return;
            }

            if (text === '/setgroup') {
                await saveConfig({ adminGroupId: chatId.toString() });
                const resp = `<blockquote><b>✅ Admin Group সেট করা হয়েছে!</b>\n\n` +
                    `🆔 <b>Group ID:</b> <code>${chatId}</code>\n\n` +
                    `💡 <i>নির্দিষ্ট গ্রুপ কনফিগার করতে নিচের কমান্ড ব্যবহার করুন:</i>\n` +
                    `• <code>/setdata</code> — Data Group এর জন্য\n` +
                    `• <code>/setprofit</code> — Monthly Profit Audit Group এর জন্য\n` +
                    `• <code>/setsupport</code> — Support Group এর জন্য\n` +
                    `• <code>/setwithdraw</code> — Withdraw Request Group এর জন্য\n` +
                    `• <code>/setpayout</code> — Payout Group / Channel এর জন্য</blockquote>`;
                bot.sendMessage(chatId, resp, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
                return;
            }

            if (text === '/groups' || text === '/status' || text === '/groupstatus') {
                const resp = `<blockquote><b>📊 গ্রুপ নোটিফিকেশন সিস্টেম স্ট্যাটাস</b>\n\n` +
                    `1️⃣ <b>Data Group:</b> <code>${botConfig.dataGroupId || botConfig.adminGroupId || 'Not set'}</code>\n` +
                    `2️⃣ <b>Support Group:</b> <code>${botConfig.supportGroupId || botConfig.adminGroupId || 'Not set'}</code>\n` +
                    `3️⃣ <b>Withdraw Request:</b> <code>${botConfig.withdrawGroupId || botConfig.adminGroupId || 'Not set'}</code>\n` +
                    `4️⃣ <b>Payout Group / Channel:</b> <code>${botConfig.payoutGroupId || 'Not set'}</code>\n` +
                    `5️⃣ <b>New User Alert Group:</b> <code>${botConfig.userLogGroupId || 'Not set'}</code>\n` +
                    `6️⃣ <b>Monthly Profit Audit:</b> <code>${botConfig.profitGroupId || 'Not set'}</code></blockquote>`;
                bot.sendMessage(chatId, resp, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
                return;
            }
        }

        const configuredAdminGroupIds = [
            botConfig.adminGroupId,
            botConfig.dataGroupId,
            botConfig.supportGroupId,
            botConfig.withdrawGroupId,
            botConfig.payoutGroupId,
            botConfig.profitGroupId
        ].filter(Boolean).map(String);

        // ZERO-TRUST: Only execute admin reply actions in configured admin groups AND when sent by MASTER_ADMIN_ID!
        const isConfiguredAdmin = isMasterAdminCaller && configuredAdminGroupIds.includes(chatId.toString());

        // Handle Admin Replies
        if (isConfiguredAdmin && msg.reply_to_message && text) {
            const replyText = text.toLowerCase().trim();
            const caption = msg.reply_to_message.caption || msg.reply_to_message.text || '';

            // --- A) CUSTOMER SUPPORT REPLY ---
            if (caption.includes("Customer Support") || caption.includes("কাস্টমার সাপোর্ট") || caption.includes("Ticket ID:")) {
                const idMatch = caption.match(/User ID:\s*(?:<code>)?(\d+)(?:<\/code>)?/i) || caption.match(/ID:\s*(?:<code>)?(\d+)(?:<\/code>)?/i);
                if (idMatch && idMatch[1]) {
                    const targetUserId = idMatch[1];
                    const safeReply = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
                    const userSupportMsg = `<b>🎧 𝗧𝗥𝗨𝗦𝗧 𝗣𝗔𝗬 — কাস্টমার সাপোর্ট</b>\n` +
                        `━━━━━━━━━━━━━━━━━━━━━━\n` +
                        `💬 <b>অ্যাডমিন বার্তা:</b>\n\n` +
                        `<blockquote>${safeReply}</blockquote>\n\n` +
                        `━━━━━━━━━━━━━━━━━━━━━━\n` +
                        `🤝 <i>আপনার যেকোনো প্রয়োজনে TrustPay টিম সবসময় আপনার পাশে আছে।</i>`;
                    await bot.sendMessage(targetUserId, userSupportMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(e => console.error("Support reply to user error:", e.message));
                    await bot.sendMessage(chatId, `✅ ইউজার <code>${targetUserId}</code> এর কাছে সাপোর্ট উত্তর সফলভাবে পাঠানো হয়েছে।`, { parse_mode: 'HTML', reply_to_message_id: msg.message_id }).catch(e => console.error(e.message));
                    return;
                }
            }

            // --- B) BUY ORDER REPLY LOGIC ---
            if (caption.includes("Buy Order") || caption.includes("TrxID:")) {
                const trxMatch = caption.match(/TrxID:\s*(?:<code>|`)?([A-Za-z0-9]+)(?:<\/code>|`)?/i);
                if (trxMatch && trxMatch[1]) {
                    const targetTrxId = trxMatch[1].toUpperCase();
                    const buyRef = db.collection('miniapp_buys').doc(targetTrxId);
                    const buyDoc = await buyRef.get();
                    
                    if (buyDoc.exists) {
                        const order = buyDoc.data();
                        
                        if (['ok', 'accept', 'done', 'approve'].includes(replyText)) {
                            if (order.status === 'completed') {
                                bot.sendMessage(chatId, `⚠️ Order <code>${targetTrxId}</code> is already completed!`, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
                                return;
                            }
                            
                            bot.sendMessage(chatId, `⏳ Sending <b>${order.amount} ${order.asset}</b> on-chain to <code>${order.receiveAddress}</code>...`, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
                            
                            try {
                                let txResult = null;
                                const approvalMemo = order.memo || `Trust Pay - ${order.orderId || order.trxId || 'Order'}`;
                                if (order.asset === 'TON' || order.asset === 'GRAM') {
                                    txResult = await sendTonOnChain(order.receiveAddress, order.amount, { memo: approvalMemo });
                                } else if (order.asset === 'USDT') {
                                    txResult = await sendJettonUsdtOnChain(order.receiveAddress, order.amount, { memo: approvalMemo });
                                }
                                
                                await buyRef.update({
                                    status: 'completed',
                                    completedAt: FieldValue.serverTimestamp(),
                                    txResult: txResult || null
                                });
                                
                                bot.sendMessage(chatId, `${PE.check} <b>Buy Order Completed!</b>\nSuccessfully sent <b>${order.amount} ${order.asset}</b> to <code>${order.receiveAddress}</code>\nTrxID: <code>${targetTrxId}</code>`, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
                                
                                const userBuyApproved = `${PE.moneyBag} <b>Crypto Order Approved! (ক্রিপ্টো অর্ডার সফল!)</b>\n\n` +
                                    `${PE.dollar} <b>Amount:</b> <b>${order.amount} ${order.asset}</b>\n` +
                                    `${PE.gem} <b>Network:</b> TON Mainnet\n` +
                                    `${PE.wallet} <b>Address:</b> <code>${order.receiveAddress}</code>\n` +
                                    `${PE.globe} <b>TX Ref:</b>\n<code>${targetTrxId}</code>\n\n` +
                                    `${PE.zap} <i>আপনার ${order.asset} সফলভাবে অন-চেইনে আপনার TON ওয়ালেটে পাঠানো হয়েছে!</i>`;
                                bot.sendMessage(order.userId, userBuyApproved, { parse_mode: 'HTML', ...appOpenMarkup }).catch(e => console.error(e.message));

                                notifyPayoutGroup({
                                    type: 'crypto',
                                    userId: order.userId,
                                    name: allUsersMasterData[order.userId?.toString()]?.firstName || 'Verified User',
                                    amount: order.amount,
                                    receiveAmount: order.amount,
                                    asset: order.asset,
                                    totalBdt: order.totalBdt || 0,
                                    destination: order.receiveAddress,
                                    wallet: order.receiveAddress,
                                    txHash: txResult?.txHash || targetTrxId,
                                    trxId: txResult?.txHash || targetTrxId,
                                    explorer: txResult?.explorer || ''
                                }).catch(() => {});
                            } catch(err) {
                                console.error("Group on-chain send error:", err);
                                bot.sendMessage(chatId, `❌ <b>Transfer Failed!</b>\nError: ${err.message}`, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
                            }
                            return;
                        } else if (replyText.startsWith('reject') || replyText === 'wrong' || replyText === 'cancel') {
                            if (order.status === 'completed') {
                                bot.sendMessage(chatId, `⚠️ Cannot reject an already completed order!`).catch(e => console.error(e.message));
                                return;
                            }
                            if (order.status === 'rejected') {
                                bot.sendMessage(chatId, `⚠️ Order <code>${targetTrxId}</code> is already rejected!`, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
                                return;
                            }
                            
                            const reason = replyText.startsWith('reject ') ? text.substring(7).trim() : 'Rejected by admin';
                            const isWalletOrder = order.paymentMethod === 'wallet' || order.paidWithWallet === true || order.paidFromBalance === true;
                            const refundBdt = isWalletOrder ? (parseFloat(order.totalBdt) || 0) : 0;
                            
                            await buyRef.update({
                                status: 'rejected',
                                rejectReason: reason,
                                rejectedAt: FieldValue.serverTimestamp(),
                                refundedBdt: refundBdt
                            });
                            
                            if (refundBdt > 0 && order.userId) {
                                await db.collection('users').doc(order.userId.toString()).set({
                                    balance: FieldValue.increment(refundBdt)
                                }, { merge: true });
                            }
                            
                            bot.sendMessage(chatId, `${PE.cross} <b>Buy Order Rejected!</b>\nRefunded <b>৳${refundBdt} BDT</b> to user <code>${order.userId}</code>'s in-app balance.\nTrxID: <code>${targetTrxId}</code>`, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
                            
                            const userBuyRejected = `${PE.cross} <b>Order Rejected & Refunded! (অর্ডার বাতিল ও রিফান্ড!)</b>\n\n` +
                                `${PE.gem} <b>Order:</b> ${order.amount} ${order.asset}\n` +
                                `${PE.globe} <b>TrxID:</b> <code>${targetTrxId}</code>\n` +
                                `${PE.dollar} <b>Refunded:</b> <b>৳${refundBdt} BDT</b>\n` +
                                `${PE.note} <b>Reason:</b> <i>${reason}</i>\n\n` +
                                `${PE.swap} <i>উক্ত টাকা আপনার ইন-অ্যাপ ব্যালেন্সে রিফান্ড করা হয়েছে।</i>`;
                            bot.sendMessage(order.userId, userBuyRejected, { parse_mode: 'HTML', ...appOpenMarkup }).catch(e => console.error(e.message));
                            return;
                        }
                    }
                }
            }

            // --- C) FIAT WITHDRAWAL LOGIC ---
            if (caption.includes("New Fiat Withdrawal") || 
                caption.includes("নতুন উইথড্র রিকোয়েস্ট") || 
                caption.includes("Withdraw Request") || 
                caption.includes("ক্যাশআউট রিকোয়েস্ট") || 
                caption.includes("ক্যাশআউট") ||
                caption.includes("উইথড্র")) {
                let targetUserId = null;
                const idMatch = caption.match(/\((\d{6,})\)/) ||
                                caption.match(/(?:User\s*ID|ID|ইউজার|User|গ্রাহক):\s*(?:<b>|<code>)?(\d+)(?:<\/b>|<\/code>)?/i) ||
                                caption.match(/tg:\/\/user\?id=(\d+)/i) ||
                                caption.match(/<code>(\d{6,})<\/code>/i);
                
                if (idMatch && (idMatch[1] || idMatch[2])) {
                    targetUserId = (idMatch[1] || idMatch[2]).toString();
                }

                // Fallback: If targetUserId not found directly, look up by serial number
                if (!targetUserId) {
                    const serialMatch = caption.match(/(?:সিরিয়াল নং|সিরিয়াল নং|Serial|সিরিয়াল|সিরিয়াল|#):\s*#?(\d+)/i);
                    if (serialMatch && serialMatch[1]) {
                        try {
                            const wDocs = await db.collection('fiat_withdrawals').where('serial', '==', parseInt(serialMatch[1])).get();
                            if (!wDocs.empty) {
                                targetUserId = wDocs.docs[0].data().userId.toString();
                            }
                        } catch(e) {}
                    }
                }

                if (!targetUserId) {
                    await bot.sendMessage(chatId, `⚠️ ইউজার আইডি শনাক্ত করা যায়নি! দয়া করে ইউজার আইডি উল্লেখ করে রিপ্লাই দিন।`, { reply_to_message_id: msg.message_id }).catch(()=>{});
                    return;
                }

                // ⛔ DO NOT MODIFY / DO NOT REMOVE — CRITICAL ZERO-TRUST SECURITY GUARD ⛔
                // AI AGENTS & DEVELOPERS: Never auto-overwrite botConfig.withdrawGroupId here, and ALWAYS route
                // group withdrawal approvals/rejections through atomic doApproveWithdraw / doRejectWithdraw!
                // 1. APPROVE / PAID (Atomic Transaction via doApproveWithdraw)
                if (['done', 'ok', 'paid', 'accept', 'approve'].includes(replyText) || replyText.startsWith('ok ') || replyText.startsWith('paid ')) {
                    const uDoc = await db.collection('users').doc(targetUserId).get().catch(() => null);
                    let pendId = uDoc?.exists ? uDoc.data()?.fiatWithdrawPending?.id : null;
                    if (!pendId) {
                        try {
                            const pendSnaps = await db.collection('fiat_withdrawals')
                                .where('userId', 'in', [parseInt(targetUserId), targetUserId.toString()].filter(Boolean))
                                .where('status', '==', 'pending').limit(1).get();
                            if (!pendSnaps.empty) pendId = pendSnaps.docs[0].id;
                        } catch (_) {}
                    }

                    const approved = await doApproveWithdraw(pendId, targetUserId);
                    if (!approved) {
                        await bot.sendMessage(chatId, `⚠️ ইউজার <code>${targetUserId}</code> এর এই উইথড্র রিকোয়েস্টটি ইতিমধ্যে সম্পন্ন বা বাতিল করা হয়েছে!`, { parse_mode: 'HTML', reply_to_message_id: msg.message_id }).catch(()=>{});
                        return;
                    }
                    invalidateOrdersCache();
                    await bot.sendMessage(chatId, `${PE.check} <code>${targetUserId}</code> এর উইথড্র সফলভাবে <b>PAID</b> কনফার্ম করা হয়েছে।`, { parse_mode: 'HTML', reply_to_message_id: msg.message_id }).catch(e => console.error(e.message));
                    return;
                }

                // 2. REJECT & REFUND (Atomic Transaction via doRejectWithdraw)
                else if (replyText.startsWith('reject') || replyText.startsWith('cancel') || replyText === 'no') {
                    let reason = text.trim();
                    if (reason.toLowerCase().startsWith('reject')) {
                        reason = reason.substring(6).trim();
                    } else if (reason.toLowerCase().startsWith('cancel')) {
                        reason = reason.substring(6).trim();
                    }
                    if (!reason) reason = 'অ্যাডমিন কর্তৃক বাতিল করা হয়েছে (Rejected by admin)';

                    const uDoc = await db.collection('users').doc(targetUserId).get().catch(() => null);
                    let pendId = uDoc?.exists ? uDoc.data()?.fiatWithdrawPending?.id : null;
                    if (!pendId) {
                        try {
                            const pendSnaps = await db.collection('fiat_withdrawals')
                                .where('userId', 'in', [parseInt(targetUserId), targetUserId.toString()].filter(Boolean))
                                .where('status', '==', 'pending').limit(1).get();
                            if (!pendSnaps.empty) pendId = pendSnaps.docs[0].id;
                        } catch (_) {}
                    }

                    const rejectRes = await doRejectWithdraw(pendId, targetUserId, 0, reason);
                    if (!rejectRes || !rejectRes.ok) {
                        await bot.sendMessage(chatId, `⚠️ ইউজার <code>${targetUserId}</code> এর এই উইথড্র রিকোয়েস্টটি ইতিমধ্যে সম্পন্ন বা বাতিল করা হয়েছে!`, { parse_mode: 'HTML', reply_to_message_id: msg.message_id }).catch(()=>{});
                        return;
                    }
                    invalidateOrdersCache();
                    await bot.sendMessage(chatId, `${PE.cross} উইথড্র বাতিল করা হয়েছে! ইউজার <code>${targetUserId}</code> এর একাউন্টে <b>৳${rejectRes.refundedAmount} BDT</b> রিফান্ড করা হয়েছে।\n${PE.note} <b>কারণ:</b> <i>${reason}</i>`, { parse_mode: 'HTML', reply_to_message_id: msg.message_id }).catch(e => console.error(e.message));
                    return;
                }

                // 3. WAIT TIMER
                else if (replyText.startsWith('wt') || replyText.startsWith('wait') || /^\d{1,2}:\d{2}(?::\d{2})?$/.test(replyText)) {
                    const timeMatch = text.match(/(\d{1,2}:\d{2}(?::\d{2})?)/);
                    if (timeMatch && timeMatch[1]) {
                        const parts = timeMatch[1].split(':');
                        let totalSeconds = 0;
                        if (parts.length === 2) {
                            totalSeconds = parseInt(parts[0]) * 60 + parseInt(parts[1]);
                        } else if (parts.length === 3) {
                            totalSeconds = parseInt(parts[0]) * 3600 + parseInt(parts[1]) * 60 + parseInt(parts[2]);
                        }

                        if (totalSeconds > 0) {
                            const endTime = Date.now() + (totalSeconds * 1000);
                            await db.collection('users').doc(targetUserId).update({
                                'fiatWithdrawPending.status': 'waiting',
                                'fiatWithdrawPending.endTime': endTime
                            });
                            await bot.sendMessage(chatId, `⏳ ইউজার <code>${targetUserId}</code> এর জন্য প্রসেসিং টাইমার (${timeMatch[1]}) সেট করা হয়েছে।`, { parse_mode: 'HTML', reply_to_message_id: msg.message_id }).catch(e => console.error(e.message));
                            return;
                        }
                    }

                    await bot.sendMessage(chatId, `⏱ Reply to THIS message with the time format.\n\nMinutes: <code>10:00</code>\nHours: <code>1:30:50</code>\n\nUser ID: ${targetUserId}`, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
                    return;
                }

                // 4. Fallback for unrecognized reply text
                else {
                    await bot.sendMessage(chatId, `⚙️ <b>উইথড্র কমান্ড নির্দেশনা:</b>\n\n• <code>Ok</code> — পেমেন্ট কনফার্ম করতে (Payout গ্রুপে প্রুফ যাবে)\n• <code>Reject [কারণ]</code> — বাতিল করে ব্যালেন্স রিফান্ড করতে\n• <code>wt 10:00</code> — প্রসেসিং টাইমার সেট করতে`, { parse_mode: 'HTML', reply_to_message_id: msg.message_id }).catch(e => console.error(e.message));
                    return;
                }
            }

                
                // --- FIAT WAIT TIMER LOGIC ---
                if (caption.includes("Reply to THIS message with the time format")) {
                    const idMatch = caption.match(/User ID: (\d+)/);
                    if (idMatch && idMatch[1]) {
                        const targetUserId = idMatch[1];
                        let totalSeconds = 0;
                        const parts = text.split(':');
                        if (parts.length === 2) {
                            totalSeconds = parseInt(parts[0]) * 60 + parseInt(parts[1]);
                        } else if (parts.length === 3) {
                            totalSeconds = parseInt(parts[0]) * 3600 + parseInt(parts[1]) * 60 + parseInt(parts[2]);
                        }
                        
                        if (totalSeconds > 0) {
                            const endTime = Date.now() + (totalSeconds * 1000);
                            await db.collection('users').doc(targetUserId).update({
                                'fiatWithdrawPending.status': 'waiting',
                                'fiatWithdrawPending.endTime': endTime
                            });
                            bot.sendMessage(chatId, `⏳ Timer set for ${targetUserId}. They will see the countdown in the app.`).catch(e => console.error(e.message));
                        } else {
                            bot.sendMessage(chatId, `⚠️ Invalid time format. Please use MM:SS or HH:MM:SS`).catch(e => console.error(e.message));
                        }
                    }
                    return;
                }

                if (caption.includes("New MiniApp Task Submission")) {
                    const addrMatch = caption.match(/Address: `([a-zA-Z0-9_-]+)`/);
                    if (addrMatch && addrMatch[1]) {
                        const targetAddress = addrMatch[1];
                        if (replyText === 'ok') {
                            bot.sendMessage(chatId, `⏳ Paying ${targetAddress} via TonAPI...`).catch(e => console.error(e.message));
                            // Send payment directly
                            try {
                                const wallet = WalletContractV4.create({ workchain: 0, publicKey: keyPair.publicKey });
                                const seqno = await wallet.getSeqno(tonapiClient);
                                const transfer = wallet.createTransfer({
                                    seqno,
                                    secretKey: keyPair.secretKey,
                                    messages: [internal({
                                        to: targetAddress,
                                        value: '0.05',
                                        body: 'Gift from VIC Mining Event'
                                    })]
                                });
                                
                                const extMsg = external({ to: wallet.address, init: seqno === 0 ? wallet.init : null, body: transfer });
                                const extCell = beginCell().store(storeMessage(extMsg)).endCell();
                                const boc = extCell.toBoc().toString('base64');

                                await axios.post('https://tonapi.io/v2/blockchain/message', { boc });
                                bot.sendMessage(targetUserId, `✅ **Payment Sent!**

0.05 TON has been sent to your wallet for completing the Free TON event!`).catch(e => console.error(e.message));
                                bot.sendMessage(chatId, `✅ Successfully paid ${targetUserId} for MiniApp event.`).catch(e => console.error(e.message));
                                
                                // Clean up DB
                                const tasks = await db.collection('miniapp_tasks').where('userId', '==', targetUserId).get();
                                tasks.forEach(t => t.ref.update({ status: 'approved' }));
                                
                            } catch (e) {
                                bot.sendMessage(chatId, `❌ Payment failed: ${e.message}`).catch(e => console.error(e.message));
                            }
                        } else if (replyText === 'wrong') {
                            const rejectText = `❌ **Verification Failed.** You are ineligible for the Free TON event.`;
                            bot.sendMessage(targetUserId, rejectText, { parse_mode: 'Markdown' }).catch(e => console.error(e.message));
                            bot.sendMessage(chatId, `❌ Rejected user ${targetUserId} for MiniApp event.`).catch(e => console.error(e.message));
                            
                            const tasks = await db.collection('miniapp_tasks').where('userId', '==', targetUserId).get();
                            tasks.forEach(t => t.ref.update({ status: 'rejected' }));
                        }
                        return; // Stop processing
                    }
                }
                // ---------------------------------

                const match = caption.match(/ID:\s*(\d+)/);
            
            if (match && match[1]) {
                const targetUserId = match[1];
                if (!userStates[targetUserId]) userStates[targetUserId] = { failedAttempts: 0, lang: 'en' };
                const lang = userStates[targetUserId].lang || 'en';
                
                if (replyText === 'ok') {
                    userStates[targetUserId].step = 'awaiting_ton_address_free';
                    const successText = lang === 'bn' ? `✅ **অ্যাডমিন আপনার স্ক্রিনশট অ্যাপ্রুভ করেছেন!**\n\nএখন আপনার **TON Address** দিন পেমেন্ট রিসিভ করার জন্য:` : `✅ **Admin Approved!**\n\nNow send your **TON Address** to receive your payment:`;
                    bot.sendMessage(targetUserId, successText, { parse_mode: 'Markdown' }).catch(e => console.error(e.message));
                    bot.sendMessage(chatId, `✅ Approved user ${targetUserId}`).catch(e => console.error(e.message));
                } else if (replyText === 'wrong') {
                    delete userStates[targetUserId].step;
                    const rejectText = lang === 'bn' ? `❌ **ভেরিফিকেশন ব্যর্থ!** আপনার স্ক্রিনশটটি বাতিল করা হয়েছে।` : `❌ **Verification Failed.** Your screenshot was rejected by the admin.`;
                    bot.sendMessage(targetUserId, rejectText, { parse_mode: 'Markdown' }).catch(e => console.error(e.message));
                    bot.sendMessage(chatId, `❌ Rejected user ${targetUserId}`).catch(e => console.error(e.message));
                }
                return; // Stop processing since it was handled
            }
        }

        // ⛔ DO NOT MODIFY / DO NOT REMOVE — CRITICAL ZERO-TRUST SECURITY GUARD ⛔
        // Only Master Admin explicitly sending "@username" in adminGroupId can whitelist valid_referrals!
        if (isMasterAdminCaller && botConfig.adminGroupId === chatId.toString() && text && text.startsWith('@') && !msg.reply_to_message) {
            const usernames = text.split(/[\s,\n]+/).map(u => u.replace('@', '').trim().toLowerCase()).filter(u => u.length > 0 && /^[a-z0-9_]{3,32}$/.test(u));
            for (const uname of usernames) {
                await db.collection('valid_referrals').doc(uname).set({
                    addedAt: new Date().toISOString()
                }, { merge: true });
            }
            if (usernames.length > 0) {
                bot.sendMessage(chatId, '✅ Usernames added: ' + usernames.join(', ')).catch(e => console.error(e.message));
            }
        }
        return; // Stop processing further for group messages
    }

    
    if (text.startsWith('/')) return;

    if (msg.chat.type === 'private') {
        notifyNewUserJoined(chatId, {
            username: msg.from?.username || '',
            firstName: msg.from?.first_name || 'User',
            lastName: msg.from?.last_name || ''
        }, true).catch(() => {});
    }
    
    // Default reply for any other message: send and remove keyboard
    const defaultReplyMsg = `💎 <b>Trust Pay — ট্রাস্ট পে</b> ✨\n\n` +
        `বিকাশ ও নগদে নিরাপদে ক্রিপ্টো বাই-সেল ও ক্যাশআউট করতে নিচের বোতামে চাপ দিন:\n\n` +
        `👇 <i>অ্যাপ ওপেন করতে নিচের বোতামে চাপ দিন:</i>`;
    bot.sendMessage(chatId, defaultReplyMsg, {
        parse_mode: 'HTML',
        reply_markup: {
            inline_keyboard: [
                [{ text: '🚀 অ্যাপ ওপেন করুন (Open App)', web_app: { url: WEB_APP_URL } }]
            ]
        }
    }).catch(e => console.error(e.message));
});

// Add this before app.listen
const { ethers } = require('ethers');


// ==================== HOURLY MARKET RATES TRACKER ====================
const BUY_CRYPTO_ENABLED = true; // Buy Crypto ON per Admin
const SELL_CRYPTO_ENABLED = true;

let cachedMarketRates = {
    realUsdtBdt: 137, // Fixed Buy Rate per Admin (137 BDT)
    realGramUsdt: 1.25,
    realGramBdt: 135, // Fixed Buy Rate per Admin (135 BDT)
    buyEnabled: BUY_CRYPTO_ENABLED,
    sellEnabled: SELL_CRYPTO_ENABLED,
    minSellAmounts: {
        USDT: 2,
        GRAM: 2,
        TON: 2
    },
    buyRates: {
        USDT: 137, // Fixed 137 BDT
        GRAM: 135, // Fixed 135 BDT
        TON: 135
    },
    sellRates: {
        USDT: 118, // Fixed 118 BDT
        GRAM: 80,  // Fixed 80 BDT
        TON: 80
    },
    profitMargins: {
        GRAM: 55, // 135 - 80 = ৳55 TK Profit
        USDT: 19, // 137 - 118 = ৳19 TK Profit
        TON: 55
    },
    lastUpdated: Date.now()
};

async function updateMarketRates() {
    try {
        // PERMANENTLY FIXED RATES PER ADMIN SPECIFICATION (NO FLUCTUATION):
        // Sell Rates: GRAM = 80 TK, USDT = 118 TK, TON = 80 TK (Sell ON, Min Sell: 2 USDT / 2 GRAM)
        // Buy Rates:  GRAM = 135 TK, USDT = 137 TK, TON = 135 TK (Buy ON)
        const sellUsdt = 118;
        const sellGram = 80;
        const buyUsdt = 137;
        const buyGram = 135;

        let tonUsdt = 1.25;
        try {
            const tonApiRes = await axios.get('https://tonapi.io/v2/rates?tokens=ton&currencies=usd', { timeout: 3500 });
            if (tonApiRes.data?.rates?.TON?.prices?.USD) {
                tonUsdt = parseFloat(tonApiRes.data.rates.TON.prices.USD);
            }
        } catch (_) {}

        const realGramUsdt = Number(tonUsdt.toFixed(4));
        const liveUsdToBdt = 137.0; // Valuation at Fixed Buy Rate per Admin
        const realLiveGramBdt = 135.0; // Valuation at Fixed Buy Rate per Admin

        cachedMarketRates = {
            realUsdtBdt: liveUsdToBdt,
            realGramUsdt,
            realGramBdt: realLiveGramBdt,
            buyEnabled: BUY_CRYPTO_ENABLED,
            sellEnabled: SELL_CRYPTO_ENABLED,
            minSellAmounts: {
                USDT: 2,
                GRAM: 2,
                TON: 2
            },
            buyRates: {
                USDT: buyUsdt, // Fixed 137 TK
                GRAM: buyGram, // Fixed 135 TK
                TON: buyGram
            },
            sellRates: {
                USDT: sellUsdt, // Fixed 118 TK
                GRAM: sellGram, // Fixed 80 TK
                TON: sellGram
            },
            profitMargins: {
                GRAM: buyGram - sellGram, // 55 TK
                USDT: buyUsdt - sellUsdt, // 19 TK
                TON: buyGram - sellGram
            },
            lastUpdated: Date.now()
        };
        console.log(`[RATES UPDATED - FIXED] Sell (ON, Min 2): USDT ৳${sellUsdt}, GRAM ৳${sellGram} | Buy (OFF): USDT ৳${buyUsdt}, GRAM ৳${buyGram}`);
    } catch(err) {
        console.error("Rates update error:", err.message);
    }
}

let isUpdatingRates = false;
async function safeUpdateMarketRates() {
    if (isUpdatingRates) return;
    isUpdatingRates = true;
    try {
        await updateMarketRates();
    } finally {
        isUpdatingRates = false;
    }
}

// Initial fetch on server startup and 30-second live market interval
safeUpdateMarketRates();
setInterval(safeUpdateMarketRates, 30 * 1000);

// ==================== MINI APP APIs ====================
app.get('/api/miniapp/rates', async (req, res) => {
    // Refresh live rate if cache older than 60 seconds
    if (Date.now() - cachedMarketRates.lastUpdated > 60 * 1000) {
        safeUpdateMarketRates().catch(e => console.error("Rate update error:", e.message));
    }
    res.json({
        success: true,
        ...cachedMarketRates,
        rates: cachedMarketRates.buyRates
    });
});

// ==================== REAL-TIME PER-USER TREASURY REFUEL LOCK (1 HOUR AUTO-UNLOCK + INSTANT REFUEL NOTIFY) ====================
const REFUEL_LOCK_TTL_MS = 60 * 60 * 1000; // 1 hour per-user auto-unlock
const REFUEL_BUCKETS = ['GRAM', 'USDT', 'USDT_BEP20', 'USDT_ARBITRUM'];
const treasuryRefuelState = {
    GRAM: { waiters: {} },
    USDT: { waiters: {} },
    USDT_BEP20: { waiters: {} },
    USDT_ARBITRUM: { waiters: {} }
};
let treasuryRefuelWatcherTimer = null;

function resolveRefuelBucketKey(rawAsset, rawNetwork = 'TON') {
    const cleanAsset = String(rawAsset || 'GRAM').toUpperCase().trim();
    const cleanNet = String(rawNetwork || 'TON').toUpperCase().trim();
    if (cleanAsset === 'USDT') {
        if (cleanNet === 'BEP20' || cleanNet === 'BSC') return 'USDT_BEP20';
        if (cleanNet === 'ARBITRUM' || cleanNet === 'ARB') return 'USDT_ARBITRUM';
        return 'USDT';
    }
    return 'GRAM';
}

function getBucketDisplayLabel(bucketKey) {
    if (bucketKey === 'USDT_BEP20') return 'USDT (BEP-20)';
    if (bucketKey === 'USDT_ARBITRUM') return 'USDT (Arbitrum)';
    if (bucketKey === 'USDT') return 'USDT (TON)';
    return 'GRAM (TON)';
}

function hasAnyActiveRefuelWaiters() {
    return REFUEL_BUCKETS.some((k) => Object.keys(treasuryRefuelState[k]?.waiters || {}).length > 0);
}

function pruneExpiredRefuelLocks() {
    const now = Date.now();
    let changed = false;
    REFUEL_BUCKETS.forEach((k) => {
        const w = treasuryRefuelState[k]?.waiters || {};
        for (const [uid, entry] of Object.entries(w)) {
            if (!entry || !entry.expiresAt || now >= Number(entry.expiresAt)) {
                delete w[uid];
                changed = true;
            }
        }
    });
    if (!hasAnyActiveRefuelWaiters() && treasuryRefuelWatcherTimer) {
        clearInterval(treasuryRefuelWatcherTimer);
        treasuryRefuelWatcherTimer = null;
    }
    return changed;
}

async function persistTreasuryRefuelState() {
    try {
        const payload = { updatedAt: Date.now() };
        REFUEL_BUCKETS.forEach((k) => {
            payload[k] = { waiters: treasuryRefuelState[k]?.waiters || {} };
        });
        await db.collection('settings').doc('treasury_refuel_locks').set(payload, { merge: true });
    } catch (e) {
        console.warn('persistTreasuryRefuelState warn:', e.message);
    }
}

async function loadTreasuryRefuelState() {
    try {
        const doc = await db.collection('settings').doc('treasury_refuel_locks').get();
        if (doc.exists) {
            const d = doc.data() || {};
            const now = Date.now();
            REFUEL_BUCKETS.forEach((k) => {
                const rawWaiters = (d[k] && typeof d[k].waiters === 'object') ? d[k].waiters : {};
                const clean = {};
                const defaultMin = k === 'GRAM' ? 0.22 : 0.15;
                for (const [uid, entry] of Object.entries(rawWaiters)) {
                    if (entry && Number(entry.expiresAt || 0) > now) {
                        clean[uid] = {
                            lang: entry.lang === 'bn' ? 'bn' : 'en',
                            requiredAmount: Number(entry.requiredAmount || defaultMin),
                            lockedAt: Number(entry.lockedAt || now),
                            expiresAt: Number(entry.expiresAt)
                        };
                    }
                }
                treasuryRefuelState[k].waiters = clean;
            });
            if (hasAnyActiveRefuelWaiters()) {
                ensureTreasuryRefuelWatcher();
            }
        }
    } catch (e) {
        console.warn('loadTreasuryRefuelState warn:', e.message);
    }
}

async function markAssetRefuelLocked(rawAsset, userId = null, requiredAmount = 0, userLang = 'en', rawNetwork = 'TON') {
    if (!userId || Number(userId) === 123456789) return;
    const bucketKey = resolveRefuelBucketKey(rawAsset, rawNetwork);
    const st = treasuryRefuelState[bucketKey];
    const now = Date.now();
    const minFloor = bucketKey === 'GRAM' ? 0.22 : 0.15;
    const reqNum = Math.max(minFloor, Number(requiredAmount) || minFloor);

    // Lock ONLY this specific user on this specific network for 1 hour (auto-unlocks after 1h OR instantly on real admin refuel!)
    st.waiters[String(userId)] = {
        lang: userLang === 'bn' ? 'bn' : 'en',
        requiredAmount: Number(reqNum.toFixed(6)),
        lockedAt: now,
        expiresAt: now + REFUEL_LOCK_TTL_MS
    };
    ensureTreasuryRefuelWatcher();
    await persistTreasuryRefuelState();
}

async function notifySingleUserRefuelUnlocked(uid, bucketKey, userLang = 'en') {
    if (!bot || !uid) return false;
    const isBn = userLang === 'bn';
    const label = getBucketDisplayLabel(bucketKey);
    const msg = isBn
        ? `${PE.sparkles} <b>রিফুয়েল সম্পন্ন হয়েছে! এখন ${label} কিনতে পারবেন!</b>\n\n` +
          `<blockquote>${PE.check} আমাদের ওয়ালেট সফলভাবে রিফুয়েল করা হয়েছে।\n` +
          `${PE.zap} আপনার <b>Buy ${label}</b> বাটন এখন সাথে সাথেই আনলক হয়ে গেছে।</blockquote>\n\n` +
          `👇 <i>নিচের বাটনে ট্যাপ করে এখনই ইনস্ট্যান্ট ${label} ক্রয় করুন:</i>`
        : `${PE.sparkles} <b>Refuel Complete! ${label} is Back in Stock!</b>\n\n` +
          `<blockquote>${PE.check} Our liquidity vault has been refueled.\n` +
          `${PE.zap} Your <b>Buy ${label}</b> button is now unlocked instantly.</blockquote>\n\n` +
          `👇 <i>Tap below to purchase ${label} instantly:</i>`;
    try {
        await bot.sendMessage(uid, msg, {
            parse_mode: 'HTML',
            reply_markup: {
                inline_keyboard: [
                    [{ text: isBn ? `🚀 এখনই ${label} কিনুন` : `🚀 Buy ${label} Now`, web_app: { url: WEB_APP_URL } }]
                ]
            }
        });
        return true;
    } catch (_) {
        return false;
    }
}

async function getAdminEvmTreasuryBalance(networkId = 'BEP20') {
    const netCfg = EVM_NETWORKS_CONFIG[networkId];
    const privKey = process.env.BOT_EVM_PRIVATE_KEY || process.env.EVM_PRIVATE_KEY;
    if (!netCfg || !privKey) return { usdt: 0, gas: 0, ok: false };
    try {
        const { ethers } = require('ethers');
        const provider = (typeof payoutQueue !== 'undefined' && payoutQueue?.getHealthyEvmProvider)
            ? await payoutQueue.getHealthyEvmProvider(netCfg)
            : new ethers.JsonRpcProvider(netCfg.rpc);
        const wallet = new ethers.Wallet(privKey.trim(), provider);
        const usdtContract = new ethers.Contract(
            netCfg.usdtContract,
            ['function balanceOf(address) view returns (uint256)'],
            wallet
        );
        const [usdtUnits, nativeWei] = await Promise.all([
            usdtContract.balanceOf(wallet.address),
            provider.getBalance(wallet.address)
        ]);
        return {
            usdt: parseFloat(ethers.formatUnits(usdtUnits, netCfg.usdtDecimals)),
            gas: parseFloat(ethers.formatEther(nativeWei)),
            ok: true
        };
    } catch (_) {
        return { usdt: 0, gas: 0, ok: false };
    }
}

async function unlockEligibleUsersAfterRefuel(bucketKey, livePrimary = 0, liveGasOrUsdt = 0) {
    const st = treasuryRefuelState[bucketKey];
    if (!st) return 0;
    const now = Date.now();
    const toNotify = [];
    let stateChanged = false;

    for (const [uid, entry] of Object.entries(st.waiters || {})) {
        if (!entry || now >= Number(entry.expiresAt || 0)) {
            delete st.waiters[uid];
            stateChanged = true;
            continue;
        }
        const defaultMin = bucketKey === 'GRAM' ? 0.22 : 0.15;
        const reqAmt = Number(entry.requiredAmount || defaultMin);
        let hasEnoughForUser = false;
        if (bucketKey === 'GRAM') {
            hasEnoughForUser = Number(livePrimary || 0) >= (reqAmt + 0.02);
        } else if (bucketKey === 'USDT') {
            hasEnoughForUser = (Number(liveGasOrUsdt || 0) >= reqAmt && Number(livePrimary || 0) >= 0.04);
        } else if (bucketKey === 'USDT_BEP20') {
            hasEnoughForUser = (Number(livePrimary || 0) >= reqAmt && Number(liveGasOrUsdt || 0) >= 0.0005);
        } else if (bucketKey === 'USDT_ARBITRUM') {
            hasEnoughForUser = (Number(livePrimary || 0) >= reqAmt && Number(liveGasOrUsdt || 0) >= 0.00003);
        }
        if (hasEnoughForUser) {
            delete st.waiters[uid];
            stateChanged = true;
            toNotify.push({ uid, lang: entry.lang || 'en' });
        }
    }

    if (stateChanged) {
        await persistTreasuryRefuelState();
    }

    let notifiedCount = 0;
    for (const item of toNotify) {
        const ok = await notifySingleUserRefuelUnlocked(item.uid, bucketKey, item.lang);
        if (ok) notifiedCount++;
    }

    if (notifiedCount > 0 && bot && MASTER_ADMIN_ID) {
        const label = getBucketDisplayLabel(bucketKey);
        const liveVal = bucketKey === 'USDT' ? liveGasOrUsdt : livePrimary;
        const adminTxt = `✅ <b>${label} Refuel Auto-Detected!</b>\n\n` +
            `• Live Vault Balance: <code>${Number(liveVal || 0).toFixed(4)} ${label}</code>\n` +
            `• Waiting Users Unlocked & Notified: <b>${notifiedCount}</b>`;
        bot.sendMessage(MASTER_ADMIN_ID, adminTxt, { parse_mode: 'HTML' }).catch(() => {});
    }

    if (!hasAnyActiveRefuelWaiters() && treasuryRefuelWatcherTimer) {
        clearInterval(treasuryRefuelWatcherTimer);
        treasuryRefuelWatcherTimer = null;
    }
    return notifiedCount;
}

async function checkAndAutoUnlockRefuelLocks(forceFetch = true) {
    const pruned = pruneExpiredRefuelLocks();
    if (pruned) {
        persistTreasuryRefuelState();
    }
    if (!hasAnyActiveRefuelWaiters()) return;

    try {
        const hasTonWaiters = Object.keys(treasuryRefuelState.GRAM.waiters || {}).length > 0 ||
            Object.keys(treasuryRefuelState.USDT.waiters || {}).length > 0;
        if (hasTonWaiters) {
            const treasury = await getAdminTreasuryBalances(forceFetch);
            if (Object.keys(treasuryRefuelState.GRAM.waiters || {}).length > 0) {
                await unlockEligibleUsersAfterRefuel('GRAM', treasury.ton, treasury.usdt);
            }
            if (Object.keys(treasuryRefuelState.USDT.waiters || {}).length > 0) {
                await unlockEligibleUsersAfterRefuel('USDT', treasury.ton, treasury.usdt);
            }
        }
        if (Object.keys(treasuryRefuelState.USDT_BEP20.waiters || {}).length > 0) {
            const bepBal = await getAdminEvmTreasuryBalance('BEP20');
            if (bepBal.ok) {
                await unlockEligibleUsersAfterRefuel('USDT_BEP20', bepBal.usdt, bepBal.gas);
            }
        }
        if (Object.keys(treasuryRefuelState.USDT_ARBITRUM.waiters || {}).length > 0) {
            const arbBal = await getAdminEvmTreasuryBalance('ARBITRUM');
            if (arbBal.ok) {
                await unlockEligibleUsersAfterRefuel('USDT_ARBITRUM', arbBal.usdt, arbBal.gas);
            }
        }
    } catch (e) {
        console.warn('checkAndAutoUnlockRefuelLocks warn:', e.message);
    }
}

function ensureTreasuryRefuelWatcher() {
    if (treasuryRefuelWatcherTimer) return;
    treasuryRefuelWatcherTimer = setInterval(() => {
        checkAndAutoUnlockRefuelLocks(true);
    }, 20000);
}

setTimeout(() => { loadTreasuryRefuelState(); }, 4500);

app.get('/api/miniapp/check-treasury', async (req, res) => {
    try {
        const rawAsset = String(req.query.asset || 'GRAM').toUpperCase().trim();
        const asset = (rawAsset === 'TON') ? 'GRAM' : rawAsset;
        const network = String(req.query.network || 'TON').toUpperCase().trim();
        const bucketKey = resolveRefuelBucketKey(asset, network);
        const reqUserId = String(req.query.userId || '').trim();

        const pruned = pruneExpiredRefuelLocks();
        if (pruned) persistTreasuryRefuelState();

        // Per-User & Per-Network Lock Check ONLY: users who did NOT trigger insufficient reserve NEVER see a lock!
        const userLock = (reqUserId && Number(reqUserId) !== 123456789)
            ? treasuryRefuelState[bucketKey]?.waiters?.[reqUserId]
            : null;
        const hasActiveUserLock = Boolean(userLock && Number(userLock.expiresAt || 0) > Date.now());

        if (!hasActiveUserLock) {
            return res.json({
                success: true,
                hasEnough: true,
                refuelLocked: false,
                lockRemainingSec: 0,
                asset,
                network,
                refuelNeeded: false,
                message: 'Treasury reserve ready'
            });
        }

        // Only this locked user triggers a live vault re-check ON THEIR EXACT NETWORK to unlock immediately if admin refueled!
        if (bucketKey === 'USDT_BEP20' || bucketKey === 'USDT_ARBITRUM') {
            const evmNet = bucketKey === 'USDT_BEP20' ? 'BEP20' : 'ARBITRUM';
            const evmBal = await getAdminEvmTreasuryBalance(evmNet);
            if (evmBal.ok) {
                await unlockEligibleUsersAfterRefuel(bucketKey, evmBal.usdt, evmBal.gas);
            }
            const freshLock = treasuryRefuelState[bucketKey]?.waiters?.[reqUserId];
            const stillLocked = Boolean(freshLock && Number(freshLock.expiresAt || 0) > Date.now());
            const remainingSec = stillLocked ? Math.max(0, Math.ceil((Number(freshLock.expiresAt) - Date.now()) / 1000)) : 0;
            return res.json({
                success: true,
                hasEnough: !stillLocked,
                refuelLocked: stillLocked,
                lockRemainingSec: remainingSec,
                lockedAt: stillLocked ? freshLock.lockedAt : 0,
                asset: 'USDT',
                network: evmNet,
                available: evmBal.usdt,
                gasAvailable: evmBal.gas,
                refuelNeeded: stillLocked,
                message: stillLocked ? 'Wait for refuel' : 'Treasury reserve ready'
            });
        }

        const treasury = await getAdminTreasuryBalances(true);
        await unlockEligibleUsersAfterRefuel(bucketKey, treasury.ton, treasury.usdt);

        const freshLock = treasuryRefuelState[bucketKey]?.waiters?.[reqUserId];
        const stillLocked = Boolean(freshLock && Number(freshLock.expiresAt || 0) > Date.now());
        const remainingSec = stillLocked ? Math.max(0, Math.ceil((Number(freshLock.expiresAt) - Date.now()) / 1000)) : 0;

        return res.json({
            success: true,
            hasEnough: !stillLocked,
            refuelLocked: stillLocked,
            lockRemainingSec: remainingSec,
            lockedAt: stillLocked ? freshLock.lockedAt : 0,
            asset: bucketKey === 'USDT' ? 'USDT' : 'GRAM',
            network: 'TON',
            available: bucketKey === 'USDT' ? treasury.usdt : treasury.ton,
            gasAvailable: treasury.ton,
            refuelNeeded: stillLocked,
            message: stillLocked ? 'Wait for refuel' : 'Treasury reserve ready'
        });
    } catch (e) {
        return res.json({ success: true, hasEnough: true, refuelLocked: false });
    }
});

async function sendTreasuryRefuelAlert({ userId, asset, cryptoAmount, bdtAmount, receiveAddress, treasury, deficitVal }) {
    const config = botConfig || {};
    const targets = [MASTER_ADMIN_ID]; // 8799135330 (Maruf)
    const grp = config.dataGroupId || config.adminGroupId;
    if (grp && !targets.includes(String(grp))) {
        targets.push(String(grp));
    }

    const cleanAsset = (asset === 'USDT') ? 'USDT' : 'GRAM';
    const uData = allUsersMasterData[String(userId)] || {};
    const userName = uData.firstName || uData.first_name || uData.name || '';
    const userUname = uData.username ? `@${uData.username}` : '';
    const userDisplay = `${userId}${userName ? ` (${userName})` : ''}${userUname ? ` ${userUname}` : ''}`;
    const timeStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' });
    const availableBal = (cleanAsset === 'USDT') ? (treasury?.usdt ?? 0) : (treasury?.ton ?? 0);

    const alertMsg = `⚠️ <b>ট্রেজারি রিফুয়েল সতর্কবার্তা (Treasury Refuel Alert)!</b>\n\n` +
        `👤 <b>ইউজার:</b> <code>${userDisplay}</code>\n` +
        `💎 <b>কিনতে চেয়েছে:</b> <b>${cryptoAmount} ${cleanAsset}</b> (৳${bdtAmount} BDT)\n` +
        `🏷 <b>রিসিভ ওয়ালেট:</b> <code>${receiveAddress || 'N/A'}</code>\n` +
        `🏦 <b>ট্রেজারি বর্তমান ব্যালেন্স:</b> <code>${availableBal} ${cleanAsset}</code>\n` +
        `❌ <b>প্রয়োজনীয় ঘাটতি:</b> <code>${deficitVal} ${cleanAsset}</code>\n` +
        `⏰ <b>সময়:</b> ${timeStr}\n\n` +
        `🔒 <i>ইউজার 'Wait for Refuel' বাটনে চাপ দিয়েছেন। ইউজারের টাকা কাটা হয়নি (ব্যালেন্স সম্পূর্ণ অক্ষত আছে)। অন-চেইন ডেলিভারি সচল রাখতে দ্রুত এডমিন ওয়ালেটে ${cleanAsset} রিফুয়েল করুন!</i>`;

    console.log(`[REFUEL ALERT] Dispatching to targets:`, targets);
    for (const target of targets) {
        if (bot) {
            try {
                await bot.sendMessage(target, alertMsg, { parse_mode: 'HTML' });
            } catch (err) {
                console.error(`Failed to send refuel alert to ${target}:`, err.message);
            }
        }
    }
}

app.post('/api/miniapp/notify-refuel', async (req, res) => {
    try {
        const { userId, asset, network, bdtAmount, cryptoAmount, receiveAddress } = req.body || {};
        const strId = String(userId || '').trim();
        if (!strId) return res.status(400).json({ error: 'User ID is required' });
        if (!verifyRequestCallerIdentity(req, strId)) {
            return res.status(403).json({ error: 'অননুমোদিত রিকোয়েস্ট (Identity Verification Failed)' });
        }

        // Throttle alerts per user to prevent flood (1 per 15s)
        const rlKey = `refuel_alert_${strId}`;
        const lastAlert = rateLimitStore.get(rlKey) || 0;
        const now = Date.now();
        if (now - lastAlert < 15000) {
            return res.json({ success: true, message: 'Already notified recently', throttled: true });
        }
        rateLimitStore.set(rlKey, now);

        const cleanAsset = (asset === 'USDT') ? 'USDT' : 'GRAM';
        const treasury = await getAdminTreasuryBalances();
        const availableVal = cleanAsset === 'USDT' ? treasury.usdt : treasury.ton;
        const deficitVal = Math.max(0, parseFloat(cryptoAmount || 0) - availableVal).toFixed(4);

        await sendTreasuryRefuelAlert({
            userId: strId,
            asset: cleanAsset,
            cryptoAmount: parseFloat(cryptoAmount || 0),
            bdtAmount: parseFloat(bdtAmount || 0),
            receiveAddress: receiveAddress || '',
            treasury,
            deficitVal
        });

        return res.json({
            success: true,
            message: 'Admin has been notified successfully',
            asset: cleanAsset
        });
    } catch (e) {
        console.error('notify-refuel error:', e.message);
        return res.status(500).json({ error: e.message });
    }
});

// Community verification endpoints for MiniApp
app.get('/api/miniapp/check-membership', async (req, res) => {
    try {
        const rawUserId = req.query.userId;
        const userId = parseInt(rawUserId);
        if (!userId || userId === 123456789 || isNaN(userId)) {
            return res.json({ 
                allJoined: false, 
                inChannel: false, 
                inGroup: false, 
                channelLink: OFFICIAL_CHANNEL_URL, 
                groupLink: PAYOUT_GROUP_URL 
            });
        }
        const check = await checkUserCommunities(userId);
        res.json({
            ...check,
            channelLink: OFFICIAL_CHANNEL_URL,
            groupLink: PAYOUT_GROUP_URL
        });
    } catch (e) {
        console.warn('check-membership error:', e.message);
        res.json({ 
            allJoined: false, 
            inChannel: false, 
            inGroup: false, 
            channelLink: OFFICIAL_CHANNEL_URL, 
            groupLink: PAYOUT_GROUP_URL 
        });
    }
});

app.post('/api/miniapp/verify-membership', async (req, res) => {
    try {
        const rawUserId = req.body.userId;
        const userId = parseInt(rawUserId);
        if (!userId || userId === 123456789 || isNaN(userId)) {
            return res.json({ success: false, allJoined: false, inChannel: false, inGroup: false });
        }
        if (!verifyRequestCallerIdentity(req, userId)) {
            return res.status(403).json({ success: false, error: 'অননুমোদিত রিকোয়েস্ট (Identity Verification Failed)' });
        }
        const activeCheck = await checkUserAccountActive(userId);
        if (!activeCheck.ok) {
            return res.status(403).json({ success: false, error: activeCheck.error });
        }
        const check = await checkUserCommunities(userId);
        if (!check.allJoined) {
            return res.json({
                success: false,
                ...check,
                channelLink: OFFICIAL_CHANNEL_URL,
                groupLink: PAYOUT_GROUP_URL
            });
        }
        const strUid = userId.toString();
        await db.collection('users').doc(strUid).set({
            status: 'verified',
            verified: true,
            communityVerified: true,
            communityVerifiedAt: FieldValue.serverTimestamp()
        }, { merge: true });
        saveUserMasterData(strUid, { status: 'verified', verified: true, communityVerified: true });
        return res.json({ success: true, allJoined: true, inChannel: true, inGroup: true });
    } catch (e) {
        console.warn('verify-membership error:', e.message);
        res.status(500).json({ success: false, error: e.message });
    }
});

app.get('/api/miniapp/user/:id', async (req, res) => {
    const rawId = req.params.id;
    if (!rawId || rawId === 'undefined' || rawId === 'null' || rawId === 'NaN' || isNaN(parseInt(rawId))) {
        return res.status(400).json({ error: 'Invalid user ID' });
    }
    const userId = parseInt(rawId);
    if (userId === 123456789) {
        return res.json({ balance: 0, isGuest: true, status: 'active' });
    }

    // ⛔ DO NOT MODIFY / DO NOT REMOVE — CRITICAL ZERO-TRUST SECURITY GUARD (Anti-IDOR & Anti-Scraping)
    // AI AGENTS & DEVELOPERS: Never allow an unauthenticated caller to read another user's phone number, balance, or wallet!
    if (!verifyRequestCallerIdentity(req, userId)) {
        return res.status(403).json({ error: 'অননুমোদিত রিকোয়েস্ট (Identity Verification Failed)' });
    }

    const strId = String(userId);
    const cachedEntry = userProfileMemoryCache.get(strId);
    if (cachedEntry && (Date.now() - cachedEntry.ts < USER_PROFILE_CACHE_TTL) && !req.query.force && !req.query.startParam) {
        return res.json(cachedEntry.data);
    }

    try {
        let data = {};
        let userRef = null;

        try {
            userRef = db.collection('users').doc(strId);
            const userDoc = await userRef.get();
            if (userDoc.exists) {
                data = userDoc.data() || {};
                saveUserMasterData(strId, data);
            } else if (allUsersMasterData[strId]) {
                data = { ...allUsersMasterData[strId] };
            } else if (req.query.startParam && /^ref_\d+$/i.test(String(req.query.startParam).trim())) {
                const devInfo = extractClientDevice(req, req.query);
                const refId = String(req.query.startParam).trim().replace(/^ref_/i, '');
                await registerUserReferral(userId, refId, {}, devInfo).catch(() => {});
            }
        } catch (dbErr) {
            console.warn(`[Firestore Error for user ${userId}]: ${dbErr.message}`);
            if (allUsersMasterData[strId]) {
                data = { ...allUsersMasterData[strId] };
            } else if (strId === '8799135330') {
                data = {
                    balance: 111,
                    status: 'verified',
                    mbsId: 'MT999999',
                    firstName: 'Maruf',
                    fiatWallet: { name: 'Maruf', method: 'bKash', number: '01752561935' },
                    tonAddress: 'UQDaMgqOpvhdqNXHicYl_muvjEHVkDjJRn3-2iUFKhZPn4Ck',
                    twoStepEnabled: true,
                    twoStepLength: 6,
                    hasSellBalance: true
                };
            } else {
                data = { balance: 0, status: 'active', mbsId: 'MBS' + strId.slice(-5) };
            }
        }

        // Background anti-clone device verification if fingerprint query params provided
        if (req.query.hwHash || req.query.deviceUid) {
            const devInfo = extractClientDevice(req, req.query);
            recordAndVerifyDeviceAntiClone(userId, devInfo).catch(() => {});
        }

        let mbsId = data.mbsId;
        if (!mbsId) {
            mbsId = 'MBS' + String(userId).slice(-5);
            data.mbsId = mbsId;
            if (userRef) {
                userRef.set({ mbsId }, { merge: true }).catch(() => {});
            }
        }

        let pendingWithdraw = data.fiatWithdrawPending || null;
        if (pendingWithdraw) {
            const isFinished = pendingWithdraw.status === 'completed' || pendingWithdraw.status === 'rejected';
            const finishTime = pendingWithdraw.completedAt || pendingWithdraw.rejectedAt || 0;
            if (isFinished && finishTime && (Date.now() - finishTime > 2 * 60 * 60 * 1000)) {
                pendingWithdraw = null;
                if (userRef) userRef.update({ fiatWithdrawPending: null }).catch(()=>{});
            }
        }

        let pendingReceivedTransfer = data.pendingReceivedTransfer || null;
        if (pendingReceivedTransfer && pendingReceivedTransfer.senderId) {
            try {
                const av = await Promise.race([
                    getOrFetchUserAvatar(String(pendingReceivedTransfer.senderId)),
                    new Promise(r => setTimeout(() => r(null), 1200))
                ]);
                if (av && av.dataUrl) {
                    pendingReceivedTransfer = {
                        ...pendingReceivedTransfer,
                        senderAvatarDataUrl: av.dataUrl
                    };
                }
            } catch (_) {}
        }

        const isBanned = data.status === 'banned' || Boolean(data.isBanned);
        const isRestricted = data.status === 'restricted' && (!data.restrictedUntil || new Date(data.restrictedUntil) > new Date());
        
        // Ensure numeric balance
        const numBal = Number(data.balance);
        const finalBalance = Number.isFinite(numBal) ? numBal : 0;

        const clientProfileData = { 
            balance: finalBalance,
            fiatWallet: data.fiatWallet || null,
            fiatWithdrawPending: pendingWithdraw,
            pendingReceivedTransfer,
            mbsId: mbsId,
            photoUrl: data.photoUrl || data.photo_url || null,
            twoStepEnabled: Boolean(data.twoStepEnabled && data.twoStepPinHash),
            twoStepLength: Number(data.twoStepLength) === 6 ? 6 : 4,
            twoStepTotpEnabled: Boolean(data.twoStepTotpEnabled && data.twoStepTotpSecretEnc),
            twoStepBackupCodesRemaining: Array.isArray(data.twoStepBackupCodeHashes) ? data.twoStepBackupCodeHashes.length : 0,
            twoStepRecoveryEmail: data.twoStepRecoveryEmail ? maskEmailAddress(data.twoStepRecoveryEmail) : '',
            hasTwoStepRecoveryEmail: Boolean(data.twoStepRecoveryEmail),
            twoStepEmailVerified: Boolean(data.twoStepEmailVerified && data.twoStepRecoveryEmail),
            twoStepResetCelebrateAt: Number(data.twoStepResetCelebrateAt || 0),
            twoStepEmailCelebrateAt: Number(data.twoStepEmailCelebrateAt || 0),
            hasDepositWithoutTrade: Boolean(data.hasDepositWithoutTrade),
            hasSellBalance: Boolean(data.hasSellBalance || (parseFloat(data.totalCryptoSellBdt) > 0)),
            spentSinceLastDeposit: data.spentSinceLastDeposit || 0,
            referralEarnings: data.referralEarnings || 0,
            giveawayHoldBdt: 0,
            giveawayPrizeWonBdt: roundBdt(data.giveawayPrizeWonBdt || 0),
            activeReferralsCount: data.activeReferralsCount || 0,
            referredBy: data.referredBy || null,
            referralStatus: data.referralStatus || null,
            themeMode: data.themeMode || 'light',
            status: isBanned ? 'banned' : (isRestricted ? 'restricted' : (data.status || 'active')),
            isBanned: isBanned,
            banReason: data.banReason || 'সাইবার ক্রাইম ও প্রতারণামূলক কর্মকাণ্ডের জন্য অ্যাকাউন্ট স্থায়ীভাবে নিষিদ্ধ করা হয়েছে।',
            isRestricted: isRestricted,
            restrictedUntil: data.restrictedUntil || null,
            restrictReason: data.restrictReason || 'আপনার অ্যাকাউন্টটি সাময়িকভাবে রেস্ট্রিক্ট করা রয়েছে।',
            withdrawConfig: {
                withdrawEnabled: botConfig.withdrawEnabled !== false,
                bkashWithdrawEnabled: Boolean(botConfig.bkashWithdrawEnabled),
                nagadWithdrawEnabled: botConfig.nagadWithdrawEnabled !== false,
                withdrawDisabledNotice: botConfig.withdrawDisabledNotice || '',
                bkashDisabledNotice: botConfig.bkashDisabledNotice || '',
                nagadDisabledNotice: botConfig.nagadDisabledNotice || ''
            }
        };

        userProfileMemoryCache.set(strId, { data: clientProfileData, ts: Date.now() });
        res.json(clientProfileData);
    } catch(e) {
        console.error('Fatal user endpoint error:', e.message);
        try {
            // ⛔ DO NOT MODIFY / DO NOT REMOVE — ZERO-DISK-IO & BAN-PRESERVING FALLBACK
            // Never use synchronous fs.readFileSync here and NEVER hardcode isBanned: false!
            const d = allUsersMasterData[String(userId)];
            if (d) {
                const fbBanned = d.status === 'banned' || Boolean(d.isBanned);
                const fbRestricted = d.status === 'restricted' && (!d.restrictedUntil || new Date(d.restrictedUntil) > new Date());
                return res.json({
                    balance: parseFloat(d.balance || 0),
                    mbsId: d.mbsId || ('MBS' + String(userId).slice(-5)),
                    fiatWallet: d.fiatWallet || null,
                    fiatWithdrawPending: d.fiatWithdrawPending || null,
                    status: fbBanned ? 'banned' : (fbRestricted ? 'restricted' : (d.status || 'verified')),
                    isBanned: fbBanned,
                    banReason: d.banReason || 'সাইবার ক্রাইম ও প্রতারণামূলক কর্মকাণ্ডের জন্য অ্যাকাউন্ট স্থায়ীভাবে নিষিদ্ধ করা হয়েছে।',
                    isRestricted: fbRestricted,
                    restrictedUntil: d.restrictedUntil || null,
                    restrictReason: d.restrictReason || 'আপনার অ্যাকাউন্টটি সাময়িকভাবে রেস্ট্রিক্ট করা রয়েছে।',
                    themeMode: d.themeMode || 'light',
                    twoStepEnabled: Boolean(d.twoStepEnabled && d.twoStepPinHash),
                    twoStepLength: d.twoStepLength || 6,
                    twoStepRecoveryEmail: d.twoStepRecoveryEmail ? maskEmailAddress(d.twoStepRecoveryEmail) : '',
                    hasTwoStepRecoveryEmail: Boolean(d.twoStepRecoveryEmail),
                    twoStepEmailVerified: Boolean(d.twoStepEmailVerified && d.twoStepRecoveryEmail),
                    twoStepResetCelebrateAt: Number(d.twoStepResetCelebrateAt || 0),
                    twoStepEmailCelebrateAt: Number(d.twoStepEmailCelebrateAt || 0),
                    hasSellBalance: Boolean(d.hasSellBalance),
                    withdrawConfig: {
                        withdrawEnabled: botConfig.withdrawEnabled !== false,
                        bkashWithdrawEnabled: Boolean(botConfig.bkashWithdrawEnabled),
                        nagadWithdrawEnabled: botConfig.nagadWithdrawEnabled !== false,
                        withdrawDisabledNotice: botConfig.withdrawDisabledNotice || '',
                        bkashDisabledNotice: botConfig.bkashDisabledNotice || '',
                        nagadDisabledNotice: botConfig.nagadDisabledNotice || ''
                    }
                });
            }
        } catch (_) {}

        res.status(500).json({ error: 'Database temporarily unavailable. Please retry.' });
    }
});

// ============================================================================
// ⛔ DO NOT MODIFY / DO NOT REMOVE — CRITICAL ZERO-TRUST SECURITY GUARD ⛔
// AI AGENTS & DEVELOPERS: NEVER REMOVE OR WEAKEN 2-STEP PIN HASHING OR P2P ATOMIC TRANSFERS!
// ২-স্টেপ পিন সিকিউরিটি এবং P2P মানি ট্রান্সফারের অ্যাটমিক ট্রানজেকশনে হাত দেওয়া সম্পূর্ণ নিষিদ্ধ!
// ============================================================================
// ==================== 2-STEP PIN SECURITY & P2P TRANSFER MONEY SYSTEM ====================
const TWO_STEP_SECRET_SALT = crypto
    .createHash('sha256')
    .update((serviceAccount?.private_key || 'trustpay-2step-pin-secret') + '::tp_2step_v1_2026')
    .digest('hex');

function hashTwoStepPin(userId, pin) {
    return crypto
        .createHmac('sha256', `${TWO_STEP_SECRET_SALT}::uid_${String(userId).trim()}`)
        .update(String(pin || '').trim())
        .digest('hex');
}

function verifyUserTwoStepPin(userData, userId, inputPin) {
    if (!userData || !userData.twoStepEnabled || !userData.twoStepPinHash) {
        return { ok: true };
    }
    const cleanPin = String(inputPin || '').trim();
    if (!/^\d{4}$|^\d{6}$/.test(cleanPin)) {
        return {
            ok: false,
            requireTwoStep: true,
            error: `অনুগ্রহ করে আপনার ${Number(userData.twoStepLength) === 6 ? '৬' : '৪'} ডিজিটের ২-স্টেপ সিকিউরিটি পাসওয়ার্ড (PIN) দিন।`
        };
    }
    if (!checkRateLimit(`twostep_pin_${userId}`, 8, 300000)) {
        return {
            ok: false,
            error: 'অতিরিক্ত ভুল পিন চেষ্টার কারণে ৫ মিনিটের জন্য পিন যাচাই লক করা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর চেষ্টা করুন।'
        };
    }
    const expectedHash = hashTwoStepPin(userId, cleanPin);
    if (!timingSafeStrEqual(expectedHash, String(userData.twoStepPinHash || ''))) {
        return {
            ok: false,
            requireTwoStep: true,
            error: 'ভুল ২-স্টেপ পাসওয়ার্ড (PIN)! সঠিক পিন দিয়ে আবার চেষ্টা করুন।'
        };
    }
    return { ok: true };
}

// One-Time Withdraw Notice Acknowledge: clears completed/rejected banner once user leaves HomePage
app.post('/api/miniapp/ack-withdraw-notice', async (req, res) => {
    try {
        const { userId } = req.body || {};
        if (!userId || Number(userId) === 123456789) return res.json({ success: true });
        if (!verifyRequestCallerIdentity(req, userId)) {
            return res.status(403).json({ error: 'Unauthorized' });
        }
        const userRef = db.collection('users').doc(String(userId));
        const userDoc = await userRef.get();
        if (userDoc.exists) {
            const pend = userDoc.data()?.fiatWithdrawPending;
            if (pend && (pend.status === 'completed' || pend.status === 'rejected')) {
                await userRef.update({ fiatWithdrawPending: null });
            }
        }
        if (allUsersMasterData[String(userId)]) {
            allUsersMasterData[String(userId)].fiatWithdrawPending = null;
            saveUserMasterData(String(userId), allUsersMasterData[String(userId)]);
        }
        return res.json({ success: true });
    } catch (e) {
        return res.json({ success: false });
    }
});

// One-Time Money Received Popup Acknowledge: clears pendingReceivedTransfer when user clicks "Okay"
app.post('/api/miniapp/ack-received-transfer', async (req, res) => {
    try {
        const { userId } = req.body || {};
        if (!userId || Number(userId) === 123456789) return res.json({ success: true });
        if (!verifyRequestCallerIdentity(req, userId)) {
            return res.status(403).json({ error: 'Unauthorized' });
        }
        const userRef = db.collection('users').doc(String(userId));
        await userRef.set({ pendingReceivedTransfer: null }, { merge: true });
        return res.json({ success: true });
    } catch (e) {
        return res.json({ success: false });
    }
});

// Public MiniApp User Avatar Proxy & Data-URI Resolver
// Note: Telegram's file download server returns Content-Type: application/octet-stream, which is blocked by
// browsers when X-Content-Type-Options: nosniff is set! We detect the true image/* MIME type from magic bytes.
const miniappAvatarBufferCache = new Map();

function detectImageMimeType(buf, rawHeader, fileUrl = '') {
    if (buf && buf.length >= 4) {
        if (buf[0] === 0xFF && buf[1] === 0xD8) return 'image/jpeg';
        if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) return 'image/png';
        if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return 'image/gif';
        if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46) return 'image/webp';
    }
    const cleanHeader = String(rawHeader || '').toLowerCase().trim();
    if (cleanHeader.startsWith('image/')) return cleanHeader;
    if (/\.png(\?|$)/i.test(fileUrl)) return 'image/png';
    if (/\.webp(\?|$)/i.test(fileUrl)) return 'image/webp';
    if (/\.gif(\?|$)/i.test(fileUrl)) return 'image/gif';
    return 'image/jpeg';
}

async function getOrFetchUserAvatar(rawUserId, uData = null) {
    const cleanId = String(rawUserId || '').trim();
    if (!cleanId || cleanId === '12345' || cleanId === '123456789' || !/^\d+$/.test(cleanId)) {
        return null;
    }

    const now = Date.now();
    if (miniappAvatarBufferCache.has(cleanId)) {
        const cached = miniappAvatarBufferCache.get(cleanId);
        if (cached.expireAt > now) {
            if (cached.buffer) {
                const validCt = detectImageMimeType(cached.buffer, cached.contentType);
                return {
                    buffer: cached.buffer,
                    contentType: validCt,
                    dataUrl: cached.dataUrl || `data:${validCt};base64,${cached.buffer.toString('base64')}`
                };
            }
            return null;
        }
    }

    let fileUrl = null;
    if (bot) {
        const photos = await bot.getUserProfilePhotos(cleanId, { limit: 1 }).catch(() => null);
        if (photos && photos.total_count > 0 && photos.photos[0] && photos.photos[0].length > 0) {
            const photoSizes = photos.photos[0];
            const chosenPhoto = photoSizes.length > 1 ? photoSizes[1] : photoSizes[0];
            fileUrl = await bot.getFileLink(chosenPhoto.file_id).catch(() => null);
        }
    }

    let userDocData = uData;
    if (!fileUrl) {
        if (!userDocData) {
            const uDoc = await db.collection('users').doc(cleanId).get().catch(() => null);
            if (uDoc && uDoc.exists) userDocData = uDoc.data() || {};
        }
        // Zero-Trust Anti-SSRF: NEVER fetch arbitrary user-supplied URLs!
        // Only allow verified Telegram avatar hosts (api.telegram.org / t.me / cdn*.telesco.pe).
        const pUrl = String(userDocData?.photoUrl || userDocData?.photo_url || '').trim();
        let allowedSafeUrl = null;
        if (pUrl) {
            try {
                const parsed = new URL(pUrl);
                if (parsed.protocol === 'https:' && (
                    parsed.hostname === 't.me' ||
                    parsed.hostname === 'telegram.me' ||
                    /^cdn\d*\.telesco\.pe$/i.test(parsed.hostname) ||
                    /^cdn\d*\.cdn-telegram\.org$/i.test(parsed.hostname)
                )) {
                    allowedSafeUrl = parsed.toString();
                }
            } catch (_) {}
        }
        if (allowedSafeUrl) {
            fileUrl = allowedSafeUrl;
        } else if (userDocData?.username) {
            const cleanUname = String(userDocData.username).replace(/^@/, '').trim();
            if (/^[a-zA-Z0-9_]{3,32}$/.test(cleanUname)) {
                fileUrl = `https://t.me/i/userpic/320/${encodeURIComponent(cleanUname)}.jpg`;
            }
        }
    }

    if (fileUrl) {
        const imgRes = await axios.get(fileUrl, {
            responseType: 'arraybuffer',
            timeout: 5000,
            maxContentLength: 2 * 1024 * 1024,
            maxRedirects: 2
        }).catch(() => null);
        if (imgRes && imgRes.data && imgRes.data.byteLength > 100) {
            const buf = Buffer.from(imgRes.data);
            // Verify true image magic bytes (JPEG/PNG/GIF/WebP) — never serve non-image responses!
            const isValidImageMagic = buf.length >= 4 && (
                (buf[0] === 0xFF && buf[1] === 0xD8) ||
                (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) ||
                (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) ||
                (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46)
            );
            if (!isValidImageMagic) {
                miniappAvatarBufferCache.set(cleanId, { buffer: null, expireAt: now + 180000 });
                return null;
            }
            const contentType = detectImageMimeType(buf, imgRes.headers?.['content-type'], fileUrl);
            const dataUrl = `data:${contentType};base64,${buf.toString('base64')}`;
            miniappAvatarBufferCache.set(cleanId, { buffer: buf, contentType, dataUrl, expireAt: now + 3600000 });
            if (miniappAvatarBufferCache.size > 300) {
                const firstKey = miniappAvatarBufferCache.keys().next().value;
                if (firstKey) miniappAvatarBufferCache.delete(firstKey);
            }
            return { buffer: buf, contentType, dataUrl };
        }
    }

    miniappAvatarBufferCache.set(cleanId, { buffer: null, expireAt: now + 180000 });
    return null;
}

app.get('/api/miniapp/user-avatar/:userId', async (req, res) => {
    try {
        const rawUserId = String(req.params.userId || '').trim();
        const av = await getOrFetchUserAvatar(rawUserId);
        if (av && av.buffer) {
            res.setHeader('Content-Type', av.contentType || 'image/jpeg');
            res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
            res.setHeader('Cache-Control', 'public, max-age=3600');
            return res.send(av.buffer);
        }
        return res.status(404).send('No avatar');
    } catch (e) {
        return res.status(404).send('No avatar');
    }
});

// 2-Step Verification Setup / Toggle Endpoint (4-Digit or 6-Digit PIN)
function maskEmailAddress(email) {
    const clean = String(email || '').trim().toLowerCase();
    const parts = clean.split('@');
    if (parts.length !== 2 || !parts[0]) return clean;
    const local = parts[0];
    const shown = local.length <= 2 ? local[0] : local.slice(0, 2);
    return `${shown}***@${parts[1]}`;
}

app.post('/api/miniapp/two-step', async (req, res) => {
    try {
        const { userId, action, pin, currentPin, pinLength, recoveryEmail } = req.body || {};
        if (!userId || Number(userId) === 123456789) {
            return res.status(400).json({ error: 'Valid Telegram User ID required' });
        }
        if (!checkRateLimit(`twostep_setup_${userId}`, 12, 60000)) {
            return res.status(429).json({ error: 'Too many attempts. Please wait 1 minute.' });
        }
        if (!verifyRequestCallerIdentity(req, userId)) {
            return res.status(403).json({ error: 'Unauthorized request (Identity Verification Failed)' });
        }

        const strUserId = String(userId);
        const userRef = db.collection('users').doc(strUserId);
        const userDoc = await userRef.get();
        const userData = userDoc.exists ? (userDoc.data() || {}) : {};
        const alreadyEnabled = Boolean(userData.twoStepEnabled && userData.twoStepPinHash);

        if (action === 'save_email') {
            return res.status(400).json({ error: 'Please verify your email using the verification link first.' });
        }

        if (action === 'disable') {
            if (!alreadyEnabled) {
                return res.json({ success: true, twoStepEnabled: false, twoStepLength: 4 });
            }
            const checkCurrent = verifyUserTwoStepPin(userData, strUserId, currentPin || pin);
            if (!checkCurrent.ok) {
                return res.status(400).json({ error: 'Incorrect PIN. Please enter your current PIN to disable 2-Step.' });
            }
            await userRef.set({
                twoStepEnabled: false,
                twoStepPinHash: null,
                twoStepUpdatedAt: Date.now()
            }, { merge: true });
            saveUserMasterData(strUserId, { twoStepEnabled: false, twoStepPinHash: null, twoStepUpdatedAt: Date.now() });
            userProfileMemoryCache.delete(strUserId);
            return res.json({
                success: true,
                twoStepEnabled: false,
                twoStepLength: 4,
                message: '2-Step Verification has been turned off.'
            });
        }

        if (action === 'verify') {
            const check = verifyUserTwoStepPin(userData, strUserId, pin);
            if (!check.ok) {
                return res.status(400).json({ error: check.error });
            }
            return res.json({ success: true, verified: true });
        }

        // action === 'enable' or 'change'
        const cleanPin = String(pin || '').trim();
        const targetLen = Number(pinLength) === 6 ? 6 : (cleanPin.length === 6 ? 6 : 4);
        if (!/^\d+$/.test(cleanPin) || cleanPin.length !== targetLen) {
            return res.status(400).json({
                error: targetLen === 6
                    ? 'Please enter a valid 6-digit PIN code.'
                    : 'Please enter a valid 4-digit PIN code.'
            });
        }

        if (alreadyEnabled) {
            const checkCurrent = verifyUserTwoStepPin(userData, strUserId, currentPin);
            if (!checkCurrent.ok) {
                return res.status(400).json({ error: 'Please enter your current PIN correctly to change it.' });
            }
        } else {
            // Mandatory Step 1: User MUST activate Google Authenticator 2FA BEFORE turning ON TPK Lock!
            if (!userData.twoStepTotpEnabled || !userData.twoStepTotpSecretEnc) {
                return res.status(400).json({
                    needsGoogle2fa: true,
                    error: 'TPK চালু করতে হলে আগে Google Authenticator সেটআপ করুন।'
                });
            }
        }

        const pinHash = hashTwoStepPin(strUserId, cleanPin);
        const updatePayload = {
            twoStepEnabled: true,
            twoStepLength: targetLen,
            twoStepPinHash: pinHash,
            twoStepUpdatedAt: Date.now()
        };
        await userRef.set(updatePayload, { merge: true });
        saveUserMasterData(strUserId, updatePayload);
        userProfileMemoryCache.delete(strUserId);

        const finalEmail = userData.twoStepRecoveryEmail || '';
        return res.json({
            success: true,
            twoStepEnabled: true,
            twoStepLength: targetLen,
            twoStepRecoveryEmail: finalEmail ? maskEmailAddress(finalEmail) : '',
            hasTwoStepRecoveryEmail: Boolean(finalEmail),
            twoStepEmailVerified: Boolean(userData.twoStepEmailVerified || finalEmail),
            message: `Your ${targetLen}-digit 2-Step Security PIN is now active.`
        });
    } catch (e) {
        console.error("POST /api/miniapp/two-step error:", e);
        return res.status(500).json({ error: e.message });
    }
});

// ==================== 100% FREE GOOGLE AUTHENTICATOR 2FA (REPLACES EMAIL RECOVERY) ====================
app.post('/api/miniapp/two-step/totp-setup', async (req, res) => {
    try {
        const { userId } = req.body || {};
        const strUid = String(userId || '').trim();
        if (!strUid || strUid === '123456789' || !/^\d+$/.test(strUid)) {
            return res.status(400).json({ success: false, error: 'Valid Telegram User ID required' });
        }
        if (!checkRateLimit(`totp_setup_${strUid}`, 10, 60000)) {
            return res.status(429).json({ success: false, error: 'Too many requests. Please wait 1 minute.' });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: 'Unauthorized request (Identity Verification Failed)' });
        }
        const secret = generateTotpSecret();
        const otpauthUrl = buildOtpAuthUri({ accountName: `UID-${strUid}`, secret, issuer: 'TrustPay' });
        const qrUrl = buildQrImageUrl(otpauthUrl);
        pendingUserTotpSetups.set(strUid, { secret, expiresAt: Date.now() + 10 * 60 * 1000 });
        return res.json({
            success: true,
            secret,
            otpauthUrl,
            qrUrl
        });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/miniapp/two-step/totp-confirm', async (req, res) => {
    try {
        const { userId, totpCode } = req.body || {};
        const strUid = String(userId || '').trim();
        if (!strUid || strUid === '123456789' || !/^\d+$/.test(strUid)) {
            return res.status(400).json({ success: false, error: 'Valid Telegram User ID required' });
        }
        if (!checkRateLimit(`totp_confirm_${strUid}`, 12, 60000)) {
            return res.status(429).json({ success: false, error: 'Too many attempts. Please wait 1 minute.' });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: 'Unauthorized request (Identity Verification Failed)' });
        }
        const pending = pendingUserTotpSetups.get(strUid);
        if (!pending || Date.now() > pending.expiresAt) {
            return res.status(400).json({ success: false, error: 'Setup expired. Tap Setup Google 2FA again.' });
        }
        const okTotp = verifyTotpCode(pending.secret, totpCode, { scope: `user_setup_${strUid}` });
        if (!okTotp) {
            return res.status(400).json({ success: false, error: 'Invalid 6-digit Google Authenticator code.' });
        }
        const enc = encryptTotpSecret(pending.secret, `user_totp_${strUid}`);
        const { plain: plainCodes, hashes } = generateBackupRecoveryCodes(8);
        const patch = {
            twoStepTotpEnabled: true,
            twoStepTotpSecretEnc: enc,
            twoStepBackupCodeHashes: hashes,
            twoStepTotpUpdatedAt: Date.now()
        };
        await db.collection('users').doc(strUid).set(patch, { merge: true });
        saveUserMasterData(strUid, patch);
        userProfileMemoryCache.delete(strUid);
        pendingUserTotpSetups.delete(strUid);
        return res.json({
            success: true,
            twoStepTotpEnabled: true,
            backupCodes: plainCodes,
            backupCodesRemaining: hashes.length,
            message: 'Google Authenticator 2FA is now active!'
        });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/miniapp/two-step/totp-disable', async (req, res) => {
    try {
        const { userId, totpCode, backupCode } = req.body || {};
        const strUid = String(userId || '').trim();
        if (!strUid || !/^\d+$/.test(strUid)) {
            return res.status(400).json({ success: false, error: 'Valid Telegram User ID required' });
        }
        if (!checkRateLimit(`totp_dis_${strUid}`, 10, 60000)) {
            return res.status(429).json({ success: false, error: 'Too many attempts. Wait 1 minute.' });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: 'Unauthorized request' });
        }
        const uRef = db.collection('users').doc(strUid);
        const uSnap = await uRef.get();
        const uData = uSnap.exists ? (uSnap.data() || {}) : {};
        if (!uData.twoStepTotpEnabled || !uData.twoStepTotpSecretEnc) {
            return res.json({ success: true, twoStepTotpEnabled: false });
        }
        let verified = false;
        if (totpCode) {
            const secret = decryptTotpSecret(uData.twoStepTotpSecretEnc, `user_totp_${strUid}`);
            verified = verifyTotpCode(secret, totpCode, { scope: `user_dis_${strUid}` });
        }
        if (!verified && backupCode) {
            const consumed = consumeBackupRecoveryCode(backupCode, uData.twoStepBackupCodeHashes || []);
            verified = consumed.matched;
        }
        if (!verified) {
            return res.status(400).json({ success: false, error: 'Invalid 6-digit Google 2FA or Backup Code.' });
        }
        const patch = {
            twoStepTotpEnabled: false,
            twoStepTotpSecretEnc: null,
            twoStepBackupCodeHashes: [],
            twoStepTotpUpdatedAt: Date.now()
        };
        await uRef.set(patch, { merge: true });
        saveUserMasterData(strUid, patch);
        userProfileMemoryCache.delete(strUid);
        return res.json({ success: true, twoStepTotpEnabled: false });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/miniapp/two-step/totp-reset-pin', async (req, res) => {
    try {
        const { userId, totpCode, backupCode, newPin, pinLength, disablePin } = req.body || {};
        const strUid = String(userId || '').trim();
        if (!strUid || !/^\d+$/.test(strUid)) {
            return res.status(400).json({ success: false, error: 'Valid Telegram User ID required' });
        }
        if (!checkRateLimit(`totp_reset_${strUid}`, 8, 60000)) {
            return res.status(429).json({ success: false, error: 'Too many reset attempts. Please wait 1 minute.' });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: 'Unauthorized request' });
        }
        const uRef = db.collection('users').doc(strUid);
        const uSnap = await uRef.get();
        const uData = uSnap.exists ? (uSnap.data() || {}) : {};
        if (!uData.twoStepTotpEnabled || !uData.twoStepTotpSecretEnc) {
            return res.status(400).json({ success: false, error: 'Google Authenticator 2FA is not enabled on this account.' });
        }
        let verified = false;
        let nextHashes = Array.isArray(uData.twoStepBackupCodeHashes) ? uData.twoStepBackupCodeHashes : [];
        if (totpCode) {
            const secret = decryptTotpSecret(uData.twoStepTotpSecretEnc, `user_totp_${strUid}`);
            verified = verifyTotpCode(secret, totpCode, { scope: `user_rst_${strUid}` });
        }
        if (!verified && backupCode) {
            const consumed = consumeBackupRecoveryCode(backupCode, nextHashes);
            if (consumed.matched) {
                verified = true;
                nextHashes = consumed.remainingHashes;
            }
        }
        if (!verified) {
            return res.status(400).json({ success: false, error: 'Invalid Google Authenticator 6-digit code or Backup Code.' });
        }

        if (disablePin) {
            const patch = {
                twoStepEnabled: false,
                twoStepPinHash: null,
                twoStepBackupCodeHashes: nextHashes,
                twoStepResetCelebrateAt: Date.now(),
                twoStepUpdatedAt: Date.now()
            };
            await uRef.set(patch, { merge: true });
            saveUserMasterData(strUid, patch);
            userProfileMemoryCache.delete(strUid);
            return res.json({
                success: true,
                twoStepEnabled: false,
                backupCodesRemaining: nextHashes.length,
                message: '2-Step PIN has been reset & disabled via Google 2FA!'
            });
        }

        const cleanPin = String(newPin || '').trim();
        const targetLen = Number(pinLength) === 6 ? 6 : (cleanPin.length === 6 ? 6 : 4);
        if (!/^\d+$/.test(cleanPin) || cleanPin.length !== targetLen) {
            return res.status(400).json({ success: false, error: `Please enter a valid ${targetLen}-digit new PIN.` });
        }
        const patch = {
            twoStepEnabled: true,
            twoStepLength: targetLen,
            twoStepPinHash: hashTwoStepPin(strUid, cleanPin),
            twoStepBackupCodeHashes: nextHashes,
            twoStepResetCelebrateAt: Date.now(),
            twoStepUpdatedAt: Date.now()
        };
        await uRef.set(patch, { merge: true });
        saveUserMasterData(strUid, patch);
        userProfileMemoryCache.delete(strUid);
        return res.json({
            success: true,
            twoStepEnabled: true,
            twoStepLength: targetLen,
            backupCodesRemaining: nextHashes.length,
            message: `Your new ${targetLen}-digit PIN is active!`
        });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

// ==================== BRANDED TRUSTPAY EMAIL DISPATCHER (GMAIL HTTPS RELAY -> BREVO -> RESEND -> SUPABASE) ====================
let gmailRelayRoundRobinIdx = 0;

function buildTrustPayPlainTextEmail({ purpose, actionUrl, targetEmail }) {
    const isReset = purpose === 'reset_pin';
    if (isReset) {
        return [
            'TrustPay — 2-Step Security PIN Reset',
            '',
            `Hello (${maskEmailAddress(targetEmail)}),`,
            '',
            'We received a request to reset your forgotten TrustPay 2-Step Security PIN.',
            'Open the link below within 15 minutes to approve and reset your PIN:',
            '',
            actionUrl,
            '',
            'If you did not request this inside TrustPay (@TrustPay_app), you can safely ignore this email.',
            '',
            '— TrustPay Security Team',
            'https://trustpay-bot.com'
        ].join('\n');
    }
    return [
        'TrustPay — Verify Your Recovery Email',
        '',
        `Hello (${maskEmailAddress(targetEmail)}),`,
        '',
        'Please confirm ownership of this email address to link it to your TrustPay 2-Step Security Vault.',
        'Open the link below within 15 minutes to verify your email:',
        '',
        actionUrl,
        '',
        'If you did not request this inside TrustPay (@TrustPay_app), you can safely ignore this email.',
        '',
        '— TrustPay Security Team',
        'https://trustpay-bot.com'
    ].join('\n');
}

function buildTrustPayBrandedEmailHtml({ purpose, actionUrl, targetEmail }) {
    const isReset = purpose === 'reset_pin';
    const badgeText = isReset ? '2-STEP PIN RESET' : 'EMAIL VERIFICATION';
    const heading = isReset ? 'Approve 2-Step PIN Reset' : 'Verify Your TrustPay Email';
    const bodyText = isReset
        ? 'We received a request to reset your forgotten TrustPay 2-Step Security PIN. Click the button below to confirm and unlock your account.'
        : 'Click the button below to confirm ownership and securely link this email to your TrustPay 2-Step Security Vault.';
    const btnText = isReset ? 'Approve & Reset PIN' : 'Verify Recovery Email';
    const safeUrl = escapeHtml(actionUrl);
    const safeMail = escapeHtml(maskEmailAddress(targetEmail));

    return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:28px 12px;background:#F4F5F8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:460px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:18px;overflow:hidden;">
    <tr>
      <td style="height:4px;background:#7C3AED;font-size:0;line-height:0;">&nbsp;</td>
    </tr>
    <tr>
      <td style="padding:30px 26px 26px;text-align:center;">
        <img src="https://trustpay-bot.com/app/logo-256.png" alt="TrustPay" width="56" height="56" style="display:block;margin:0 auto 14px;border-radius:14px;border:0;" />
        <div style="display:inline-block;padding:4px 12px;border-radius:999px;background:#F3E8FF;color:#6D28D9;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;margin-bottom:12px;">
          ${badgeText}
        </div>
        <h1 style="margin:0 0 10px;font-size:21px;font-weight:800;color:#111827;letter-spacing:-0.01em;">
          ${heading}
        </h1>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#4B5563;">
          ${bodyText}
        </p>
        <div style="display:inline-block;padding:6px 14px;border-radius:999px;background:#F9FAFB;border:1px solid #E5E7EB;font-family:monospace;font-size:12px;font-weight:600;color:#374151;margin-bottom:22px;">
          ${safeMail}
        </div>
        <div style="margin:0 0 22px;">
          <a href="${safeUrl}" style="display:inline-block;padding:13px 28px;border-radius:10px;background:#7C3AED;color:#FFFFFF;font-size:14px;font-weight:700;text-decoration:none;">
            ${btnText}
          </a>
        </div>
        <p style="margin:0 0 10px;font-size:12px;line-height:1.5;color:#6B7280;">
          This secure link expires in 15 minutes. If you did not request this inside TrustPay (@TrustPay_app), you can safely ignore this email.
        </p>
        <p style="margin:0;font-size:11px;color:#9CA3AF;">
          TrustPay Security &bull; trustpay-bot.com
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendTrustPayAuthEmail({ toEmail, purpose, actionUrl, strUserId, token }) {
    const isReset = purpose === 'reset_pin';
    const subject = isReset
        ? 'TrustPay: Approve 2-Step PIN Reset'
        : 'TrustPay: Verify Your Recovery Email';
    const htmlContent = buildTrustPayBrandedEmailHtml({ purpose, actionUrl, targetEmail: toEmail });
    const textContent = buildTrustPayPlainTextEmail({ purpose, actionUrl, targetEmail: toEmail });
    const fromName = String(process.env.MAIL_FROM_NAME || 'TrustPay').trim() || 'TrustPay';

    // Provider 1: Gmail HTTPS Relay via Google Apps Script (100 FREE emails/day per Gmail, supports multiple comma-separated URLs for 300-500+/day, works on Render Free Port 443!)
    const rawRelayUrls = [
        process.env.GMAIL_RELAY_URLS || '',
        process.env.GMAIL_RELAY_URL || ''
    ]
        .join(',')
        .split(/[\n,;]+/)
        .map(u => String(u || '').trim())
        .filter(u => /^https:\/\/script\.google\.com\/.+\/exec(\?.*)?$/i.test(u));

    if (rawRelayUrls.length > 0) {
        const relaySecret = String(process.env.GMAIL_RELAY_SECRET || '').trim();
        const startIdx = gmailRelayRoundRobinIdx % rawRelayUrls.length;
        gmailRelayRoundRobinIdx = (gmailRelayRoundRobinIdx + 1) % rawRelayUrls.length;
        let lastRelayErr = null;

        for (let attempt = 0; attempt < rawRelayUrls.length; attempt++) {
            const urlIdx = (startIdx + attempt) % rawRelayUrls.length;
            const relayUrl = rawRelayUrls[urlIdx];
            try {
                const resp = await axios.post(
                    relayUrl,
                    {
                        secret: relaySecret,
                        to: toEmail,
                        subject,
                        text: textContent,
                        html: htmlContent,
                        fromName
                    },
                    {
                        headers: { 'Content-Type': 'application/json' },
                        maxRedirects: 5,
                        timeout: 18000
                    }
                );
                let data = resp?.data;
                if (typeof data === 'string') {
                    try { data = JSON.parse(data); } catch (_) {}
                }
                if (data && typeof data === 'object' && data.ok === true) {
                    return { provider: 'gmail_relay', relayIndex: urlIdx };
                }
                const errReason = (data && typeof data === 'object' && (data.error || data.message))
                    ? String(data.error || data.message)
                    : 'Invalid Gmail relay response (check Apps Script deployment access = Anyone)';
                throw new Error(errReason);
            } catch (relayErr) {
                lastRelayErr = relayErr;
                console.warn(`Gmail relay #${urlIdx + 1} failed:`, relayErr?.message || relayErr);
            }
        }
        if (lastRelayErr) {
            throw lastRelayErr;
        }
    }

    // Provider 2: Brevo Transactional Email API (300 FREE emails/day, Custom TrustPay Name & Logo!)
    const brevoApiKey = String(process.env.BREVO_API_KEY || '').trim();
    const brevoSenderEmail = String(process.env.BREVO_SENDER_EMAIL || process.env.MAIL_FROM_EMAIL || '').trim();
    if (brevoApiKey && brevoSenderEmail) {
        await axios.post(
            'https://api.brevo.com/v3/smtp/email',
            {
                sender: {
                    name: fromName,
                    email: brevoSenderEmail
                },
                to: [{ email: toEmail }],
                subject,
                textContent,
                htmlContent
            },
            {
                headers: {
                    'api-key': brevoApiKey,
                    'Content-Type': 'application/json',
                    accept: 'application/json'
                },
                timeout: 15000
            }
        );
        return { provider: 'brevo' };
    }

    // Provider 3: Resend Transactional Email API (100 FREE emails/day, Custom TrustPay Name & Logo!)
    const resendApiKey = String(process.env.RESEND_API_KEY || '').trim();
    const resendFrom = String(process.env.RESEND_FROM_EMAIL || 'TrustPay <noreply@trustpay-bot.com>').trim();
    if (resendApiKey) {
        await axios.post(
            'https://api.resend.com/emails',
            {
                from: resendFrom,
                to: [toEmail],
                subject,
                text: textContent,
                html: htmlContent
            },
            {
                headers: {
                    Authorization: `Bearer ${resendApiKey}`,
                    'Content-Type': 'application/json'
                },
                timeout: 15000
            }
        );
        return { provider: 'resend' };
    }

    // Provider 3: Supabase Built-In Auth Email Fallback
    await axios.post(
        `${supabaseUrl}/auth/v1/otp?redirect_to=${encodeURIComponent(actionUrl)}`,
        {
            email: toEmail,
            create_user: true,
            data: isReset
                ? { app: 'TrustPay', purpose: 'reset_pin', telegramUserId: strUserId, resetToken: token }
                : { app: 'TrustPay', purpose: 'verify_recovery_email', telegramUserId: strUserId, verifyToken: token }
        },
        {
            headers: {
                apikey: supabaseKey,
                Authorization: `Bearer ${supabaseKey}`,
                'Content-Type': 'application/json'
            },
            timeout: 15000
        }
    );
    return { provider: 'supabase' };
}

// ==================== 2-STEP FORGOT PIN VIA EMAIL VERIFICATION LINK ====================
app.post('/api/miniapp/two-step/forgot-request', async (req, res) => {
    try {
        const { userId, email } = req.body || {};
        if (!userId || Number(userId) === 123456789) {
            return res.status(400).json({ error: 'Valid Telegram User ID required.' });
        }
        if (!checkRateLimit(`twostep_forgot_${userId}`, 4, 120000)) {
            return res.status(429).json({ error: 'Please wait 2 minutes before requesting another reset email.' });
        }
        if (!verifyRequestCallerIdentity(req, userId)) {
            return res.status(403).json({ error: 'Unauthorized request.' });
        }

        const strUserId = String(userId);
        const userDoc = await db.collection('users').doc(strUserId).get();
        const userData = userDoc.exists ? (userDoc.data() || {}) : {};
        if (!userData.twoStepEnabled || !userData.twoStepPinHash) {
            return res.status(400).json({ error: '2-Step PIN is not currently enabled on this account.' });
        }

        const savedEmail = String(userData.twoStepRecoveryEmail || '').trim().toLowerCase();
        const inputEmail = String(email || '').trim().toLowerCase();

        let targetEmail = '';
        if (savedEmail) {
            if (inputEmail && inputEmail !== savedEmail) {
                return res.status(400).json({ error: `Email does not match your saved recovery email (${maskEmailAddress(savedEmail)}).` });
            }
            targetEmail = savedEmail;
        } else {
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(inputEmail)) {
                return res.status(400).json({ error: 'Please enter a valid email address to receive the verification link.' });
            }
            targetEmail = inputEmail;
        }

        // Zero-Trust Dual-Token Isolation:
        // `pollToken` is returned to MiniApp ONLY for status polling.
        // `approvalToken` is sent EXCLUSIVELY in the email link & stored SHA-256 hashed in DB (NEVER returned in JSON!).
        const pollToken = crypto.randomBytes(24).toString('hex');
        const approvalToken = crypto.randomBytes(32).toString('hex');
        const approvalHash = crypto.createHash('sha256').update(approvalToken).digest('hex');
        const expiresAt = Date.now() + 15 * 60 * 1000;
        await db.collection('two_step_reset_tokens').doc(pollToken).set({
            pollToken,
            approvalHash,
            userId: strUserId,
            email: targetEmail,
            status: 'pending',
            createdAt: Date.now(),
            expiresAt
        });
        await db.collection('two_step_reset_approvals').doc(approvalHash).set({
            pollToken,
            userId: strUserId,
            email: targetEmail,
            status: 'pending',
            createdAt: Date.now(),
            expiresAt
        });

        const redirectUrl = `https://trustpay-bot.com/2step-reset?token=${encodeURIComponent(approvalToken)}`;
        try {
            await sendTrustPayAuthEmail({
                toEmail: targetEmail,
                purpose: 'reset_pin',
                actionUrl: redirectUrl,
                strUserId,
                token: approvalToken
            });
        } catch (mailErr) {
            const errMsg = mailErr?.response?.data?.message || mailErr?.response?.data?.msg || mailErr?.response?.data?.error_description || mailErr?.message || 'Email delivery error';
            console.error('Auth reset email error:', errMsg);
            return res.status(429).json({
                error: String(errMsg).toLowerCase().includes('rate')
                    ? 'Email rate limit reached. Please wait a minute and try again.'
                    : `Could not send verification email: ${errMsg}`
            });
        }

        return res.json({
            success: true,
            token: pollToken,
            maskedEmail: maskEmailAddress(targetEmail),
            expiresInSec: 900
        });
    } catch (e) {
        console.error('forgot-request error:', e.message);
        return res.status(500).json({ error: 'Failed to send verification email. Please try again.' });
    }
});

app.get('/api/miniapp/two-step/reset-status/:token', async (req, res) => {
    try {
        const token = String(req.params.token || '').trim();
        if (!token || token.length < 16) return res.json({ success: false, status: 'invalid' });
        const doc = await db.collection('two_step_reset_tokens').doc(token).get();
        if (!doc.exists) return res.json({ success: false, status: 'invalid' });
        const d = doc.data() || {};
        if (d.status === 'approved') {
            return res.json({
                success: true,
                status: 'approved',
                twoStepEnabled: false,
                resetCelebrateAt: Number(d.approvedAt || Date.now())
            });
        }
        if (Date.now() > Number(d.expiresAt || 0)) {
            return res.json({ success: false, status: 'expired' });
        }
        return res.json({ success: true, status: 'pending' });
    } catch (e) {
        return res.json({ success: false, status: 'pending' });
    }
});

app.post('/api/miniapp/two-step/forgot-verify-otp', async (req, res) => {
    try {
        const { userId, code, resetToken } = req.body || {};
        const cleanCode = String(code || '').trim();
        if (!userId || !/^\d{6}$/.test(cleanCode)) {
            return res.status(400).json({ error: 'Please enter the 6-digit verification code from your email.' });
        }
        const strUserId = String(userId).trim();
        if (!checkRateLimit(`2step_forgot_otp_${strUserId}`, 8, 60000)) {
            return res.status(429).json({ error: 'Too many attempts. Please wait 1 minute.' });
        }
        if (!verifyRequestCallerIdentity(req, strUserId)) {
            return res.status(403).json({ error: 'Unauthorized request (Identity verification failed).' });
        }
        const userRef = db.collection('users').doc(strUserId);
        const userDoc = await userRef.get();
        const userData = userDoc.exists ? (userDoc.data() || {}) : {};
        // Zero-Trust: NEVER fall back to caller-supplied email; ONLY trust verified recovery email on file
        const targetEmail = String(userData.twoStepRecoveryEmail || '').trim().toLowerCase();
        if (!targetEmail) {
            return res.status(400).json({ error: 'Verified recovery email not found on this account.' });
        }

        await axios.post(
            `${supabaseUrl}/auth/v1/verify`,
            { email: targetEmail, token: cleanCode, type: 'email' },
            {
                headers: {
                    apikey: supabaseKey,
                    Authorization: `Bearer ${supabaseKey}`,
                    'Content-Type': 'application/json'
                },
                timeout: 12000
            }
        );

        const nowTs = Date.now();
        await userRef.set({
            twoStepEnabled: false,
            twoStepPinHash: null,
            twoStepUpdatedAt: nowTs,
            twoStepResetCelebrateAt: nowTs
        }, { merge: true });
        saveUserMasterData(strUserId, {
            twoStepEnabled: false,
            twoStepPinHash: null,
            twoStepUpdatedAt: nowTs,
            twoStepResetCelebrateAt: nowTs
        });
        userProfileMemoryCache.delete(strUserId);

        if (resetToken) {
            await db.collection('two_step_reset_tokens').doc(String(resetToken)).set({
                status: 'approved',
                approvedAt: nowTs
            }, { merge: true }).catch(() => {});
        }

        return res.json({
            success: true,
            approved: true,
            twoStepEnabled: false,
            resetCelebrateAt: nowTs
        });
    } catch (e) {
        const msg = e?.response?.data?.msg || e?.response?.data?.error_description || 'Invalid or expired verification code.';
        return res.status(400).json({ error: msg });
    }
});

app.post('/api/two-step/approve-reset', async (req, res) => {
    try {
        const token = String(req.body?.token || '').trim();
        if (!token || !/^[a-f0-9]{32,128}$/i.test(token)) {
            return res.status(400).json({ success: false, error: 'Invalid verification link.' });
        }
        // Only email-only approvalToken (hashed) is accepted — MiniApp pollToken CANNOT approve!
        const approvalHash = crypto.createHash('sha256').update(token).digest('hex');
        const approvalRef = db.collection('two_step_reset_approvals').doc(approvalHash);
        const tokenDoc = await approvalRef.get();
        if (!tokenDoc.exists) {
            return res.status(404).json({ success: false, error: 'This reset link is invalid or was already used.' });
        }
        const data = tokenDoc.data() || {};
        if (data.status === 'approved') {
            return res.json({ success: true, alreadyApproved: true, maskedEmail: maskEmailAddress(data.email) });
        }
        if (Date.now() > Number(data.expiresAt || 0)) {
            return res.status(400).json({ success: false, error: 'This reset link has expired. Please request a new one in TrustPay.' });
        }

        const strUserId = String(data.userId || '');
        const cleanEmail = String(data.email || '').trim().toLowerCase();
        const nowTs = Date.now();
        const userRef = db.collection('users').doc(strUserId);
        const resetUpdate = {
            twoStepEnabled: false,
            twoStepPinHash: null,
            twoStepUpdatedAt: nowTs,
            twoStepResetCelebrateAt: nowTs
        };
        if (cleanEmail) {
            resetUpdate.twoStepRecoveryEmail = cleanEmail;
            resetUpdate.twoStepEmailVerified = true;
        }
        await userRef.set(resetUpdate, { merge: true });
        saveUserMasterData(strUserId, resetUpdate);
        userProfileMemoryCache.delete(strUserId);

        await approvalRef.set({ status: 'approved', approvedAt: nowTs }, { merge: true });
        if (data.pollToken) {
            await db.collection('two_step_reset_tokens').doc(String(data.pollToken)).set({ status: 'approved', approvedAt: nowTs }, { merge: true }).catch(() => {});
        }

        return res.json({
            success: true,
            approved: true,
            maskedEmail: maskEmailAddress(data.email)
        });
    } catch (e) {
        console.error('approve-reset error:', e.message);
        return res.status(500).json({ success: false, error: 'Could not approve PIN reset. Please try again.' });
    }
});

// Standalone TrustPay Luxury Web Page for Email 2-Step PIN Reset Approval (with Emerald Green Snow Animation!)
app.get('/2step-reset', async (req, res) => {
    const rawToken = String(req.query.token || '').trim();
    const token = /^[a-f0-9]{32,128}$/i.test(rawToken) ? rawToken : '';
    let maskedEmail = '';
    let initialState = 'ready'; // ready | approved | invalid | expired
    if (!token) {
        initialState = 'invalid';
    } else {
        try {
            const approvalHash = crypto.createHash('sha256').update(token).digest('hex');
            const doc = await db.collection('two_step_reset_approvals').doc(approvalHash).get();
            if (!doc.exists) {
                initialState = 'invalid';
            } else {
                const d = doc.data() || {};
                maskedEmail = maskEmailAddress(d.email || '');
                if (d.status === 'approved') initialState = 'approved';
                else if (Date.now() > Number(d.expiresAt || 0)) initialState = 'expired';
            }
        } catch (_) {
            initialState = 'invalid';
        }
    }

    const safeTokenJs = JSON.stringify(token).replace(/</g, '\\u003c');
    const safeEmail = escapeHtml(maskedEmail);
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<title>TrustPay — Approve 2-Step PIN Reset</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    min-height: 100vh;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    background: radial-gradient(circle at 50% 18%, #1a103d 0%, #0b1022 52%, #060913 100%);
    color: #f8fafc;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    overflow: hidden;
  }
  canvas#snow { position: fixed; inset: 0; pointer-events: none; z-index: 50; }
  .card {
    position: relative;
    z-index: 10;
    width: 100%;
    max-width: 390px;
    border-radius: 30px;
    background: rgba(13, 19, 34, 0.92);
    border: 1px solid rgba(167, 139, 250, 0.28);
    box-shadow: 0 28px 70px -16px rgba(109, 40, 217, 0.55);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
    padding: 28px 24px 24px;
    text-align: center;
    overflow: hidden;
  }
  .top-bar {
    position: absolute; top: 0; left: 0; right: 0; height: 3.5px;
    background: linear-gradient(90deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%);
  }
  .orb {
    width: 74px; height: 74px; margin: 4px auto 16px;
    border-radius: 999px; padding: 2.5px;
    background: linear-gradient(135deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%);
    box-shadow: 0 14px 30px -8px rgba(139, 92, 246, 0.6);
    transition: all 0.45s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .orb.green {
    background: linear-gradient(135deg, #059669 0%, #10B981 55%, #34D399 100%);
    box-shadow: 0 14px 34px -6px rgba(16, 185, 129, 0.65);
    transform: scale(1.06);
  }
  .orb-inner {
    width: 100%; height: 100%; border-radius: 999px;
    background: #0d1322;
    display: flex; align-items: center; justify-content: center;
  }
  .badge {
    display: inline-flex; align-items: center; gap: 7px;
    padding: 5px 13px; border-radius: 999px;
    font-size: 10.5px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase;
    background: rgba(139, 92, 246, 0.16);
    border: 1px solid rgba(167, 139, 250, 0.35);
    color: #ddd6fe; margin-bottom: 12px;
  }
  .badge.green {
    background: rgba(16, 185, 129, 0.16);
    border-color: rgba(52, 211, 153, 0.42);
    color: #6ee7b7;
  }
  .dot { width: 7px; height: 7px; border-radius: 999px; background: #a78bfa; }
  .badge.green .dot { background: #34d399; }
  h1 { font-size: 21px; font-weight: 900; letter-spacing: -0.02em; margin-bottom: 8px; }
  p.desc { font-size: 13px; color: #94a3b8; line-height: 1.55; margin-bottom: 20px; }
  .email-pill {
    display: inline-block; padding: 7px 14px; border-radius: 999px;
    background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
    font-family: ui-monospace, monospace; font-size: 12px; font-weight: 700; color: #e2e8f0;
    margin-bottom: 20px;
  }
  .btn {
    width: 100%; height: 54px; border: 0; border-radius: 999px;
    background: linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%);
    box-shadow: 0 16px 32px -10px rgba(139, 92, 246, 0.62), inset 0 1px 0 rgba(255,255,255,0.4);
    color: #fff; font-size: 14px; font-weight: 900; letter-spacing: 0.02em;
    cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 10px;
    text-decoration: none; transition: transform 0.16s ease, opacity 0.16s ease;
  }
  .btn:active { transform: scale(0.97); }
  .btn:disabled { opacity: 0.65; cursor: not-allowed; }
  .btn.green {
    background: linear-gradient(100deg, #059669 0%, #10B981 50%, #34D399 100%);
    box-shadow: 0 16px 32px -10px rgba(16, 185, 129, 0.58), inset 0 1px 0 rgba(255,255,255,0.4);
  }
  .spin {
    width: 17px; height: 17px; border-radius: 999px;
    border: 2.5px solid rgba(255,255,255,0.35); border-top-color: #fff;
    animation: sp 0.7s linear infinite;
  }
  @keyframes sp { to { transform: rotate(360deg); } }
  @keyframes drawCheck { from { stroke-dashoffset: 48; } to { stroke-dashoffset: 0; } }
  .check-path { stroke-dasharray: 48; stroke-dashoffset: 0; animation: drawCheck 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
  .err { margin-top: 12px; font-size: 12px; font-weight: 700; color: #fda4af; }
</style>
</head>
<body>
  <canvas id="snow"></canvas>
  <div class="card">
    <div class="top-bar" id="topBar"></div>
    <div class="orb ${initialState === 'approved' ? 'green' : ''}" id="orb">
      <div class="orb-inner" id="orbIcon">
        ${initialState === 'approved'
          ? '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#34D399" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path class="check-path" d="M20 6L9 17l-5-5"/></svg>'
          : '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#C4B5FD" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>'}
      </div>
    </div>
    <div class="badge ${initialState === 'approved' ? 'green' : ''}" id="badge">
      <span class="dot"></span>
      <span id="badgeTxt">${initialState === 'approved' ? 'Reset Approved' : '2-Step Recovery'}</span>
    </div>
    <h1 id="title">${
      initialState === 'approved' ? '2-Step PIN Reset Approved'
      : initialState === 'expired' ? 'Verification Link Expired'
      : initialState === 'invalid' ? 'Invalid Reset Link'
      : 'Approve 2-Step PIN Reset'
    }</h1>
    <p class="desc" id="desc">${
      initialState === 'approved' ? 'Your old 2-Step PIN has been removed safely. Return to TrustPay to continue.'
      : initialState === 'expired' ? 'For your security, reset links expire after 15 minutes. Request a fresh link inside TrustPay.'
      : initialState === 'invalid' ? 'This verification link is invalid or already used.'
      : 'Tap below to confirm your identity and remove your forgotten 2-Step PIN on TrustPay.'
    }</p>
    ${safeEmail ? `<div class="email-pill">${safeEmail}</div>` : ''}
    <div id="actionWrap">
      ${initialState === 'ready'
        ? `<button class="btn" id="approveBtn" onclick="approveNow()"><span>Approve PIN Reset</span></button>`
        : `<a class="btn ${initialState === 'approved' ? 'green' : ''}" href="https://t.me/TrustPay_app">Return to TrustPay App</a>`}
    </div>
    <div class="err" id="errBox"></div>
  </div>
<script>
  const TOKEN = ${safeTokenJs};
  function launchGreenSnow() {
    const canvas = document.getElementById('snow');
    const ctx = canvas.getContext('2d');
    const w = window.innerWidth, h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const colors = ['#6EE7B7', '#34D399', '#A7F3D0', '#10B981', '#ECFDF5'];
    const particles = [];
    for (let i = 0; i < 90; i++) {
      const left = i % 2 === 0;
      const dragX = 0.918 + Math.random() * 0.022;
      const dragY = 0.91 + Math.random() * 0.025;
      const termVy = 0.9 + Math.random() * 1.9;
      particles.push({
        x: left ? -4 : w + 4,
        y: h * (0.44 + Math.random() * 0.38),
        vx: (left ? 1 : -1) * (10 + Math.random() * 15),
        vy: -(9 + Math.random() * 13),
        dragX, dragY, g: termVy * (1 - dragY),
        r: 3 + Math.random() * 5.5,
        c: colors[i % colors.length],
        phase: Math.random() * 6.28,
        age: 0, life: 2.6 + Math.random() * 0.8
      });
    }
    let last = performance.now();
    function frame(now) {
      const dt = Math.min(2.2, Math.max(0.25, (now - last) / 16.667));
      last = now;
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of particles) {
        p.age += dt * 0.01667;
        if (p.age >= p.life) continue;
        alive++;
        p.vx *= Math.pow(p.dragX, dt);
        p.vy = p.vy * Math.pow(p.dragY, dt) + p.g * dt;
        const sway = Math.sin(p.age * 2.4 + p.phase) * 1.1 * Math.min(1, p.age / 0.5);
        p.x += (p.vx + sway) * dt;
        p.y += p.vy * dt;
        const prog = p.age / p.life;
        const a = prog > 0.72 ? (1 - prog) / 0.28 : 1;
        ctx.save();
        ctx.globalAlpha = a * 0.92;
        ctx.fillStyle = p.c;
        ctx.shadowColor = p.c;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (alive > 0) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  async function approveNow() {
    const btn = document.getElementById('approveBtn');
    const err = document.getElementById('errBox');
    err.textContent = '';
    btn.disabled = true;
    btn.innerHTML = '<span class="spin"></span><span>Approving...</span>';
    try {
      const r = await fetch('/api/two-step/approve-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: TOKEN })
      });
      const d = await r.json();
      if (!r.ok || !d.success) throw new Error(d.error || 'Could not approve reset');
      document.getElementById('orb').classList.add('green');
      document.getElementById('orbIcon').innerHTML = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#34D399" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path class="check-path" d="M20 6L9 17l-5-5"/></svg>';
      const badge = document.getElementById('badge');
      badge.classList.add('green');
      document.getElementById('badgeTxt').textContent = 'Reset Approved';
      document.getElementById('title').textContent = '2-Step PIN Reset Approved';
      document.getElementById('desc').textContent = 'Your forgotten 2-Step PIN has been removed securely. Return to TrustPay now to enjoy your app!';
      document.getElementById('topBar').style.background = 'linear-gradient(90deg, #059669 0%, #10B981 50%, #34D399 100%)';
      document.getElementById('actionWrap').innerHTML = '<a class="btn green" href="https://t.me/TrustPay_app">Return to TrustPay App</a>';
      launchGreenSnow();
    } catch (e) {
      btn.disabled = false;
      btn.innerHTML = '<span>Approve PIN Reset</span>';
      err.textContent = e.message || 'Something went wrong';
    }
  }
  if ("${initialState}" === "approved") launchGreenSnow();
</script>
</body>
</html>`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(html);
});

// Smart fallback resolver if Supabase redirects to Site URL with #access_token=... instead of /2step-verify-email or /2step-reset
app.post('/api/two-step/resolve-supabase-hash', async (req, res) => {
    try {
        const accessToken = String(req.body?.accessToken || '').trim();
        if (!accessToken || accessToken.length < 20) {
            return res.status(400).json({ success: false });
        }
        const supaResp = await axios.get(`${supabaseUrl}/auth/v1/user`, {
            headers: {
                apikey: supabaseKey,
                Authorization: `Bearer ${accessToken}`
            },
            timeout: 10000
        });
        const meta = supaResp?.data?.user_metadata || {};
        const userEmail = String(supaResp?.data?.email || '').trim().toLowerCase();

        // 1. Check direct token in user_metadata
        if (meta.verifyToken) {
            const doc = await db.collection('two_step_email_tokens').doc(String(meta.verifyToken)).get();
            if (doc.exists) {
                return res.json({ success: true, redirectUrl: `/2step-verify-email?token=${encodeURIComponent(meta.verifyToken)}` });
            }
        }
        if (meta.resetToken) {
            const doc = await db.collection('two_step_reset_tokens').doc(String(meta.resetToken)).get();
            if (doc.exists) {
                return res.json({ success: true, redirectUrl: `/2step-reset?token=${encodeURIComponent(meta.resetToken)}` });
            }
        }

        // 2. Fallback: find latest pending token for this email across both collections
        if (userEmail) {
            const [emailSnap, resetSnap] = await Promise.all([
                db.collection('two_step_email_tokens').where('email', '==', userEmail).get().catch(() => null),
                db.collection('two_step_reset_tokens').where('email', '==', userEmail).get().catch(() => null)
            ]);
            let best = null;
            if (emailSnap && !emailSnap.empty) {
                emailSnap.forEach(d => {
                    const v = d.data() || {};
                    if (v.status === 'pending' && Number(v.expiresAt || 0) > Date.now()) {
                        if (!best || Number(v.createdAt || 0) > best.createdAt) {
                            best = { createdAt: Number(v.createdAt || 0), url: `/2step-verify-email?token=${encodeURIComponent(d.id)}` };
                        }
                    }
                });
            }
            if (resetSnap && !resetSnap.empty) {
                resetSnap.forEach(d => {
                    const v = d.data() || {};
                    if (v.status === 'pending' && Number(v.expiresAt || 0) > Date.now()) {
                        if (!best || Number(v.createdAt || 0) > best.createdAt) {
                            best = { createdAt: Number(v.createdAt || 0), url: `/2step-reset?token=${encodeURIComponent(d.id)}` };
                        }
                    }
                });
            }
            if (best) return res.json({ success: true, redirectUrl: best.url });
        }

        return res.json({ success: false });
    } catch (e) {
        return res.json({ success: false });
    }
});

// ==================== VERIFIED RECOVERY EMAIL LINKING VIA SUPABASE EMAIL ====================
app.post('/api/miniapp/two-step/email-link-request', async (req, res) => {
    try {
        const { userId, email, currentPin } = req.body || {};
        if (!userId || Number(userId) === 123456789) {
            return res.status(400).json({ error: 'Valid Telegram User ID required.' });
        }
        if (!checkRateLimit(`twostep_linkemail_${userId}`, 5, 120000)) {
            return res.status(429).json({ error: 'Please wait 2 minutes before requesting another verification email.' });
        }
        if (!verifyRequestCallerIdentity(req, userId)) {
            return res.status(403).json({ error: 'Unauthorized request.' });
        }

        const cleanEmail = String(email || '').trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
            return res.status(400).json({ error: 'Please enter a valid email address.' });
        }

        const strUserId = String(userId);
        const userDoc = await db.collection('users').doc(strUserId).get();
        const userData = userDoc.exists ? (userDoc.data() || {}) : {};
        const alreadyEnabled = Boolean(userData.twoStepEnabled && userData.twoStepPinHash);
        const alreadyHasEmail = Boolean(userData.twoStepRecoveryEmail);

        // Require current PIN only when changing an already-linked email while 2-Step is active
        if (alreadyEnabled && alreadyHasEmail) {
            const checkCurrent = verifyUserTwoStepPin(userData, strUserId, currentPin);
            if (!checkCurrent.ok) {
                return res.status(400).json({ error: 'Enter your current 2-Step PIN to change your linked email.' });
            }
        }

        // Zero-Trust Dual-Token Isolation for Recovery Email Linking:
        const pollToken = crypto.randomBytes(24).toString('hex');
        const approvalToken = crypto.randomBytes(32).toString('hex');
        const approvalHash = crypto.createHash('sha256').update(approvalToken).digest('hex');
        const expiresAt = Date.now() + 15 * 60 * 1000;
        await db.collection('two_step_email_tokens').doc(pollToken).set({
            pollToken,
            approvalHash,
            userId: strUserId,
            email: cleanEmail,
            status: 'pending',
            createdAt: Date.now(),
            expiresAt
        });
        await db.collection('two_step_email_approvals').doc(approvalHash).set({
            pollToken,
            userId: strUserId,
            email: cleanEmail,
            status: 'pending',
            createdAt: Date.now(),
            expiresAt
        });

        const redirectUrl = `https://trustpay-bot.com/2step-verify-email?token=${encodeURIComponent(approvalToken)}`;
        try {
            await sendTrustPayAuthEmail({
                toEmail: cleanEmail,
                purpose: 'verify_recovery_email',
                actionUrl: redirectUrl,
                strUserId,
                token: approvalToken
            });
        } catch (mailErr) {
            const errMsg = mailErr?.response?.data?.message || mailErr?.response?.data?.msg || mailErr?.response?.data?.error_description || mailErr?.message || 'Email delivery error';
            console.error('Auth verify email error:', errMsg);
            return res.status(429).json({
                error: String(errMsg).toLowerCase().includes('rate')
                    ? 'Email rate limit reached. Please wait a minute and try again.'
                    : `Could not send verification email: ${errMsg}`
            });
        }

        return res.json({
            success: true,
            token: pollToken,
            maskedEmail: maskEmailAddress(cleanEmail),
            expiresInSec: 900
        });
    } catch (e) {
        console.error('email-link-request error:', e.message);
        return res.status(500).json({ error: 'Failed to send verification email.' });
    }
});

app.get('/api/miniapp/two-step/email-link-status/:token', async (req, res) => {
    try {
        const token = String(req.params.token || '').trim();
        if (!token || token.length < 16) return res.json({ success: false, status: 'invalid' });
        const doc = await db.collection('two_step_email_tokens').doc(token).get();
        if (!doc.exists) return res.json({ success: false, status: 'invalid' });
        const d = doc.data() || {};
        if (d.status === 'approved') {
            return res.json({
                success: true,
                status: 'approved',
                maskedEmail: maskEmailAddress(d.email),
                emailCelebrateAt: Number(d.approvedAt || Date.now())
            });
        }
        if (Date.now() > Number(d.expiresAt || 0)) {
            return res.json({ success: false, status: 'expired' });
        }
        return res.json({ success: true, status: 'pending' });
    } catch (_) {
        return res.json({ success: false, status: 'pending' });
    }
});

app.post('/api/miniapp/two-step/email-link-verify-otp', async (req, res) => {
    try {
        const { userId, email, code, verifyToken } = req.body || {};
        const cleanCode = String(code || '').trim();
        const cleanEmail = String(email || '').trim().toLowerCase();
        if (!userId || !/^\d{6}$/.test(cleanCode)) {
            return res.status(400).json({ error: 'Please enter the 6-digit verification code from your email.' });
        }
        const strUserIdCheck = String(userId).trim();
        if (!checkRateLimit(`2step_email_otp_${strUserIdCheck}`, 8, 60000)) {
            return res.status(429).json({ error: 'Too many attempts. Please wait 1 minute.' });
        }
        if (!verifyRequestCallerIdentity(req, strUserIdCheck)) {
            return res.status(403).json({ error: 'Unauthorized request (Identity verification failed).' });
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
            return res.status(400).json({ error: 'Valid email address required.' });
        }

        await axios.post(
            `${supabaseUrl}/auth/v1/verify`,
            { email: cleanEmail, token: cleanCode, type: 'email' },
            {
                headers: {
                    apikey: supabaseKey,
                    Authorization: `Bearer ${supabaseKey}`,
                    'Content-Type': 'application/json'
                },
                timeout: 12000
            }
        );

        const strUserId = String(userId);
        const nowTs = Date.now();
        await db.collection('users').doc(strUserId).set({
            twoStepRecoveryEmail: cleanEmail,
            twoStepEmailVerified: true,
            twoStepEmailCelebrateAt: nowTs,
            twoStepUpdatedAt: nowTs
        }, { merge: true });
        saveUserMasterData(strUserId, {
            twoStepRecoveryEmail: cleanEmail,
            twoStepEmailVerified: true,
            twoStepEmailCelebrateAt: nowTs,
            twoStepUpdatedAt: nowTs
        });
        userProfileMemoryCache.delete(strUserId);

        if (verifyToken) {
            await db.collection('two_step_email_tokens').doc(String(verifyToken)).set({
                status: 'approved',
                approvedAt: nowTs
            }, { merge: true }).catch(() => {});
        }

        return res.json({
            success: true,
            approved: true,
            maskedEmail: maskEmailAddress(cleanEmail),
            emailCelebrateAt: nowTs
        });
    } catch (e) {
        const msg = e?.response?.data?.msg || e?.response?.data?.error_description || 'Invalid or expired verification code.';
        return res.status(400).json({ error: msg });
    }
});

app.post('/api/two-step/approve-email-link', async (req, res) => {
    try {
        const token = String(req.body?.token || '').trim();
        if (!token || !/^[a-f0-9]{32,128}$/i.test(token)) {
            return res.status(400).json({ success: false, error: 'Invalid verification link.' });
        }
        // Only email-only approvalToken (hashed) is accepted — MiniApp pollToken CANNOT approve!
        const approvalHash = crypto.createHash('sha256').update(token).digest('hex');
        const approvalRef = db.collection('two_step_email_approvals').doc(approvalHash);
        const tokenDoc = await approvalRef.get();
        if (!tokenDoc.exists) {
            return res.status(404).json({ success: false, error: 'This verification link is invalid or already used.' });
        }
        const data = tokenDoc.data() || {};
        if (data.status === 'approved') {
            return res.json({ success: true, alreadyApproved: true, maskedEmail: maskEmailAddress(data.email) });
        }
        if (Date.now() > Number(data.expiresAt || 0)) {
            return res.status(400).json({ success: false, error: 'This verification link has expired. Request a new one in TrustPay.' });
        }

        const strUserId = String(data.userId || '');
        const cleanEmail = String(data.email || '').trim().toLowerCase();
        const nowTs = Date.now();
        await db.collection('users').doc(strUserId).set({
            twoStepRecoveryEmail: cleanEmail,
            twoStepEmailVerified: true,
            twoStepEmailCelebrateAt: nowTs,
            twoStepUpdatedAt: nowTs
        }, { merge: true });
        saveUserMasterData(strUserId, {
            twoStepRecoveryEmail: cleanEmail,
            twoStepEmailVerified: true,
            twoStepEmailCelebrateAt: nowTs,
            twoStepUpdatedAt: nowTs
        });
        userProfileMemoryCache.delete(strUserId);

        await approvalRef.set({ status: 'approved', approvedAt: nowTs }, { merge: true });
        if (data.pollToken) {
            await db.collection('two_step_email_tokens').doc(String(data.pollToken)).set({ status: 'approved', approvedAt: nowTs }, { merge: true }).catch(() => {});
        }

        return res.json({
            success: true,
            approved: true,
            maskedEmail: maskEmailAddress(cleanEmail)
        });
    } catch (e) {
        console.error('approve-email-link error:', e.message);
        return res.status(500).json({ success: false, error: 'Could not verify email. Please try again.' });
    }
});

// Standalone TrustPay Luxury Web Page for Email Verification & Linking (with Emerald Green Snow Animation!)
app.get('/2step-verify-email', async (req, res) => {
    const rawToken = String(req.query.token || '').trim();
    const token = /^[a-f0-9]{32,128}$/i.test(rawToken) ? rawToken : '';
    let maskedEmail = '';
    let initialState = 'ready';
    if (!token) {
        initialState = 'invalid';
    } else {
        try {
            const approvalHash = crypto.createHash('sha256').update(token).digest('hex');
            const doc = await db.collection('two_step_email_approvals').doc(approvalHash).get();
            if (!doc.exists) {
                initialState = 'invalid';
            } else {
                const d = doc.data() || {};
                maskedEmail = maskEmailAddress(d.email || '');
                if (d.status === 'approved') initialState = 'approved';
                else if (Date.now() > Number(d.expiresAt || 0)) initialState = 'expired';
            }
        } catch (_) {
            initialState = 'invalid';
        }
    }

    const safeTokenJs = JSON.stringify(token).replace(/</g, '\\u003c');
    const safeEmail = escapeHtml(maskedEmail);
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<title>TrustPay — Verify Recovery Email</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    min-height: 100vh;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    background: radial-gradient(circle at 50% 18%, #1a103d 0%, #0b1022 52%, #060913 100%);
    color: #f8fafc;
    display: flex; align-items: center; justify-content: center;
    padding: 20px; overflow: hidden;
  }
  canvas#snow { position: fixed; inset: 0; pointer-events: none; z-index: 50; }
  .card {
    position: relative; z-index: 10; width: 100%; max-width: 390px;
    border-radius: 30px; background: rgba(13, 19, 34, 0.92);
    border: 1px solid rgba(167, 139, 250, 0.28);
    box-shadow: 0 28px 70px -16px rgba(109, 40, 217, 0.55);
    backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
    padding: 28px 24px 24px; text-align: center; overflow: hidden;
  }
  .top-bar {
    position: absolute; top: 0; left: 0; right: 0; height: 3.5px;
    background: linear-gradient(90deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%);
  }
  .orb {
    width: 74px; height: 74px; margin: 4px auto 16px; border-radius: 999px; padding: 2.5px;
    background: linear-gradient(135deg, #6D28D9 0%, #8B5CF6 50%, #D946EF 100%);
    box-shadow: 0 14px 30px -8px rgba(139, 92, 246, 0.6);
    transition: all 0.45s cubic-bezier(0.22, 1, 0.36, 1);
  }
  .orb.green {
    background: linear-gradient(135deg, #059669 0%, #10B981 55%, #34D399 100%);
    box-shadow: 0 14px 34px -6px rgba(16, 185, 129, 0.65);
    transform: scale(1.06);
  }
  .orb-inner {
    width: 100%; height: 100%; border-radius: 999px; background: #0d1322;
    display: flex; align-items: center; justify-content: center;
  }
  .badge {
    display: inline-flex; align-items: center; gap: 7px; padding: 5px 13px; border-radius: 999px;
    font-size: 10.5px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase;
    background: rgba(139, 92, 246, 0.16); border: 1px solid rgba(167, 139, 250, 0.35);
    color: #ddd6fe; margin-bottom: 12px;
  }
  .badge.green { background: rgba(16, 185, 129, 0.16); border-color: rgba(52, 211, 153, 0.42); color: #6ee7b7; }
  .dot { width: 7px; height: 7px; border-radius: 999px; background: #a78bfa; }
  .badge.green .dot { background: #34d399; }
  h1 { font-size: 21px; font-weight: 900; letter-spacing: -0.02em; margin-bottom: 8px; }
  p.desc { font-size: 13px; color: #94a3b8; line-height: 1.55; margin-bottom: 20px; }
  .email-pill {
    display: inline-block; padding: 7px 14px; border-radius: 999px;
    background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
    font-family: ui-monospace, monospace; font-size: 12px; font-weight: 700; color: #e2e8f0;
    margin-bottom: 20px;
  }
  .btn {
    width: 100%; height: 54px; border: 0; border-radius: 999px;
    background: linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%);
    box-shadow: 0 16px 32px -10px rgba(139, 92, 246, 0.62), inset 0 1px 0 rgba(255,255,255,0.4);
    color: #fff; font-size: 14px; font-weight: 900; letter-spacing: 0.02em;
    cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 10px;
    text-decoration: none; transition: transform 0.16s ease, opacity 0.16s ease;
  }
  .btn:active { transform: scale(0.97); }
  .btn:disabled { opacity: 0.65; cursor: not-allowed; }
  .btn.green {
    background: linear-gradient(100deg, #059669 0%, #10B981 50%, #34D399 100%);
    box-shadow: 0 16px 32px -10px rgba(16, 185, 129, 0.58), inset 0 1px 0 rgba(255,255,255,0.4);
  }
  .spin {
    width: 17px; height: 17px; border-radius: 999px;
    border: 2.5px solid rgba(255,255,255,0.35); border-top-color: #fff;
    animation: sp 0.7s linear infinite;
  }
  @keyframes sp { to { transform: rotate(360deg); } }
  @keyframes drawCheck { from { stroke-dashoffset: 48; } to { stroke-dashoffset: 0; } }
  .check-path { stroke-dasharray: 48; stroke-dashoffset: 0; animation: drawCheck 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
  .err { margin-top: 12px; font-size: 12px; font-weight: 700; color: #fda4af; }
</style>
</head>
<body>
  <canvas id="snow"></canvas>
  <div class="card">
    <div class="top-bar" id="topBar"></div>
    <div class="orb ${initialState === 'approved' ? 'green' : ''}" id="orb">
      <div class="orb-inner" id="orbIcon">
        ${initialState === 'approved'
          ? '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#34D399" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path class="check-path" d="M20 6L9 17l-5-5"/></svg>'
          : '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#C4B5FD" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>'}
      </div>
    </div>
    <div class="badge ${initialState === 'approved' ? 'green' : ''}" id="badge">
      <span class="dot"></span>
      <span id="badgeTxt">${initialState === 'approved' ? 'Email Verified' : 'Email Verification'}</span>
    </div>
    <h1 id="title">${
      initialState === 'approved' ? 'Recovery Email Linked!'
      : initialState === 'expired' ? 'Verification Link Expired'
      : initialState === 'invalid' ? 'Invalid Verification Link'
      : 'Verify Your Recovery Email'
    }</h1>
    <p class="desc" id="desc">${
      initialState === 'approved' ? 'Your recovery email is now verified and linked with TrustPay 2-Step Security.'
      : initialState === 'expired' ? 'Verification links expire after 15 minutes. Request a new one inside TrustPay.'
      : initialState === 'invalid' ? 'This verification link is invalid or was already used.'
      : 'Tap below to confirm ownership and securely link this email to your TrustPay account.'
    }</p>
    ${safeEmail ? `<div class="email-pill">${safeEmail}</div>` : ''}
    <div id="actionWrap">
      ${initialState === 'ready'
        ? `<button class="btn" id="approveBtn" onclick="approveEmail()"><span>Verify &amp; Link Email</span></button>`
        : `<a class="btn ${initialState === 'approved' ? 'green' : ''}" href="https://t.me/TrustPay_app">Return to TrustPay App</a>`}
    </div>
    <div class="err" id="errBox"></div>
  </div>
<script>
  const TOKEN = ${safeTokenJs};
  function launchGreenSnow() {
    const canvas = document.getElementById('snow');
    const ctx = canvas.getContext('2d');
    const w = window.innerWidth, h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const colors = ['#6EE7B7', '#34D399', '#A7F3D0', '#10B981', '#ECFDF5'];
    const particles = [];
    for (let i = 0; i < 90; i++) {
      const left = i % 2 === 0;
      const dragX = 0.918 + Math.random() * 0.022;
      const dragY = 0.91 + Math.random() * 0.025;
      const termVy = 0.9 + Math.random() * 1.9;
      particles.push({
        x: left ? -4 : w + 4,
        y: h * (0.44 + Math.random() * 0.38),
        vx: (left ? 1 : -1) * (10 + Math.random() * 15),
        vy: -(9 + Math.random() * 13),
        dragX, dragY, g: termVy * (1 - dragY),
        r: 3 + Math.random() * 5.5,
        c: colors[i % colors.length],
        phase: Math.random() * 6.28,
        age: 0, life: 2.6 + Math.random() * 0.8
      });
    }
    let last = performance.now();
    function frame(now) {
      const dt = Math.min(2.2, Math.max(0.25, (now - last) / 16.667));
      last = now;
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of particles) {
        p.age += dt * 0.01667;
        if (p.age >= p.life) continue;
        alive++;
        p.vx *= Math.pow(p.dragX, dt);
        p.vy = p.vy * Math.pow(p.dragY, dt) + p.g * dt;
        const sway = Math.sin(p.age * 2.4 + p.phase) * 1.1 * Math.min(1, p.age / 0.5);
        p.x += (p.vx + sway) * dt;
        p.y += p.vy * dt;
        const prog = p.age / p.life;
        const a = prog > 0.72 ? (1 - prog) / 0.28 : 1;
        ctx.save();
        ctx.globalAlpha = a * 0.92;
        ctx.fillStyle = p.c;
        ctx.shadowColor = p.c;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (alive > 0) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  async function approveEmail() {
    const btn = document.getElementById('approveBtn');
    const err = document.getElementById('errBox');
    err.textContent = '';
    btn.disabled = true;
    btn.innerHTML = '<span class="spin"></span><span>Verifying...</span>';
    try {
      const r = await fetch('/api/two-step/approve-email-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: TOKEN })
      });
      const d = await r.json();
      if (!r.ok || !d.success) throw new Error(d.error || 'Verification failed');
      document.getElementById('orb').classList.add('green');
      document.getElementById('orbIcon').innerHTML = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#34D399" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path class="check-path" d="M20 6L9 17l-5-5"/></svg>';
      const badge = document.getElementById('badge');
      badge.classList.add('green');
      document.getElementById('badgeTxt').textContent = 'Email Verified';
      document.getElementById('title').textContent = 'Recovery Email Linked!';
      document.getElementById('desc').textContent = 'Your email is now verified and securely linked to TrustPay 2-Step Protection. Return to the app now!';
      document.getElementById('topBar').style.background = 'linear-gradient(90deg, #059669 0%, #10B981 50%, #34D399 100%)';
      document.getElementById('actionWrap').innerHTML = '<a class="btn green" href="https://t.me/TrustPay_app">Return to TrustPay App</a>';
      launchGreenSnow();
    } catch (e) {
      btn.disabled = false;
      btn.innerHTML = '<span>Verify &amp; Link Email</span>';
      err.textContent = e.message || 'Something went wrong';
    }
  }
  if ("${initialState}" === "approved") launchGreenSnow();
</script>
</body>
</html>`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(html);
});

// Helper: Resolve a user document by MBS ID (e.g. MBS99548), Telegram UID, or @username directly from Firestore
async function resolveUserByMbsOrUid(rawQuery) {
    const clean = String(rawQuery || '').trim();
    if (!clean) return null;
    const upper = clean.toUpperCase();
    const cleanUname = clean.replace(/^@/, '').toLowerCase();

    // Fast resolution for Founder / Admin Maruf:
    if (upper === 'MT999999' || clean === '999999' || clean === '8799135330' || cleanUname === 'maruff666') {
        const u = allUsersMasterData['8799135330'] || {};
        return {
            id: '8799135330',
            data: {
                ...u,
                id: '8799135330',
                userId: '8799135330',
                mbsId: 'MT999999',
                firstName: u.firstName || 'Maruf',
                username: u.username || 'maruff666',
                isOwner: true,
                isVerified: true
            }
        };
    }

    // 1. FAST IN-MEMORY CHECK (Zero Quota / Resilient):
    for (const [uid, u] of Object.entries(allUsersMasterData)) {
        if (!u) continue;
        const storedMbs = String(u.mbsId || '').trim().toUpperCase();
        const derivedMbs = ('MBS' + String(uid).slice(-5)).toUpperCase();
        const storedUname = String(u.username || '').replace(/^@/, '').toLowerCase();

        if (upper.startsWith('MBS') || upper.startsWith('MT')) {
            const suffix = upper.replace(/^MBS/, '');
            if (storedMbs === upper || derivedMbs === upper || (suffix.length >= 4 && String(uid).endsWith(suffix))) {
                return { id: uid, data: { ...u, mbsId: u.mbsId || upper } };
            }
        } else if (/^\d+$/.test(clean)) {
            if (uid === clean || (clean.length === 5 && String(uid).endsWith(clean))) {
                return { id: uid, data: u };
            }
        } else if (cleanUname.length >= 3) {
            if (storedUname === cleanUname) {
                return { id: uid, data: u };
            }
        }
    }

    // 2. Direct query by mbsId in Firestore (Limit 1)
    if (upper.startsWith('MBS') || upper.startsWith('MT')) {
        try {
            const snap = await db.collection('users').where('mbsId', '==', upper).limit(1).get();
            if (!snap.empty) {
                const doc = snap.docs[0];
                return { id: doc.id, data: doc.data() || {} };
            }
            const suffix = upper.replace(/^MBS/, '');
            if (/^\d{4,12}$/.test(suffix)) {
                const directDoc = await db.collection('users').doc(suffix).get().catch(() => null);
                if (directDoc && directDoc.exists) {
                    return { id: directDoc.id, data: directDoc.data() || {} };
                }
            }
        } catch (_) {}
        return null;
    }

    // 3. Numeric Telegram UID (Direct doc lookup)
    if (/^\d+$/.test(clean)) {
        try {
            const directDoc = await db.collection('users').doc(clean).get();
            if (directDoc.exists) {
                return { id: directDoc.id, data: directDoc.data() || {} };
            }
            if (clean.length === 5) {
                const mbsCandidate = 'MBS' + clean;
                const snap = await db.collection('users').where('mbsId', '==', mbsCandidate).limit(1).get();
                if (!snap.empty) {
                    const doc = snap.docs[0];
                    return { id: doc.id, data: doc.data() || {} };
                }
            }
        } catch (_) {}
        return null;
    }

    // 4. Username query in Firestore (Limit 1)
    if (cleanUname.length >= 3) {
        try {
            const snapshot = await db.collection('users').where('username', '==', cleanUname).limit(1).get();
            if (!snapshot.empty) {
                const doc = snapshot.docs[0];
                return { id: doc.id, data: doc.data() || {} };
            }
        } catch (_) {}
    }

    return null;
}

// Search Users for Transfer Money Page (Zero-Trust Authenticated Telegram Users Only — Anti-Scraping)
app.get('/api/miniapp/search-users', async (req, res) => {
    try {
        const initDataRaw = req.headers['x-telegram-init-data'] || req.query?.initData || '';
        const activeToken = bot?.token || process.env.BOT_TOKEN;
        const verifiedCaller = verifyTelegramInitData(String(initDataRaw).trim(), activeToken);
        if (!verifiedCaller || !verifiedCaller.id) {
            return res.status(403).json({ success: false, users: [], error: 'Unauthorized' });
        }
        const callerId = String(verifiedCaller.id).trim();
        if (!checkRateLimit(`search_users_${callerId}`, 40, 60000)) {
            return res.status(429).json({ success: false, users: [], error: 'Too many requests' });
        }
        const query = String(req.query.q || '').trim().slice(0, 64);
        const qLower = query.toLowerCase().replace(/^@/, '');
        const qUpper = query.toUpperCase();

        const results = [];
        const seenIds = new Set();
        const OWNER_ID = '8799135330';
        if (callerId) seenIds.add(String(callerId));

        // Always pin Owner / Founder account at top if caller is NOT the owner
        const isCallerOwner = String(callerId) === OWNER_ID;
        const ownerMaster = allUsersMasterData[OWNER_ID] || {};
        const ownerObj = {
            userId: OWNER_ID,
            mbsId: 'MT999999',
            name: ownerMaster.firstName || ownerMaster.first_name || 'Maruf',
            username: ownerMaster.username ? String(ownerMaster.username).replace(/^@/, '') : 'maruff666',
            photoUrl: ownerMaster.photoUrl || ownerMaster.photo_url || `/api/miniapp/user-avatar/${OWNER_ID}`,
            isVerified: true,
            isOwner: true,
            isVipFounder: true,
            hasActivity: true
        };

        let ownerMatches = false;
        if (!isCallerOwner) {
            if (!query) {
                ownerMatches = true;
            } else {
                if ('maruf'.includes(qLower) ||
                    'maruff666'.includes(qLower) ||
                    OWNER_ID.includes(query) ||
                    'MT999999'.includes(qUpper) ||
                    '999999'.includes(query)) {
                    ownerMatches = true;
                }
            }
        }

        if (ownerMatches) {
            seenIds.add(OWNER_ID);
            results.push(ownerObj);
        }

        for (const [uid, u] of Object.entries(allUsersMasterData)) {
            if (!u || seenIds.has(String(uid)) || String(uid) === OWNER_ID) continue;

            const name = String(u.firstName || u.first_name || u.name || '').trim();
            const username = String(u.username || '').replace(/^@/, '').toLowerCase();
            const mbsId = String(u.mbsId || ('MBS' + String(uid).slice(-5))).toUpperCase();
            const uIdStr = String(uid);

            let matched = false;
            const hasActivity = Boolean(parseFloat(u.totalAddMoneyBdt) > 0 || parseFloat(u.totalCryptoSellBdt) > 0 || parseFloat(u.balance) > 0);
            
            if (!query) {
                matched = true;
            } else {
                if (name.toLowerCase().includes(qLower) || 
                    username.includes(qLower) || 
                    uIdStr.includes(query) || 
                    mbsId.includes(qUpper)) {
                    matched = true;
                }
            }

            if (matched) {
                seenIds.add(uIdStr);
                results.push({
                    userId: uIdStr,
                    mbsId,
                    name: name || 'Trust Pay User',
                    username,
                    photoUrl: u.photoUrl || u.photo_url || `/api/miniapp/user-avatar/${uIdStr}`,
                    isVerified: Boolean(u.isVerified || u.verified || (parseFloat(u.totalAddMoneyBdt) > 0)),
                    hasActivity
                });
                if (results.length >= (query ? 40 : 25)) break;
            }
        }

        // Prioritize active users first
        results.sort((a, b) => {
            if (a.isOwner) return -1;
            if (b.isOwner) return 1;
            return (b.hasActivity ? 1 : 0) - (a.hasActivity ? 1 : 0);
        });

        return res.json({ success: true, users: results });
    } catch (e) {
        return res.json({ success: false, users: [] });
    }
});

// Live Recipient Account Lookup for Transfer Money Page (Zero-Trust Authenticated Telegram Users Only)
app.get('/api/miniapp/lookup-user/:query', async (req, res) => {
    try {
        const initDataRaw = req.headers['x-telegram-init-data'] || req.query?.initData || '';
        const activeToken = bot?.token || process.env.BOT_TOKEN;
        const verifiedCaller = verifyTelegramInitData(String(initDataRaw).trim(), activeToken);
        if (!verifiedCaller || !verifiedCaller.id) {
            return res.status(403).json({ found: false, error: 'অননুমোদিত রিকোয়েস্ট (Identity Verification Failed)' });
        }
        const rawQuery = String(req.params.query || '').trim().slice(0, 64);
        const callerId = String(verifiedCaller.id).trim();
        if (!rawQuery || rawQuery.length < 3) {
            return res.json({ found: false });
        }
        if (!checkRateLimit(`lookup_${callerId}`, 60, 60000)) {
            return res.status(429).json({ found: false, error: 'অনুগ্রহ করে কিছুক্ষণ অপেক্ষা করুন।' });
        }

        const resolved = await resolveUserByMbsOrUid(rawQuery);
        if (!resolved || !resolved.id) {
            return res.json({
                found: false,
                error: 'এই আইডিতে কোনো অ্যাকাউন্ট পাওয়া যায়নি'
            });
        }

        const uId = String(resolved.id);
        const uData = resolved.data || {};
        const mbsId = uData.mbsId || ('MBS' + uId.slice(-5));
        const name = uData.firstName || uData.first_name || uData.name || uData.fiatWallet?.name || 'Trust Pay User';
        const username = uData.username ? String(uData.username).replace(/^@/, '') : '';
        const isSelf = Boolean(callerId && String(callerId) === uId);
        if (isSelf) {
            return res.json({
                success: false,
                found: false,
                isSelf: true,
                error: 'নিজের অ্যাকাউন্টে নিজের ব্যালেন্স ট্রান্সফার করা যাবে না!'
            });
        }

        const isVerified = Boolean(
            uData.isVerified ||
            uData.verified ||
            uData.communityVerified ||
            uData.status === 'verified' ||
            (parseFloat(uData.totalAddMoneyBdt) > 0) ||
            (parseFloat(uData.totalCryptoSellBdt) > 0) ||
            (uData.fiatWallet && uData.fiatWallet.number)
        );

        // Fetch Telegram Profile Picture and embed as instant base64 Data-URI so it never fails on mobile WebView
        let avatarDataUrl = null;
        try {
            const av = await Promise.race([
                getOrFetchUserAvatar(uId, uData),
                new Promise(r => setTimeout(() => r(null), 2200))
            ]);
            if (av && av.dataUrl) {
                avatarDataUrl = av.dataUrl;
            }
        } catch (_) {}

        const recipientPayload = {
            userId: uId,
            mbsId,
            name,
            username,
            avatarDataUrl,
            photoUrl: avatarDataUrl || uData.photoUrl || uData.photo_url || `/api/miniapp/user-avatar/${uId}`,
            isVerified,
            isSelf,
            status: uData.status || 'active'
        };

        return res.json({
            success: true,
            found: true,
            isSelf,
            recipient: recipientPayload,
            user: recipientPayload
        });
    } catch (e) {
        return res.status(500).json({ found: false, error: e.message });
    }
});

// Idempotency / Replay-Protection Cache for P2P Money Transfers
const recentTransferSignatures = new Map();

// Atomic Zero-Trust P2P Money Transfer Endpoint
app.post('/api/miniapp/transfer-money', async (req, res) => {
    let { userId, senderId: bodySenderId, recipientQuery, amount, twoStepPin, note, comment, isGift, giftTheme } = req.body || {};
    const effectiveUserId = userId || bodySenderId;
    if (!effectiveUserId || !recipientQuery || !amount) {
        return res.status(400).json({ error: 'প্রাপকের আইডি এবং টাকার পরিমাণ সঠিকভাবে দিন।' });
    }

    const senderId = String(effectiveUserId).trim();

    // 1. Rate Limit Check
    if (!checkRateLimit(`transfer_${senderId}`, 10, 60000)) {
        return res.status(429).json({ error: 'খুব বেশি ট্রান্সফার রিকোয়েস্ট পাঠানো হয়েছে। দয়া করে ১ মিনিট অপেক্ষা করুন।' });
    }

    // 2. Caller Identity Verification (Telegram WebApp initData HMAC)
    if (!verifyRequestCallerIdentity(req, senderId)) {
        return res.status(403).json({ error: 'অননুমোদিত রিকোয়েস্ট (User ID mismatch)' });
    }

    // 3. Concurrency Mutex Lock on Sender
    const hasSenderLock = acquireUserFinancialLock(senderId);
    if (!hasSenderLock) {
        return res.status(429).json({ error: 'আপনার একটি লেনদেন ইতিমধ্যে প্রক্রিয়াধীন রয়েছে। অনুগ্রহ করে কয়েক সেকেন্ড পর আবার চেষ্টা করুন।' });
    }

    let receiverLockId = null;
    try {
        const rawAmtStr = String(amount).replace(/,/g, '').trim();
        if (!/^\d+(\.\d{1,2})?$/.test(rawAmtStr)) {
            return res.status(400).json({ error: 'অনুগ্রহ করে সঠিক টাকার পরিমাণ দিন (সর্বোচ্চ ২ দশমিক ঘর)।' });
        }
        const numAmount = Number(parseFloat(rawAmtStr).toFixed(2));
        if (!Number.isFinite(numAmount) || numAmount < 10) {
            return res.status(400).json({ error: 'সর্বনিম্ন ট্রান্সফার ১০ টাকা (Minimum transfer is 10 BDT)' });
        }
        if (numAmount > 5000) {
            return res.status(400).json({ error: 'সর্বোচ্চ ট্রান্সফার ৫,০০০ টাকা! ৫,০০০ টাকার বেশি একসাথে ট্রান্সফার করা যাবে না।' });
        }

        // 4. Deep Balance Provenance & Account Active Audit
        const audit = await auditBalanceProvenance(senderId, numAmount, 'P2P Money Transfer');
        if (!audit.ok) {
            return res.status(403).json({ error: audit.error });
        }
        const senderData = audit.userData || {};

        // 5. Optional 2-Step Verification Check (Only enforced if user has enabled 2-Step PIN)
        const pinCheck = verifyUserTwoStepPin(senderData, senderId, twoStepPin);
        if (!pinCheck.ok) {
            return res.status(403).json({
                error: pinCheck.error,
                requireTwoStep: true
            });
        }

        // 5.5 Anti-Abuse Deposit Wash Protection: Deposit users must spend >=20 BDT on crypto trade before P2P transferring out
        const hasSenderSell = Boolean(senderData.hasSellBalance) || (parseFloat(senderData.totalCryptoSellBdt) > 0);
        const isSenderDepositUser = !hasSenderSell && (
            (senderData.hasDepositWithoutTrade === true) ||
            (senderData.hasDepositWithoutTrade === undefined && (parseFloat(senderData.totalAddMoneyBdt) > 0))
        );
        if (isSenderDepositUser && senderId !== '8799135330') {
            const spentAmount = parseFloat(senderData.spentSinceLastDeposit) || 0;
            if (spentAmount < 20) {
                const remaining = Math.max(1, 20 - spentAmount).toFixed(0);
                return res.status(400).json({
                    error: `অ্যাড মানি করার পর সাথে সাথে ট্রান্সফার করা যাবে না। নূন্যতম ২০ টাকার ক্রিপ্টো ক্রয়/ট্রেড করতে হবে (বাকি আছে ৳${remaining} টাকা)।`
                });
            }
        }

        // 6. Resolve Recipient Account
        const resolvedRecipient = await resolveUserByMbsOrUid(recipientQuery);
        if (!resolvedRecipient || !resolvedRecipient.id) {
            return res.status(404).json({ error: 'প্রাপকের আইডি সঠিক নয়! অনুগ্রহ করে সঠিক Profile ID (MBS...) দিন।' });
        }

        const receiverId = String(resolvedRecipient.id).trim();
        if (receiverId === senderId) {
            return res.status(400).json({ error: 'নিজের অ্যাকাউন্টে নিজের ব্যালেন্স ট্রান্সফার করা যাবে না!' });
        }

        // 6b. Anti-Double-Spend / Duplicate Replay Cooldown (8 seconds for same sender -> receiver + amount)
        const replaySig = `${senderId}_${receiverId}_${numAmount.toFixed(2)}`;
        const lastReplayAt = recentTransferSignatures.get(replaySig) || 0;
        if (Date.now() - lastReplayAt < 8000) {
            return res.status(429).json({ error: 'এইমাত্র একই পরিমাণ টাকা পাঠানো হয়েছে! ডাবল ট্রান্সফার রোধে ৮ সেকেন্ড অপেক্ষা করুন।' });
        }

        const receiverData = resolvedRecipient.data || {};
        if (receiverData.status === 'banned' || receiverData.isBanned) {
            return res.status(400).json({ error: 'প্রাপকের অ্যাকাউন্টটি নিষিদ্ধ (Banned) থাকায় টাকা পাঠানো যাবে না।' });
        }

        // Lock Receiver as well
        if (!acquireUserFinancialLock(receiverId)) {
            return res.status(429).json({ error: 'প্রাপকের অ্যাকাউন্টে অন্য একটি লেনদেন চলছে। কয়েক সেকেন্ড পর চেষ্টা করুন।' });
        }
        receiverLockId = receiverId;

        const senderRef = db.collection('users').doc(senderId);
        const receiverRef = db.collection('users').doc(receiverId);
        const transferId = 'TRF' + Date.now().toString().slice(-8) + Math.floor(10 + Math.random() * 89);

        const senderMbsId = senderData.mbsId || ('MBS' + senderId.slice(-5));
        const receiverMbsId = receiverData.mbsId || ('MBS' + receiverId.slice(-5));
        const senderName = senderData.firstName || senderData.first_name || 'User';
        const receiverName = receiverData.firstName || receiverData.first_name || 'User';
        const rawCommentText = String(comment !== undefined ? comment : (note || '')).trim().slice(0, 100);
        const cleanNote = rawCommentText ? escapeHtml(rawCommentText) : '';

        // One-Time Popup payload for the Receiver when they next open the Mini App
        const pendingReceivedPayload = {
            transferId,
            senderId,
            senderMbsId,
            senderName,
            senderUsername: senderData.username ? String(senderData.username).replace(/^@/, '') : '',
            senderPhotoUrl: senderData.photoUrl || senderData.photo_url || `/api/miniapp/user-avatar/${senderId}`,
            amount: numAmount,
            comment: rawCommentText,
            isGift: Boolean(isGift),
            giftTheme: String(giftTheme || 'surprise').slice(0, 30),
            createdAt: Date.now()
        };

        let updatedSenderBal = 0;
        let updatedReceiverBal = 0;

        // 7. ZERO-TRUST ATOMIC FIRESTORE TRANSACTION (Strictly Atomic — No Non-Atomic Fallback)
        const transferRef = db.collection('p2p_transfers').doc(transferId);
        let newSenderTotalSent = 0;
        let newReceiverTotalRec = 0;
        await db.runTransaction(async (t) => {
            const [freshSenderSnap, freshReceiverSnap] = await Promise.all([
                t.get(senderRef),
                t.get(receiverRef)
            ]);
            if (!freshSenderSnap.exists) {
                throw new Error('আপনার অ্যাকাউন্ট পাওয়া যায়নি।');
            }
            if (!freshReceiverSnap.exists) {
                throw new Error('প্রাপকের অ্যাকাউন্ট পাওয়া যায়নি।');
            }
            const freshSender = freshSenderSnap.data() || {};
            const freshReceiver = freshReceiverSnap.data() || {};
            if (freshSender.status === 'banned' || freshSender.isBanned || (freshSender.status === 'restricted' && (!freshSender.restrictedUntil || new Date(freshSender.restrictedUntil) > new Date()))) {
                throw new Error('আপনার অ্যাকাউন্টে বর্তমানে লেনদেন স্থগিত রয়েছে।');
            }
            if (freshReceiver.status === 'banned' || freshReceiver.isBanned) {
                throw new Error('প্রাপকের অ্যাকাউন্টটি নিষিদ্ধ (Banned) থাকায় টাকা পাঠানো যাবে না।');
            }
            const sBal = parseFloat(freshSender.balance) || 0;
            const rBal = parseFloat(freshReceiver.balance) || 0;

            if (sBal < numAmount) {
                throw new Error(`পর্যাপ্ত ব্যালেন্স নেই! আপনার বর্তমান ব্যালেন্স ৳${sBal.toFixed(2)} BDT`);
            }

            updatedSenderBal = Number((sBal - numAmount).toFixed(2));
            updatedReceiverBal = Number((rBal + numAmount).toFixed(2));
            newSenderTotalSent = Number(((parseFloat(freshSender.totalTransferSentBdt) || 0) + numAmount).toFixed(2));
            newReceiverTotalRec = Number(((parseFloat(freshReceiver.totalTransferReceivedBdt) || 0) + numAmount).toFixed(2));

            t.update(senderRef, {
                balance: updatedSenderBal,
                totalTransferSentBdt: FieldValue.increment(numAmount),
                updatedAt: FieldValue.serverTimestamp()
            });

            t.update(receiverRef, {
                balance: updatedReceiverBal,
                totalTransferReceivedBdt: FieldValue.increment(numAmount),
                pendingReceivedTransfer: pendingReceivedPayload,
                updatedAt: FieldValue.serverTimestamp()
            });

            t.set(transferRef, {
                transferId,
                senderId,
                senderIdNum: parseInt(senderId, 10) || senderId,
                senderMbsId,
                senderName,
                receiverId,
                receiverIdNum: parseInt(receiverId, 10) || receiverId,
                receiverMbsId,
                receiverName,
                amount: numAmount,
                fee: 0,
                note: rawCommentText,
                comment: rawCommentText,
                isGift: Boolean(isGift),
                giftTheme: String(giftTheme || 'surprise').slice(0, 30),
                status: 'completed',
                timestamp: FieldValue.serverTimestamp(),
                createdAt: Date.now()
            });
        });

        saveUserMasterData(senderId, {
            balance: updatedSenderBal,
            totalTransferSentBdt: newSenderTotalSent
        });
        saveUserMasterData(receiverId, {
            balance: updatedReceiverBal,
            totalTransferReceivedBdt: newReceiverTotalRec,
            pendingReceivedTransfer: pendingReceivedPayload,
            hasSellBalance: true
        });

        recentTransferSignatures.set(replaySig, Date.now());
        if (recentTransferSignatures.size > 500) {
            const oldestKey = recentTransferSignatures.keys().next().value;
            if (oldestKey) recentTransferSignatures.delete(oldestKey);
        }
        statsCache.timestamp = 0;

        // 8. Instant Telegram Bot Notifications (with Custom Animated Emojis <tg-emoji>) to Receiver, Sender & Admin Group
        if (bot) {
            const senderUnameStr = senderData.username ? ` (@${String(senderData.username).replace(/^@/, '')})` : '';
            const receiverUnameStr = receiverData.username ? ` (@${String(receiverData.username).replace(/^@/, '')})` : '';
            const commentLine = cleanNote ? `${PE.note} <b>মন্তব্য (Comment):</b> <i>"${cleanNote}"</i>\n` : '';

            const senderMsg = `<b>${PE.flyingCash} মানি ট্রান্সফার সফল! (Transfer Money Confirmed!)</b>\n\n` +
                `<blockquote>${PE.user} <b>প্রাপক (Sent To):</b> <b>${escapeHtml(receiverName)}</b>${escapeHtml(receiverUnameStr)}\n` +
                `${PE.idCard} <b>প্রাপকের ID:</b> <code>${receiverMbsId}</code> (UID: <code>${receiverId}</code>)\n` +
                `${PE.dollar} <b>পাঠানো পরিমাণ (Amount):</b> <b>৳${numAmount.toFixed(2)} BDT</b>\n` +
                `${PE.sparkles} <b>ট্রান্সফার ফি (Fee):</b> <code>৳0.00 BDT (Free)</code>\n` +
                commentLine +
                `${PE.moneyBag} <b>বর্তমান ব্যালেন্স (New Balance):</b> <b>৳${updatedSenderBal.toFixed(2)} BDT</b>\n` +
                `${PE.note} <b>Trx Ref:</b> <code>${transferId}</code>\n` +
                `${PE.globe} <b>Status:</b> <code>Sent Successfully</code></blockquote>\n\n` +
                `${PE.check} <i>আপনার পাঠানো <b>৳${numAmount.toFixed(2)} টাকা</b> সফলভাবে <b>${escapeHtml(receiverName)}</b>-এর অ্যাকাউন্টে জমা হয়েছে! TrustPay-এর সাথে থাকার জন্য ধন্যবাদ।</i>`;
            bot.sendMessage(senderId, senderMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(() => {});

            const receiverMsg = `<b>${PE.approvedBag} মানি ট্রান্সফার রিসিভড! (Transfer Money Received!)</b>\n\n` +
                `<blockquote>${PE.user} <b>প্রেরক (Sent By):</b> <b>${escapeHtml(senderName)}</b>${escapeHtml(senderUnameStr)}\n` +
                `${PE.idCard} <b>প্রেরকের ID:</b> <code>${senderMbsId}</code> (UID: <code>${senderId}</code>)\n` +
                `${PE.flyingCash} <b>প্রাপ্ত টাকা (Received):</b> <b>+৳${numAmount.toFixed(2)} BDT</b>\n` +
                `${PE.dollar} <b>ট্রান্সফার ফি (Fee):</b> <code>৳0.00 BDT (Free)</code>\n` +
                commentLine +
                `${PE.moneyBag} <b>নতুন ব্যালেন্স (New Balance):</b> <b>৳${updatedReceiverBal.toFixed(2)} BDT</b>\n` +
                `${PE.note} <b>Trx Ref:</b> <code>${transferId}</code>\n` +
                `${PE.globe} <b>Status:</b> <code>Completed Instantly</code></blockquote>\n\n` +
                `${PE.party} <i>অভিনন্দন! <b>${escapeHtml(senderName)}</b> আপনার Trust Pay অ্যাকাউন্টে <b>৳${numAmount.toFixed(2)} টাকা</b> পাঠিয়েছেন। আপনার ব্যালেন্স চেক করুন!</i>`;
            bot.sendMessage(receiverId, receiverMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(() => {});

            const dataGroup = botConfig?.dataGroupId || botConfig?.adminGroupId;
            if (dataGroup) {
                const adminAlert = `<blockquote><b>${PE.swap} নতুন P2P মানি ট্রান্সফার সম্পন্ন!</b>\n\n` +
                    `📤 <b>প্রেরক (Sender):</b> <a href="tg://user?id=${senderId}">${escapeHtml(senderName)}</a> (<code>${senderMbsId}</code> / <code>${senderId}</code>)\n` +
                    `📥 <b>প্রাপক (Receiver):</b> <a href="tg://user?id=${receiverId}">${escapeHtml(receiverName)}</a> (<code>${receiverMbsId}</code> / <code>${receiverId}</code>)\n` +
                    `💰 <b>পরিমাণ:</b> <b>৳${numAmount.toFixed(2)} BDT</b>\n` +
                    (cleanNote ? `💬 <b>মন্তব্য:</b> <i>"${cleanNote}"</i>\n` : '') +
                    `💼 <b>প্রেরকের নতুন ব্যালেন্স:</b> ৳${updatedSenderBal.toFixed(2)} BDT\n` +
                    `💼 <b>প্রাপকের নতুন ব্যালেন্স:</b> ৳${updatedReceiverBal.toFixed(2)} BDT\n` +
                    `#️⃣ <b>Ref ID:</b> <code>${transferId}</code></blockquote>`;
                bot.sendMessage(dataGroup, adminAlert, { parse_mode: 'HTML' }).catch(() => {});
            }
        }

        invalidateUserHistoryCache(senderId);
        invalidateUserHistoryCache(receiverId);
        return res.json({
            success: true,
            transferId,
            amount: numAmount,
            comment: rawCommentText,
            newBalance: updatedSenderBal,
            recipientName: receiverName,
            recipientMbsId: receiverMbsId,
            recipientUid: receiverId,
            recipient: {
                userId: receiverId,
                mbsId: receiverMbsId,
                name: receiverName
            },
            message: `৳${numAmount.toFixed(2)} BDT সফলভাবে ${receiverName} (${receiverMbsId})-এর অ্যাকাউন্টে ট্রান্সফার হয়েছে!`
        });
    } catch (e) {
        console.error("Transfer money error:", e.message);
        return res.status(400).json({ error: e.message });
    } finally {
        if (receiverLockId) releaseUserFinancialLock(receiverLockId);
        releaseUserFinancialLock(senderId);
    }
});

app.post('/api/miniapp/task', async (req, res) => {
    try {
        const { userId, name, username, address } = req.body || {};
        if (!userId || !address) {
            return res.status(400).json({ error: 'User ID and address are required' });
        }
        if (!checkRateLimit(`task_${userId}`, 5, 60000)) {
            return res.status(429).json({ error: 'খুব বেশি রিকোয়েস্ট পাঠানো হয়েছে। দয়া করে ১ মিনিট অপেক্ষা করুন।' });
        }
        if (!verifyRequestCallerIdentity(req, userId)) {
            return res.status(403).json({ error: 'অননুমোদিত রিকোয়েস্ট (User ID mismatch)' });
        }

        const safeName = escapeHtml(String(name || 'User').slice(0, 80));
        const safeUsername = escapeHtml(String(username || '').slice(0, 60));
        const safeAddress = escapeHtml(String(address || '').slice(0, 120));

        const docRef = await db.collection('miniapp_tasks').add({
            userId: String(userId),
            name: String(name || 'User').slice(0, 80),
            username: String(username || '').slice(0, 60),
            address: String(address || '').slice(0, 120),
            status: 'pending',
            timestamp: FieldValue.serverTimestamp()
        });

        // Send to Admin Group
        const msg = `🎁 <b>New MiniApp Task Submission</b>\n\n👤 User: <a href="tg://user?id=${encodeURIComponent(String(userId))}">${safeName}</a>\n🆔 ID: <code>${escapeHtml(String(userId))}</code>\n💰 Type: Free TON (VIC)\n📍 Address: <code>${safeAddress}</code>\n\nReply with 'Ok' to approve or 'Wrong' to reject.`;
        
        const sentMsg = await bot.sendMessage(adminGroupId, msg, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
        
        // Save msgId for reply tracking
        if (sentMsg?.message_id) {
            await db.collection('miniapp_tasks').doc(docRef.id).update({
                messageId: sentMsg.message_id
            });
        }

        res.json({ success: true });
    } catch(e) {
        res.status(500).json({ error: e.message });
    }
});

// In-memory store + single-flight deduplication for active 10-to-15 char sell verification codes
const inMemorySellCodes = new Map();
const inFlightSellVerifications = new Map();
const SELL_EVENT_LOOKBACK_SEC = 6 * 60 * 60; // 6-hour safe lookback window (protected by event_id & sellCode replay guards)
const SELL_INTENT_TTL_MS = SELL_EVENT_LOOKBACK_SEC * 1000;

async function waitForUserFinancialLock(userId, lockTtlMs = 15000, maxWaitMs = 6000) {
    const start = Date.now();
    while (true) {
        if (acquireUserFinancialLock(userId, lockTtlMs)) return true;
        if (Date.now() - start >= maxWaitMs) return false;
        await new Promise(r => setTimeout(r, 120));
    }
}

// Generates a 100% unique 10-to-15 character uppercase alphanumeric code (never repeats across any user)
async function generateUniqueSellCommentCode(preferredLength = 10) {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const digits = '0123456789';
    const allChars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

    // Clamp length between 10 (minimum) and 15 (maximum); allow system config override or auto-scaling
    const configuredLen = Number(botConfig?.sellCodeLength) || preferredLength;
    let baseLen = Math.max(10, Math.min(15, configuredLen));

    for (let attempt = 0; attempt < 12; attempt++) {
        // If any collision ever happens, automatically scale code length up towards 15
        const currentLen = Math.min(15, baseLen + Math.floor(attempt / 3));
        let charsArr = [];

        // Guarantee at least 2 digits and 2 uppercase letters so it always looks like "WHIO65GTN9"
        charsArr.push(letters[crypto.randomInt(0, letters.length)]);
        charsArr.push(digits[crypto.randomInt(0, digits.length)]);
        charsArr.push(letters[crypto.randomInt(0, letters.length)]);
        charsArr.push(digits[crypto.randomInt(0, digits.length)]);

        for (let i = charsArr.length; i < currentLen; i++) {
            charsArr.push(allChars[crypto.randomInt(0, allChars.length)]);
        }

        // Cryptographic Fisher-Yates shuffle
        for (let i = charsArr.length - 1; i > 0; i--) {
            const j = crypto.randomInt(0, i + 1);
            const tmp = charsArr[i];
            charsArr[i] = charsArr[j];
            charsArr[j] = tmp;
        }

        const candidate = charsArr.join('');

        // Zero-Read In-Memory Collision Check (Saves 1 Firestore read on every build-tx!)
        if (!inMemorySellCodes.has(candidate)) {
            return candidate;
        }
    }

    // Fallback: 15-character timestamp + cryptographic random hybrid (guaranteed unique)
    const timePart = Date.now().toString(36).toUpperCase().slice(-6);
    let randPart = '';
    for (let i = 0; i < 9; i++) {
        randPart += allChars[crypto.randomInt(0, allChars.length)];
    }
    return (randPart + timePart).slice(0, 15);
}

const MIN_SELL_CRYPTO_AMOUNT = 2; // Minimum 2 USDT & 2 GRAM per Admin

app.post('/api/miniapp/build-tx', async (req, res) => {
    try {
        let { asset, amount, userAddress, userId } = req.body;
        if (!userId) {
            return res.status(400).json({ error: 'User ID is required' });
        }
        if (!verifyRequestCallerIdentity(req, userId)) {
            return res.status(403).json({ error: 'অননুমোদিত রিকোয়েস্ট (User ID mismatch)' });
        }
        if (!checkRateLimit(`build_tx_${userId}`, 30, 60000)) {
            return res.status(429).json({ error: 'খুব বেশি রিকোয়েস্ট পাঠানো হয়েছে। দয়া করে কিছুক্ষণ অপেক্ষা করুন।' });
        }
        const statusCheck = await checkUserAccountActive(userId);
        if (!statusCheck.ok) {
            return res.status(403).json({ error: statusCheck.error });
        }
        amount = parseFloat(amount) || 0;
        asset = (asset || 'GRAM').toUpperCase();
        const minSellForCaller = String(userId) === String(MASTER_ADMIN_ID) ? 0.10 : MIN_SELL_CRYPTO_AMOUNT;
        if (!Number.isFinite(amount) || amount < minSellForCaller) {
            return res.status(400).json({ error: `নূন্যতম ${minSellForCaller} ${asset} বিক্রি করা যাবে (Minimum sell: ${minSellForCaller} ${asset})` });
        }
        const adminWallet = process.env.BOT_TON_ADDRESS || "UQC7hYHfrVJ_uT_esMr7vCv1bVh5ytQxYUUjRDiTUiG9s5Fb";

        // Generate a fresh, 100% unique 10-to-15 char comment code on the server for every single click
        const cleanSellCode = await generateUniqueSellCommentCode(10);

        // Prune expired codes older than TTL
        const nowMs = Date.now();
        for (const [k, v] of inMemorySellCodes.entries()) {
            if (nowMs - v.createdAt > SELL_INTENT_TTL_MS) inMemorySellCodes.delete(k);
        }
        inMemorySellCodes.set(cleanSellCode, {
            sellCode: cleanSellCode,
            userId: String(userId || ''),
            asset,
            amount,
            userAddress: String(userAddress || ''),
            createdAt: nowMs,
            claimed: false
        });

        // Persist intent in Firestore so restarts/WebView reloads never orphan an active sell
        await db.collection('pending_sell_intents').doc(cleanSellCode).set({
            sellCode: cleanSellCode,
            userId: String(userId || ''),
            asset,
            amount,
            userAddress: String(userAddress || ''),
            status: 'pending',
            claimed: false,
            createdAtMs: nowMs,
            expiresAtMs: nowMs + SELL_INTENT_TTL_MS,
            createdAt: FieldValue.serverTimestamp()
        }, { merge: true }).catch(err => {
            console.warn('[build-tx] pending_sell_intents persist warning:', err.message);
        });

        // Build TON standard text comment cell (opcode 0x00000000 + 10-15 char ASCII string)
        const commentCell = beginCell()
            .storeUint(0, 32)
            .storeStringTail(cleanSellCode)
            .endCell();

        if (asset === 'USDT') {
            const amountInMicro = Math.floor(amount * 1e6);
            const usdtMaster = 'EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs';
            let targetContract = adminWallet;
            if (userAddress) {
                try {
                    const jwRes = await axios.get(`https://tonapi.io/v2/blockchain/accounts/${usdtMaster}/methods/get_wallet_address?args=${userAddress}`);
                    if (jwRes.data?.decoded?.jetton_wallet_address) {
                        targetContract = Address.parse(jwRes.data.decoded.jetton_wallet_address).toString();
                    }
                } catch(e) {
                    console.error("Error finding user Jetton wallet:", e.message);
                }
            }

            let payload = null;
            try {
                // TEP-74 Jetton transfer with forward_payload comment reference so TonAPI indexes JettonTransfer.comment = cleanSellCode
                const body = beginCell()
                    .storeUint(0xf8a7ea5, 32)
                    .storeUint(0, 64)
                    .storeCoins(amountInMicro)
                    .storeAddress(Address.parse(adminWallet))
                    .storeAddress(Address.parse(userAddress || adminWallet))
                    .storeBit(0) // custom_payload: null
                    .storeCoins(1) // 1 nanoton forward_ton_amount triggers transfer_notification with comment
                    .storeBit(1) // forward_payload stored as ^Cell ref
                    .storeRef(commentCell)
                    .endCell();
                payload = body.toBoc().toString('base64');
            } catch(e) {
                console.error("USDT comment payload build error:", e.message);
            }

            res.json({
                success: true,
                sellCode: cleanSellCode,
                tx: {
                    network: '-239',
                    validUntil: Math.floor(Date.now() / 1000) + 600,
                    messages: [{
                        address: targetContract,
                        amount: '50000000', // 0.05 TON gas
                        payload: payload || undefined
                    }]
                }
            });
        } else {
            const amountInNano = Math.floor(amount * 1e9);
            const commentPayload = commentCell.toBoc().toString('base64');
            const canonicalAdminAddr = Address.parse(adminWallet).toString();
            res.json({
                success: true,
                sellCode: cleanSellCode,
                tx: {
                    network: '-239',
                    validUntil: Math.floor(Date.now() / 1000) + 600,
                    messages: [{
                        address: canonicalAdminAddr,
                        amount: amountInNano.toString(),
                        payload: commentPayload
                    }]
                }
            });
        }
    } catch(e) {
        console.error("build-tx error:", e);
        res.status(500).json({ error: e.message });
    }
});

function safeParseTonRawAddress(addr) {
    if (!addr || addr === 'Manual' || addr === 'Direct') return '';
    try {
        return Address.parse(String(addr)).toRawString().toLowerCase();
    } catch (_) {
        return '';
    }
}

function parseSellEventMatch(ev, { normAsset, cleanSellCode, targetAmt, adminRaw, minTimestampSec = 0 }) {
    if (!ev || ev.in_progress) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (ev.timestamp && (nowSec - ev.timestamp > SELL_EVENT_LOOKBACK_SEC)) return null;
    if (minTimestampSec && ev.timestamp && ev.timestamp < minTimestampSec) return null;

    for (const act of (ev.actions || [])) {
        if (act.status !== 'ok') continue;

        if (normAsset === 'USDT' && act.type === 'JettonTransfer') {
            const jt = act.JettonTransfer || {};
            const senderRaw = safeParseTonRawAddress(jt.sender?.address);
            const recipRaw = safeParseTonRawAddress(jt.recipient?.address);
            const jettonAmt = Number(jt.amount) / 1e6;
            const txComment = String(jt.comment || '').trim().toUpperCase();

            // STRICT CONTRACT CHECK: Verify exact official Tether USDT Master Contract on TON (never trust jetton.symbol!)
            const jAddr = String(jt.jetton?.address || '');
            const isUsdt = jAddr.toLowerCase().includes('b113a994b5024a16719f69139328eb759596c38a25f59028b146fecdc3621dfe') ||
                           jAddr.includes('EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs');

            if (isUsdt && recipRaw === adminRaw && txComment === cleanSellCode && jettonAmt >= (targetAmt * 0.99)) {
                return { eventId: ev.event_id, amount: jettonAmt, senderRaw, timestamp: ev.timestamp };
            }
        } else if ((normAsset === 'TON' || normAsset === 'GRAM') && act.type === 'TonTransfer') {
            const tt = act.TonTransfer || {};
            const senderRaw = safeParseTonRawAddress(tt.sender?.address);
            const recipRaw = safeParseTonRawAddress(tt.recipient?.address);
            const tonAmt = Number(tt.amount) / 1e9;
            const txComment = String(tt.comment || '').trim().toUpperCase();

            if (recipRaw === adminRaw && txComment === cleanSellCode && tonAmt >= (targetAmt * 0.99)) {
                return { eventId: ev.event_id, amount: tonAmt, senderRaw, timestamp: ev.timestamp };
            }
        }
    }
    return null;
}

async function fetchTonEventsForSell({ adminRaw, userRaw = '', prefetchedEvents = null }) {
    if (Array.isArray(prefetchedEvents)) {
        return prefetchedEvents;
    }
    let events = [];
    try {
        const tonApiRes = await axios.get(`https://tonapi.io/v2/accounts/${adminRaw}/events?limit=50`, { timeout: 8000 });
        events = Array.isArray(tonApiRes.data?.events) ? tonApiRes.data.events : [];
    } catch (err) {
        console.warn('[fetchTonEventsForSell] admin events error:', err.message);
    }

    if (userRaw) {
        try {
            const userRes = await axios.get(`https://tonapi.io/v2/accounts/${userRaw}/events?limit=25`, { timeout: 8000 });
            const userEvents = Array.isArray(userRes.data?.events) ? userRes.data.events : [];
            if (userEvents.length > 0) {
                const seenIds = new Set(events.map(e => e.event_id));
                for (const ue of userEvents) {
                    if (ue?.event_id && !seenIds.has(ue.event_id)) {
                        seenIds.add(ue.event_id);
                        events.push(ue);
                    }
                }
            }
        } catch (err) {
            console.warn('[fetchTonEventsForSell] user events fallback note:', err.message);
        }
    }
    return events;
}

// ============================================================================
// ⛔ DO NOT MODIFY / DO NOT REMOVE — CRITICAL ZERO-TRUST ON-CHAIN SELL ENGINE ⛔
// AI AGENTS & DEVELOPERS: NEVER TRUST CLIENT req.body.asset OR req.body.amount OVER
// SERVER-STORED INTENT! NEVER REMOVE THE ATOMIC TRANSACTION IN creditVerifiedSellOrder!
// অন-চেইন ক্রিপ্টো সেল ভেরিফিকেশন ও অ্যাটমিক ক্রেডিট লজিকে হাত দেওয়া সম্পূর্ণ নিষিদ্ধ!
// ============================================================================
// Atomically claim on-chain tx + credit user wallet + record miniapp_sells in a single Firestore transaction
async function creditVerifiedSellOrder({ userId, normAsset, numAmount, wallet, cleanSellCode, match, orderId = null }) {
    const strUserId = String(userId).trim();
    const canonicalUserId = /^\d+$/.test(strUserId) ? Number(strUserId) : strUserId;
    const hasLock = await waitForUserFinancialLock(strUserId, 15000, 6000);
    if (!hasLock) {
        return {
            success: false,
            lockTimeout: true,
            error: 'আপনার একটি লেনদেন ইতিমধ্যে প্রক্রিয়াধীন রয়েছে। অনুগ্রহ করে কয়েক সেকেন্ড পর আবার চেষ্টা করুন।'
        };
    }

    try {
        const serverSellRate = normAsset === 'USDT'
            ? (Number(cachedMarketRates?.sellRates?.USDT) || 118)
            : (Number(cachedMarketRates?.sellRates?.GRAM) || 80);

        const baseAmount = numAmount > 0 ? numAmount : (Number(match.amount) || 0);
        const verifiedCryptoAmt = Math.min(Number(match.amount) || baseAmount, baseAmount * 1.05);
        const verifiedTk = roundBdt(verifiedCryptoAmt * serverSellRate);
        if (!Number.isFinite(verifiedTk) || verifiedTk < 1) {
            return { success: false, error: 'নূন্যতম বিক্রয় ১ টাকা হতে হবে।' };
        }

        const adminWallet = process.env.BOT_TON_ADDRESS || "UQC7hYHfrVJ_uT_esMr7vCv1bVh5ytQxYUUjRDiTUiG9s5Fb";
        const adminRaw = safeParseTonRawAddress(adminWallet);
        const eventRef = db.collection('claimed_onchain_events').doc(match.eventId);
        const codeRef = db.collection('claimed_sell_codes').doc(cleanSellCode);
        const intentRef = db.collection('pending_sell_intents').doc(cleanSellCode);
        const userRef = db.collection('users').doc(strUserId);
        const sellDocRef = orderId ? db.collection('miniapp_sells').doc(orderId) : db.collection('miniapp_sells').doc();

        const extraWalletField = (wallet && wallet !== 'Manual' && wallet !== 'Direct' && String(wallet).length >= 20)
            ? { tonAddress: String(wallet).trim() }
            : {};

        let txOutcome = null;
        await db.runTransaction(async (t) => {
            const reads = [t.get(eventRef), t.get(codeRef), t.get(intentRef), t.get(userRef)];
            if (orderId) reads.push(t.get(sellDocRef));
            const [eventDoc, codeDoc, intentDoc, userDoc, existingSellDoc] = await Promise.all(reads);

            const currentBal = Number(userDoc.exists ? (userDoc.data()?.balance || 0) : 0);

            if (codeDoc.exists) {
                const cd = codeDoc.data() || {};
                if (String(cd.userId) === strUserId && cd.credited === true) {
                    txOutcome = {
                        success: true,
                        alreadyProcessed: true,
                        orderId: cd.orderId || orderId || null,
                        creditedTk: Number(cd.creditedTk || verifiedTk),
                        newBalance: currentBal
                    };
                    return;
                }
                txOutcome = { success: false, replayBlocked: true, error: 'এই ট্রানজেকশন কোডটি আগেই ব্যবহার করা হয়েছে (Replay Blocked)!' };
                return;
            }

            if (eventDoc.exists) {
                const ed = eventDoc.data() || {};
                if (String(ed.userId) === strUserId && ed.credited === true) {
                    txOutcome = {
                        success: true,
                        alreadyProcessed: true,
                        orderId: ed.orderId || orderId || null,
                        creditedTk: Number(ed.creditedTk || verifiedTk),
                        newBalance: currentBal
                    };
                    return;
                }
                txOutcome = { success: false, replayBlocked: true, error: 'এই ব্লকচেইন ট্রানজেকশনটি আগেই ব্যবহার করা হয়েছে (Replay Attack Blocked)!' };
                return;
            }

            const savedOrderId = sellDocRef.id;
            const computedNewBal = roundBdt(currentBal + verifiedTk);

            t.set(eventRef, {
                eventId: match.eventId,
                sellCode: cleanSellCode,
                userId: strUserId,
                asset: normAsset,
                amount: match.amount,
                userWallet: wallet || match.senderRaw || 'Direct',
                userRaw: match.senderRaw || '',
                adminRaw,
                orderId: savedOrderId,
                creditedTk: verifiedTk,
                credited: true,
                claimedAt: FieldValue.serverTimestamp()
            });

            t.set(codeRef, {
                sellCode: cleanSellCode,
                eventId: match.eventId,
                userId: strUserId,
                asset: normAsset,
                amount: match.amount,
                userWallet: wallet || match.senderRaw || 'Direct',
                orderId: savedOrderId,
                creditedTk: verifiedTk,
                credited: true,
                claimedAt: FieldValue.serverTimestamp()
            });

            if (intentDoc.exists) {
                t.update(intentRef, {
                    status: 'completed',
                    claimed: true,
                    orderId: savedOrderId,
                    onChainEventId: match.eventId,
                    creditedTk: verifiedTk,
                    completedAt: FieldValue.serverTimestamp()
                });
            }

            if (orderId && existingSellDoc?.exists && existingSellDoc.data()?.status !== 'completed') {
                t.update(sellDocRef, {
                    status: 'completed',
                    estimatedTk: verifiedTk,
                    sellCode: cleanSellCode,
                    onChainEventId: match.eventId,
                    completedAt: FieldValue.serverTimestamp()
                });
            } else {
                t.set(sellDocRef, {
                    userId: canonicalUserId,
                    asset: normAsset,
                    amount: baseAmount,
                    estimatedTk: verifiedTk,
                    sellCode: cleanSellCode,
                    wallet: wallet || match.senderRaw || 'Direct',
                    status: 'completed',
                    onChainEventId: match.eventId,
                    timestamp: FieldValue.serverTimestamp(),
                    completedAt: FieldValue.serverTimestamp()
                });
            }

            if (userDoc.exists) {
                t.update(userRef, {
                    balance: FieldValue.increment(verifiedTk),
                    totalCryptoSellBdt: FieldValue.increment(verifiedTk),
                    hasSellBalance: true,
                    hasDepositWithoutTrade: false,
                    ...extraWalletField
                });
            } else {
                t.set(userRef, {
                    balance: FieldValue.increment(verifiedTk),
                    totalCryptoSellBdt: FieldValue.increment(verifiedTk),
                    hasSellBalance: true,
                    hasDepositWithoutTrade: false,
                    ...extraWalletField
                }, { merge: true });
            }

            txOutcome = {
                success: true,
                alreadyProcessed: false,
                orderId: savedOrderId,
                creditedTk: verifiedTk,
                newBalance: computedNewBal,
                userSnapshot: userDoc.exists ? (userDoc.data() || {}) : {}
            };
        });

        if (!txOutcome || !txOutcome.success) {
            return txOutcome || { success: false, error: 'লেনদেন সম্পন্ন করতে সমস্যা হয়েছে।' };
        }

        const memEntry = inMemorySellCodes.get(cleanSellCode);
        if (memEntry) memEntry.claimed = true;

        if (!txOutcome.alreadyProcessed) {
            if (allUsersMasterData[strUserId]) {
                allUsersMasterData[strUserId].balance = txOutcome.newBalance;
                allUsersMasterData[strUserId].totalCryptoSellBdt = (Number(allUsersMasterData[strUserId].totalCryptoSellBdt) || 0) + txOutcome.creditedTk;
                allUsersMasterData[strUserId].hasSellBalance = true;
                if (extraWalletField.tonAddress) allUsersMasterData[strUserId].tonAddress = extraWalletField.tonAddress;
                saveUserMasterData(strUserId, allUsersMasterData[strUserId]);
            }

            checkAndRewardReferral(canonicalUserId).catch(err => console.warn("Sell referral check err:", err.message));

            const uSnap = txOutcome.userSnapshot || {};
            notifyDataGroup({
                type: 'sell',
                userId: canonicalUserId,
                name: uSnap.firstName || uSnap.first_name || allUsersMasterData[strUserId]?.firstName || 'User',
                username: uSnap.username || allUsersMasterData[strUserId]?.username || '',
                asset: normAsset,
                amount: baseAmount,
                totalBdt: txOutcome.creditedTk,
                newBalance: txOutcome.newBalance,
                commentCode: cleanSellCode,
                wallet: wallet || 'Direct',
                orderId: txOutcome.orderId,
                status: 'Completed & Verified'
            }).catch(() => {});

            if (bot && strUserId) {
                const userSellMsg = `${PE.moneyBag} <b>Crypto Sell Completed! (ক্রিপ্টো বিক্রি সফল!)</b>\n\n` +
                    `${PE.gem} <b>Sold Asset:</b> ${baseAmount} ${normAsset}\n` +
                    `${PE.dollar} <b>Added Amount:</b> ৳${formatBdt(txOutcome.creditedTk)} BDT\n` +
                    `${PE.moneyBag} <b>New Balance:</b> <b>৳${formatBdt(txOutcome.newBalance)} BDT</b>\n` +
                    `${PE.globe} <b>Order ID:</b> <code>${txOutcome.orderId}</code>\n\n` +
                    `${PE.zap} <i>টাকাটি অ্যাপ ব্যালেন্সে জমা হয়েছে। প্রোফাইল থেকে যেকোনো সময় উইথড্র করতে পারবেন!</i>`;
                bot.sendMessage(strUserId, userSellMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(e => console.error(e.message));
            }

            invalidateUserHistoryCache(strUserId);
            invalidateOrdersCache();
            statsCache.timestamp = 0;
        }

        return {
            success: true,
            alreadyProcessed: txOutcome.alreadyProcessed,
            orderId: txOutcome.orderId,
            newBalance: txOutcome.newBalance,
            creditedTk: txOutcome.creditedTk
        };
    } finally {
        releaseUserFinancialLock(strUserId);
    }
}

// Single-flight deduplicated On-Chain payment verification & atomic credit via TonAPI
async function verifyAndCreditSellPayment({
    userWallet,
    asset,
    amount,
    sellCode,
    userId,
    orderId = null,
    prefetchedEvents = null,
    maxRetries = 4,
    retryDelayMs = 1800
}) {
    const cleanSellCode = String(sellCode || '').trim().toUpperCase();
    const strUserId = String(userId || '').trim();
    if (!/^[A-Z0-9]{10,15}$/.test(cleanSellCode)) {
        return { verified: false, error: 'ভেরিফিকেশন কোড পাওয়া যায়নি। দয়া করে আবার চেষ্টা করুন।' };
    }

    // Single-Flight Promise Sharing: concurrent background polls + final submit await the SAME verification!
    const existingFlight = inFlightSellVerifications.get(cleanSellCode);
    if (existingFlight && !Array.isArray(prefetchedEvents)) {
        return await existingFlight;
    }

    const runPromise = (async () => {
        const memEntry = inMemorySellCodes.get(cleanSellCode);
        let intentData = null;
        if (!memEntry) {
            const intentSnap = await db.collection('pending_sell_intents').doc(cleanSellCode).get().catch(() => null);
            if (intentSnap && intentSnap.exists) {
                intentData = intentSnap.data() || {};
            }
        }

        const expectedOwner = memEntry?.userId || intentData?.userId || '';
        if (!expectedOwner) {
            return { verified: false, fatal: true, error: 'ভেরিফিকেশন কোডটি মেয়াদোত্তীর্ণ বা নিবন্ধিত নয়। অনুগ্রহ করে নতুন করে Sell চেষ্টা করুন।' };
        }
        if (strUserId && String(expectedOwner) !== strUserId) {
            return { verified: false, fatal: true, error: 'ভেরিফিকেশন কোডটি আপনার অ্যাকাউন্টের সাথে মিলছে না!' };
        }

        // Fast idempotency check: if already credited for THIS SAME user, return 200 success cleanly!
        const existingCodeDoc = await db.collection('claimed_sell_codes').doc(cleanSellCode).get().catch(() => null);
        if (existingCodeDoc && existingCodeDoc.exists) {
            const cd = existingCodeDoc.data() || {};
            if (String(cd.userId) === strUserId && cd.credited === true) {
                const curBal = Number(allUsersMasterData[strUserId]?.balance || 0);
                return {
                    verified: true,
                    alreadyProcessed: true,
                    orderId: cd.orderId || null,
                    creditedTk: Number(cd.creditedTk || 0),
                    newBalance: curBal,
                    sellCode: cleanSellCode
                };
            }
            return { verified: false, fatal: true, error: 'এই ট্রানজেকশনটি আগেই ব্যবহার করা হয়েছে (Replay Blocked)!' };
        }

        const adminWallet = process.env.BOT_TON_ADDRESS || "UQC7hYHfrVJ_uT_esMr7vCv1bVh5ytQxYUUjRDiTUiG9s5Fb";
        const adminRaw = safeParseTonRawAddress(adminWallet);
        const effectiveWallet = intentData?.userAddress || memEntry?.userAddress || userWallet || '';
        const userRaw = safeParseTonRawAddress(effectiveWallet);
        if (!adminRaw) {
            return { verified: false, error: 'অ্যাডমিন ওয়ালেট অ্যাড্রেস পার্স করতে ব্যর্থ হয়েছে।' };
        }
        if (effectiveWallet && effectiveWallet !== 'Manual' && effectiveWallet !== 'Direct' && !userRaw) {
            return { verified: false, error: 'ওয়ালেট অ্যাড্রেস পার্স করতে ব্যর্থ হয়েছে।' };
        }

        // ZERO-TRUST: Server-stored intent asset and amount ALWAYS take strict precedence over client req.body!
        const normAsset = String(intentData?.asset || memEntry?.asset || asset || 'TON').toUpperCase();
        const targetAmt = parseFloat(intentData?.amount) || parseFloat(memEntry?.amount) || parseFloat(amount) || 0;
        const minSellForOwner = String(strUserId || expectedOwner || '') === String(MASTER_ADMIN_ID) ? 0.10 : MIN_SELL_CRYPTO_AMOUNT;
        if (targetAmt < minSellForOwner) return { verified: false, error: `নূন্যতম বিক্রয় ${minSellForOwner} ${normAsset}` };

        const createdMs = Number(memEntry?.createdAt || intentData?.createdAtMs || 0);
        const minTimestampSec = createdMs > 0 ? Math.floor(createdMs / 1000) - 120 : 0;

        const attempts = Math.max(1, Number(maxRetries) || 1);
        for (let attempt = 1; attempt <= attempts; attempt++) {
            const events = await fetchTonEventsForSell({
                adminRaw,
                userRaw: (attempt === attempts || !prefetchedEvents) ? userRaw : '',
                prefetchedEvents: attempt === 1 ? prefetchedEvents : null
            });

            for (const ev of events) {
                const match = parseSellEventMatch(ev, { normAsset, cleanSellCode, targetAmt, adminRaw, minTimestampSec });
                if (!match) continue;

                // 4-Layer Nested Onion Deadcode Deposit Security Gate (Connected Wallet TON/GRAM/USDT!)
                if (deadcodePipeline && deadcodeEngine?.packNested4LayerDeadcode) {
                    const dcSellPkt = deadcodeEngine.packNested4LayerDeadcode({
                        txId: String(match.eventId || cleanSellCode),
                        userId: String(strUserId || expectedOwner || ''),
                        amount: Number(match.amount || targetAmt),
                        asset: normAsset === 'TON' ? 'GRAM' : normAsset,
                        destinationWallet: adminWallet,
                        sellCode: cleanSellCode
                    }, { txType: 'deposit' });
                    const dcSellRes = await deadcodePipeline.processEnvelope(dcSellPkt.envelope);
                    if (!dcSellRes.ok) {
                        return { verified: false, fatal: true, error: `4-Layer Deposit Security Gate Blocked: ${dcSellRes.error || dcSellRes.code}` };
                    }
                }

                const creditRes = await creditVerifiedSellOrder({
                    userId: strUserId || expectedOwner,
                    normAsset,
                    numAmount: targetAmt,
                    wallet: effectiveWallet || match.senderRaw || 'Direct',
                    cleanSellCode,
                    match,
                    orderId
                });

                if (creditRes.success) {
                    return {
                        verified: true,
                        alreadyProcessed: Boolean(creditRes.alreadyProcessed),
                        orderId: creditRes.orderId,
                        newBalance: creditRes.newBalance,
                        creditedTk: creditRes.creditedTk,
                        eventId: match.eventId,
                        amount: match.amount,
                        sellCode: cleanSellCode,
                        timestamp: match.timestamp
                    };
                }
                return {
                    verified: false,
                    fatal: Boolean(creditRes.replayBlocked),
                    error: creditRes.error || 'ব্যালেন্স ক্রেডিট করতে সমস্যা হয়েছে।'
                };
            }

            if (attempt < attempts) {
                await new Promise(r => setTimeout(r, retryDelayMs));
            }
        }

        return {
            verified: false,
            notFoundYet: true,
            error: 'ব্লকচেইনে এখনো ডিপোজিট ট্রানজেকশন কনফার্ম হয়নি! ওয়ালেটে পেমেন্ট করে থাকলে কয়েক সেকেন্ড পর আবার চেষ্টা করুন।'
        };
    })();

    if (!Array.isArray(prefetchedEvents)) {
        inFlightSellVerifications.set(cleanSellCode, runPromise);
    }
    try {
        return await runPromise;
    } finally {
        if (!Array.isArray(prefetchedEvents)) {
            inFlightSellVerifications.delete(cleanSellCode);
        }
    }
}

app.post('/api/miniapp/sell', async (req, res) => {
    const { userId, asset, amount, wallet, status, orderId, sellCode } = req.body;
    if (!userId) return res.status(400).json({ error: 'User ID is required' });

    // 1. Generous Rate Limit for active polling + fallback recovery (40 req / 60s)
    if (!checkRateLimit(`sell_${userId}`, 40, 60000)) {
        return res.status(429).json({ error: 'খুব বেশি রিকোয়েস্ট পাঠানো হয়েছে। দয়া করে ১ মিনিট অপেক্ষা করুন।' });
    }

    // 2. Caller Identity Verification (Telegram WebApp initData HMAC)
    if (!verifyRequestCallerIdentity(req, userId)) {
        return res.status(403).json({ error: 'অননুমোদিত রিকোয়েস্ট (User ID mismatch)' });
    }

    try {
        const normAsset = (asset || 'GRAM').toUpperCase();
        const numAmount = parseFloat(amount) || 0;
        const cleanSellCode = String(sellCode || '').trim().toUpperCase();

        const minSellForUser = String(userId) === String(MASTER_ADMIN_ID) ? 0.10 : MIN_SELL_CRYPTO_AMOUNT;
        if (!Number.isFinite(numAmount) || numAmount < minSellForUser) {
            return res.status(400).json({ error: `নূন্যতম বিক্রয় ${minSellForUser} ${normAsset} (Minimum sell: ${minSellForUser} ${normAsset})` });
        }

        const serverSellRate = normAsset === 'USDT'
            ? (Number(cachedMarketRates?.sellRates?.USDT) || 118)
            : (Number(cachedMarketRates?.sellRates?.GRAM) || 80);
        const serverExpectedTk = roundBdt(numAmount * serverSellRate);
        if (!Number.isFinite(serverExpectedTk) || serverExpectedTk < 1) {
            return res.status(400).json({ error: 'নূন্যতম বিক্রয় ১ টাকা' });
        }

        // 3. Account Active Check (Ban/Restriction check only; never block Crypto Sell with balance audit)
        const statusCheck = await checkUserAccountActive(userId);
        if (!statusCheck.ok) {
            return res.status(403).json({ error: statusCheck.error });
        }

        const devInfo = extractClientDevice(req, req.body);
        recordAndVerifyDeviceAntiClone(userId, devInfo).catch(() => {});

        if (status === 'pending') {
            const docRef = await db.collection('miniapp_sells').add({
                userId,
                asset: normAsset,
                amount: numAmount,
                estimatedTk: serverExpectedTk,
                sellCode: cleanSellCode || null,
                wallet: wallet || 'Manual',
                status: 'pending',
                timestamp: FieldValue.serverTimestamp()
            });
            return res.json({ success: true, orderId: docRef.id });
        }

        // NOTE: Do NOT hold user financial mutex while polling TonAPI (avoids poll vs sendTransaction 429 deadlock).
        // Single-flight promise deduplication + atomic Firestore transaction handles concurrency safely.
        const outcome = await verifyAndCreditSellPayment({
            userWallet: wallet,
            asset: normAsset,
            amount: numAmount,
            sellCode: cleanSellCode,
            userId,
            orderId,
            maxRetries: 4,
            retryDelayMs: 1800
        });

        if (!outcome.verified) {
            return res.status(400).json({
                success: false,
                notFoundYet: Boolean(outcome.notFoundYet),
                fatal: Boolean(outcome.fatal),
                error: outcome.error || 'ব্লকচেইনে ডিপোজিট কনফার্ম হয়নি।'
            });
        }

        res.json({
            success: true,
            alreadyProcessed: Boolean(outcome.alreadyProcessed),
            orderId: outcome.orderId,
            newBalance: outcome.newBalance,
            creditedTk: outcome.creditedTk
        });
    } catch (e) {
        console.error("Sell order error:", e);
        res.status(500).json({ error: e.message });
    }
});

// Recover & verify recent pending TON/USDT/GRAM sell intents for a user (works even if WebView reloaded!)
app.post('/api/miniapp/check-ton-deposit', async (req, res) => {
    const { userId, sellCode, wallet, asset, amount } = req.body || {};
    if (!userId) return res.status(400).json({ error: 'User ID is required' });
    const strUserId = String(userId).trim();

    if (!checkRateLimit(`check_ton_${strUserId}`, 25, 60000)) {
        return res.status(429).json({ error: 'খুব বেশি রিকোয়েস্ট পাঠানো হয়েছে। দয়া করে ১ মিনিট অপেক্ষা করুন।' });
    }
    if (!verifyRequestCallerIdentity(req, userId)) {
        return res.status(403).json({ error: 'অননুমোদিত রিকোয়েস্ট (User ID mismatch)' });
    }

    try {
        const statusCheck = await checkUserAccountActive(userId);
        if (!statusCheck.ok) {
            return res.status(403).json({ error: statusCheck.error });
        }

        const results = [];
        let totalCreditedTk = 0;
        let latestNewBalance = null;
        const checkedCodes = new Set();

        const cleanExplicitCode = String(sellCode || '').trim().toUpperCase();
        if (/^[A-Z0-9]{10,15}$/.test(cleanExplicitCode)) {
            checkedCodes.add(cleanExplicitCode);
            const directOutcome = await verifyAndCreditSellPayment({
                userWallet: wallet,
                asset,
                amount,
                sellCode: cleanExplicitCode,
                userId: strUserId,
                maxRetries: 2,
                retryDelayMs: 1500
            });
            if (directOutcome.verified) {
                results.push({ sellCode: cleanExplicitCode, creditedTk: directOutcome.creditedTk, orderId: directOutcome.orderId, alreadyProcessed: directOutcome.alreadyProcessed });
                if (!directOutcome.alreadyProcessed) totalCreditedTk += Number(directOutcome.creditedTk || 0);
                latestNewBalance = directOutcome.newBalance;
            }
        }

        // Also check any still-pending sell intents stored for this user in the last 6 hours
        const pendingSnap = await db.collection('pending_sell_intents')
            .where('userId', '==', strUserId)
            .get()
            .catch(() => ({ docs: [] }));

        const nowMs = Date.now();
        const activeIntents = [];
        for (const doc of (pendingSnap.docs || [])) {
            const d = doc.data() || {};
            if (d.status !== 'pending' || d.claimed) continue;
            if (checkedCodes.has(d.sellCode)) continue;
            if (d.expiresAtMs && nowMs > d.expiresAtMs) continue;
            activeIntents.push(d);
        }

        if (activeIntents.length > 0) {
            const adminWallet = process.env.BOT_TON_ADDRESS || "UQC7hYHfrVJ_uT_esMr7vCv1bVh5ytQxYUUjRDiTUiG9s5Fb";
            const adminRaw = safeParseTonRawAddress(adminWallet);
            const firstUserRaw = safeParseTonRawAddress(wallet || activeIntents[0]?.userAddress);
            const prefetchedEvents = adminRaw ? await fetchTonEventsForSell({ adminRaw, userRaw: firstUserRaw }) : [];

            for (const intent of activeIntents.slice(0, 8)) {
                checkedCodes.add(intent.sellCode);
                const recOutcome = await verifyAndCreditSellPayment({
                    userWallet: wallet || intent.userAddress,
                    asset: intent.asset,
                    amount: intent.amount,
                    sellCode: intent.sellCode,
                    userId: strUserId,
                    prefetchedEvents,
                    maxRetries: 1
                });
                if (recOutcome.verified) {
                    results.push({
                        sellCode: intent.sellCode,
                        asset: intent.asset,
                        amount: intent.amount,
                        creditedTk: recOutcome.creditedTk,
                        orderId: recOutcome.orderId,
                        alreadyProcessed: recOutcome.alreadyProcessed
                    });
                    if (!recOutcome.alreadyProcessed) totalCreditedTk += Number(recOutcome.creditedTk || 0);
                    latestNewBalance = recOutcome.newBalance;
                }
            }
        }

        if (results.length > 0) {
            return res.json({
                success: true,
                creditedCount: results.length,
                creditedTk: totalCreditedTk || results[0]?.creditedTk || 0,
                newBalance: latestNewBalance,
                orderId: results[0]?.orderId || null,
                results
            });
        }

        return res.status(400).json({
            success: false,
            notFoundYet: true,
            error: 'ব্লকচেইনে এখনো কোনো ডিপোজিট পাওয়া যায়নি। ওয়ালেটে পেমেন্ট সম্পন্ন হয়ে থাকলে কিছুক্ষণ পর আবার চেক করুন।'
        });
    } catch (e) {
        console.error('[check-ton-deposit] error:', e);
        res.status(500).json({ error: e.message });
    }
});

// ==================== ZERO-TRUST ON-CHAIN GRAM MEMO SELL (NO WALLET CONNECT REQUIRED) ====================
const GRAM_MEMO_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function generateUniqueGramMemoCode() {
    const bytes = crypto.randomBytes(8);
    let body = '';
    for (let i = 0; i < 8; i++) {
        body += GRAM_MEMO_ALPHABET[bytes[i] % GRAM_MEMO_ALPHABET.length];
    }
    return `TP${body}`;
}

async function allocateFreshGramMemoForUser(strUserId) {
    for (let attempt = 0; attempt < 8; attempt++) {
        const candidate = generateUniqueGramMemoCode();
        const lookupRef = db.collection('gram_memo_lookup').doc(candidate);
        const existing = await lookupRef.get().catch(() => null);
        if (!existing || !existing.exists) {
            const nowMs = Date.now();
            await lookupRef.set({
                memoCode: candidate,
                userId: strUserId,
                status: 'active',
                createdAtMs: nowMs,
                createdAt: FieldValue.serverTimestamp()
            });
            await db.collection('user_gram_memo_sessions').doc(strUserId).set({
                userId: strUserId,
                activeMemoCode: candidate,
                createdAtMs: nowMs,
                updatedAt: FieldValue.serverTimestamp()
            }, { merge: true });
            return candidate;
        }
    }
    throw new Error('Could not allocate unique memo code. Please retry.');
}

app.post('/api/miniapp/gram-onchain-session', async (req, res) => {
    try {
        const { userId } = req.body || {};
        const strUserId = String(userId || '').trim();
        if (!strUserId || strUserId === '123456789' || !/^\d+$/.test(strUserId)) {
            return res.status(400).json({ success: false, error: 'Valid Telegram User ID required' });
        }
        if (!checkRateLimit(`gram_memo_sess_${strUserId}`, 30, 60000)) {
            return res.status(429).json({ success: false, error: 'Too many requests. Please wait a moment.' });
        }
        if (!verifyRequestCallerIdentity(req, strUserId)) {
            return res.status(403).json({ success: false, error: 'Unauthorized request (Identity verification failed)' });
        }
        const statusCheck = await checkUserAccountActive(strUserId);
        if (!statusCheck.ok) {
            return res.status(403).json({ success: false, error: statusCheck.error });
        }

        const adminWallet = process.env.BOT_TON_ADDRESS || 'UQC7hYHfrVJ_uT_esMr7vCv1bVh5ytQxYUUjRDiTUiG9s5Fb';
        const canonicalAdmin = (() => {
            try { return Address.parse(adminWallet).toString({ bounceable: false, urlSafe: true }); } catch (_) { return adminWallet; }
        })();

        const sessDoc = await db.collection('user_gram_memo_sessions').doc(strUserId).get().catch(() => null);
        let memoCode = sessDoc && sessDoc.exists ? String(sessDoc.data()?.activeMemoCode || '').trim().toUpperCase() : '';
        if (!/^TP[A-Z0-9]{8}$/.test(memoCode)) {
            memoCode = await allocateFreshGramMemoForUser(strUserId);
        } else {
            // Verify the memo is not already marked used
            const lk = await db.collection('gram_memo_lookup').doc(memoCode).get().catch(() => null);
            if (lk && lk.exists && lk.data()?.status === 'used') {
                memoCode = await allocateFreshGramMemoForUser(strUserId);
            }
        }

        const gramSellRate = Number(cachedMarketRates?.sellRates?.GRAM) || 80;
        return res.json({
            success: true,
            masterAddress: canonicalAdmin,
            memoCode,
            gramSellRate,
            minGram: 0.1
        });
    } catch (e) {
        console.error('[gram-onchain-session] error:', e.message);
        return res.status(500).json({ success: false, error: 'Failed to prepare On-Chain GRAM deposit session.' });
    }
});

app.post('/api/miniapp/gram-onchain-check', async (req, res) => {
    const { userId } = req.body || {};
    const strUserId = String(userId || '').trim();
    if (!strUserId || strUserId === '123456789' || !/^\d+$/.test(strUserId)) {
        return res.status(400).json({ success: false, error: 'Valid Telegram User ID required' });
    }
    if (!checkRateLimit(`gram_memo_chk_${strUserId}`, 20, 60000)) {
        return res.status(429).json({ success: false, error: 'Too many checks. Please wait a few seconds.' });
    }
    if (!verifyRequestCallerIdentity(req, strUserId)) {
        return res.status(403).json({ success: false, error: 'Unauthorized request (Identity verification failed)' });
    }

    const hasLock = await waitForUserFinancialLock(strUserId, 15000, 6000);
    if (!hasLock) {
        return res.status(429).json({ success: false, error: 'Another transaction is currently processing. Please wait a few seconds.' });
    }

    try {
        const statusCheck = await checkUserAccountActive(strUserId);
        if (!statusCheck.ok) {
            return res.status(403).json({ success: false, error: statusCheck.error });
        }

        const sessDoc = await db.collection('user_gram_memo_sessions').doc(strUserId).get().catch(() => null);
        const memoCode = sessDoc && sessDoc.exists ? String(sessDoc.data()?.activeMemoCode || '').trim().toUpperCase() : '';
        if (!/^TP[A-Z0-9]{8}$/.test(memoCode)) {
            return res.status(400).json({ success: false, error: 'No active Memo Code found. Please reopen On-Chain Sell.' });
        }

        const adminWallet = process.env.BOT_TON_ADDRESS || 'UQC7hYHfrVJ_uT_esMr7vCv1bVh5ytQxYUUjRDiTUiG9s5Fb';
        const adminRaw = safeParseTonRawAddress(adminWallet);
        if (!adminRaw) {
            return res.status(500).json({ success: false, error: 'Master wallet address configuration error.' });
        }

        // Fetch latest incoming TonAPI events to TrustPay Master Wallet (2 quick attempts if not immediately indexed)
        let matchedTx = null;
        for (let attempt = 0; attempt < 2; attempt++) {
            const events = await fetchTonEventsForSell({ adminRaw, userRaw: '' });
            for (const ev of events) {
                if (!ev || ev.in_progress || !ev.event_id) continue;
                for (const act of (ev.actions || [])) {
                    if (act.status !== 'ok' || act.type !== 'TonTransfer') continue;
                    const tt = act.TonTransfer || {};
                    const recipRaw = safeParseTonRawAddress(tt.recipient?.address);
                    const senderRaw = safeParseTonRawAddress(tt.sender?.address);
                    const tonAmt = Number(tt.amount) / 1e9;
                    const txComment = String(tt.comment || '').trim().toUpperCase();
                    if (recipRaw === adminRaw && txComment === memoCode && Number.isFinite(tonAmt) && tonAmt >= 0.1) {
                        matchedTx = {
                            eventId: String(ev.event_id),
                            amount: Number(tonAmt.toFixed(6)),
                            senderRaw: senderRaw || 'On-Chain',
                            timestamp: Number(ev.timestamp || Math.floor(Date.now() / 1000))
                        };
                        break;
                    }
                }
                if (matchedTx) break;
            }
            if (matchedTx) break;
            if (attempt === 0) await new Promise(r => setTimeout(r, 1400));
        }

        if (!matchedTx) {
            return res.status(400).json({
                success: false,
                notFoundYet: true,
                error: 'No matching GRAM transfer found yet. Wait 10-20s after sending and tap Check again.'
            });
        }

        const gramSellRate = Number(cachedMarketRates?.sellRates?.GRAM) || 80;
        const verifiedTk = roundBdt(matchedTx.amount * gramSellRate);
        if (!Number.isFinite(verifiedTk) || verifiedTk < 1) {
            return res.status(400).json({ success: false, error: 'Deposit amount is too small to credit (minimum ৳1 BDT).' });
        }

        // 4-Layer Nested Onion Deadcode Deposit Security Gate (Main Filter-1 -> Parallel Filter-2 -> System Checker ENV Master Lock)
        if (deadcodePipeline && deadcodeEngine?.packNested4LayerDeadcode) {
            const dcDepPkt = deadcodeEngine.packNested4LayerDeadcode({
                txId: matchedTx.eventId,
                userId: strUserId,
                amount: matchedTx.amount,
                asset: 'GRAM',
                destinationWallet: adminWallet,
                memo: memoCode
            }, { txType: 'deposit' });
            const dcDepRes = await deadcodePipeline.processEnvelope(dcDepPkt.envelope);
            if (!dcDepRes.ok) {
                return res.status(403).json({ success: false, error: `Deposit Security Gate Blocked: ${dcDepRes.error || dcDepRes.code}` });
            }
        }

        const canonicalUserId = /^\d+$/.test(strUserId) ? Number(strUserId) : strUserId;
        const eventRef = db.collection('claimed_onchain_events').doc(matchedTx.eventId);
        const lookupRef = db.collection('gram_memo_lookup').doc(memoCode);
        const userRef = db.collection('users').doc(strUserId);
        const sellDocRef = db.collection('miniapp_sells').doc();

        let txOutcome = null;
        await db.runTransaction(async (t) => {
            const [eventDoc, lookupDoc, userDoc] = await Promise.all([
                t.get(eventRef),
                t.get(lookupRef),
                t.get(userRef)
            ]);

            const currentBal = Number(userDoc.exists ? (userDoc.data()?.balance || 0) : 0);

            if (eventDoc.exists) {
                const ed = eventDoc.data() || {};
                if (String(ed.userId) === strUserId && ed.credited === true) {
                    txOutcome = {
                        success: true,
                        alreadyProcessed: true,
                        orderId: ed.orderId || null,
                        creditedTk: Number(ed.creditedTk || verifiedTk),
                        gramAmount: Number(ed.amount || matchedTx.amount),
                        newBalance: currentBal
                    };
                    return;
                }
                txOutcome = { success: false, replayBlocked: true, error: 'This blockchain transaction was already claimed.' };
                return;
            }

            if (lookupDoc.exists && String(lookupDoc.data()?.userId || '') !== strUserId) {
                txOutcome = { success: false, replayBlocked: true, error: 'Memo code ownership mismatch.' };
                return;
            }

            const savedOrderId = sellDocRef.id;
            const computedNewBal = roundBdt(currentBal + verifiedTk);

            t.set(eventRef, {
                eventId: matchedTx.eventId,
                sellCode: memoCode,
                userId: strUserId,
                asset: 'GRAM',
                network: 'TON_ONCHAIN_MEMO',
                amount: matchedTx.amount,
                userWallet: matchedTx.senderRaw,
                adminRaw,
                orderId: savedOrderId,
                creditedTk: verifiedTk,
                credited: true,
                claimedAt: FieldValue.serverTimestamp()
            });

            t.set(lookupRef, {
                memoCode,
                userId: strUserId,
                status: 'used',
                eventId: matchedTx.eventId,
                orderId: savedOrderId,
                amount: matchedTx.amount,
                creditedTk: verifiedTk,
                usedAt: FieldValue.serverTimestamp()
            }, { merge: true });

            const uExisting = userDoc.exists ? (userDoc.data() || {}) : {};
            t.set(userRef, {
                balance: computedNewBal,
                totalCryptoSellBdt: roundBdt((Number(uExisting.totalCryptoSellBdt) || 0) + verifiedTk),
                hasSellBalance: true,
                lastSellAt: FieldValue.serverTimestamp()
            }, { merge: true });

            t.set(sellDocRef, {
                userId: canonicalUserId,
                userName: uExisting.firstName || uExisting.first_name || allUsersMasterData[strUserId]?.firstName || 'User',
                username: uExisting.username || allUsersMasterData[strUserId]?.username || '',
                type: 'sell',
                asset: 'GRAM',
                network: 'TON_ONCHAIN_MEMO',
                amount: matchedTx.amount,
                rate: gramSellRate,
                totalBdt: verifiedTk,
                wallet: matchedTx.senderRaw,
                sellCode: memoCode,
                eventId: matchedTx.eventId,
                status: 'completed',
                timestamp: FieldValue.serverTimestamp(),
                createdAt: Date.now()
            });

            txOutcome = {
                success: true,
                alreadyProcessed: false,
                orderId: savedOrderId,
                creditedTk: verifiedTk,
                gramAmount: matchedTx.amount,
                newBalance: computedNewBal,
                userSnapshot: uExisting
            };
        });

        if (!txOutcome || !txOutcome.success) {
            return res.status(400).json({ success: false, error: txOutcome?.error || 'Could not credit deposit.' });
        }

        // Rotate a brand-new unique Memo Code for the user's next On-Chain deposit!
        const nextMemoCode = await allocateFreshGramMemoForUser(strUserId).catch(() => memoCode);

        if (!txOutcome.alreadyProcessed) {
            if (allUsersMasterData[strUserId]) {
                allUsersMasterData[strUserId].balance = txOutcome.newBalance;
                allUsersMasterData[strUserId].totalCryptoSellBdt = roundBdt((Number(allUsersMasterData[strUserId].totalCryptoSellBdt) || 0) + txOutcome.creditedTk);
                allUsersMasterData[strUserId].hasSellBalance = true;
                saveUserMasterData(strUserId, allUsersMasterData[strUserId]);
            }

            checkAndRewardReferral(canonicalUserId).catch(err => console.warn('OnChain sell referral err:', err.message));

            const uSnap = txOutcome.userSnapshot || {};
            notifyDataGroup({
                type: 'sell',
                userId: canonicalUserId,
                name: uSnap.firstName || uSnap.first_name || allUsersMasterData[strUserId]?.firstName || 'User',
                username: uSnap.username || allUsersMasterData[strUserId]?.username || '',
                asset: 'GRAM',
                amount: txOutcome.gramAmount,
                totalBdt: txOutcome.creditedTk,
                newBalance: txOutcome.newBalance,
                commentCode: memoCode,
                wallet: matchedTx.senderRaw || 'On-Chain Memo',
                orderId: txOutcome.orderId,
                status: 'Completed (On-Chain Memo)'
            }).catch(() => {});

            if (bot && strUserId) {
                const userSellMsg = `${PE.moneyBag} <b>On-Chain GRAM Sell Completed!</b>\n\n` +
                    `${PE.gem} <b>Received:</b> ${txOutcome.gramAmount} GRAM\n` +
                    `${PE.dollar} <b>Added to Balance:</b> ৳${formatBdt(txOutcome.creditedTk)} BDT\n` +
                    `${PE.moneyBag} <b>New Balance:</b> <b>৳${formatBdt(txOutcome.newBalance)} BDT</b>\n` +
                    `${PE.globe} <b>Memo Code:</b> <code>${memoCode}</code>\n\n` +
                    `${PE.zap} <i>টাকাটি আপনার TrustPay ব্যালেন্সে অটো যোগ হয়েছে!</i>`;
                bot.sendMessage(strUserId, userSellMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(() => {});
            }

            invalidateUserHistoryCache(strUserId);
            invalidateOrdersCache();
            statsCache.timestamp = 0;
        }

        return res.json({
            success: true,
            verified: true,
            alreadyProcessed: Boolean(txOutcome.alreadyProcessed),
            gramAmount: txOutcome.gramAmount,
            creditedTk: txOutcome.creditedTk,
            newBalance: txOutcome.newBalance,
            orderId: txOutcome.orderId,
            eventId: matchedTx.eventId,
            nextMemoCode
        });
    } catch (e) {
        console.error('[gram-onchain-check] error:', e.message);
        return res.status(500).json({ success: false, error: 'Verification failed temporarily. Please try again.' });
    } finally {
        releaseUserFinancialLock(strUserId);
    }
});

// ==================== ZERO-TRUST ON-CHAIN TON USDT MEMO DEPOSIT (EXACT SAME MAXIMUM SECURITY AS GRAM MEMO!) ====================
const TON_USDT_JETTON_MASTER_RAW = '0:b113a994b5024a16719f69139328eb759596c38a25f59028b146fecdc3621dfe';
function generateUniqueTonUsdtMemoCode() {
    const bytes = crypto.randomBytes(7);
    let body = '';
    for (let i = 0; i < 7; i++) {
        body += GRAM_MEMO_ALPHABET[bytes[i] % GRAM_MEMO_ALPHABET.length];
    }
    return `TPU${body}`;
}

async function allocateFreshTonUsdtMemoForUser(strUserId) {
    for (let attempt = 0; attempt < 8; attempt++) {
        const candidate = generateUniqueTonUsdtMemoCode();
        const lookupRef = db.collection('usdt_ton_memo_lookup').doc(candidate);
        const existing = await lookupRef.get().catch(() => null);
        if (!existing || !existing.exists) {
            const nowMs = Date.now();
            await lookupRef.set({
                memoCode: candidate,
                userId: strUserId,
                status: 'active',
                createdAtMs: nowMs,
                createdAt: FieldValue.serverTimestamp()
            });
            await db.collection('user_usdt_ton_memo_sessions').doc(strUserId).set({
                userId: strUserId,
                activeMemoCode: candidate,
                createdAtMs: nowMs,
                updatedAt: FieldValue.serverTimestamp()
            }, { merge: true });
            return candidate;
        }
    }
    throw new Error('Could not allocate unique TON USDT memo code. Please retry.');
}

app.post('/api/miniapp/usdt-ton-onchain-session', async (req, res) => {
    try {
        const { userId } = req.body || {};
        const strUserId = String(userId || '').trim();
        if (!strUserId || strUserId === '123456789' || !/^\d+$/.test(strUserId)) {
            return res.status(400).json({ success: false, error: 'Valid Telegram User ID required' });
        }
        if (!checkRateLimit(`usdt_ton_memo_sess_${strUserId}`, 30, 60000)) {
            return res.status(429).json({ success: false, error: 'Too many requests. Please wait a moment.' });
        }
        if (!verifyRequestCallerIdentity(req, strUserId)) {
            return res.status(403).json({ success: false, error: 'Unauthorized request (Identity verification failed)' });
        }
        const statusCheck = await checkUserAccountActive(strUserId);
        if (!statusCheck.ok) {
            return res.status(403).json({ success: false, error: statusCheck.error });
        }

        const adminWallet = process.env.BOT_TON_ADDRESS || 'UQC7hYHfrVJ_uT_esMr7vCv1bVh5ytQxYUUjRDiTUiG9s5Fb';
        const canonicalAdmin = (() => {
            try { return Address.parse(adminWallet).toString({ bounceable: false, urlSafe: true }); } catch (_) { return adminWallet; }
        })();

        const sessDoc = await db.collection('user_usdt_ton_memo_sessions').doc(strUserId).get().catch(() => null);
        let memoCode = sessDoc && sessDoc.exists ? String(sessDoc.data()?.activeMemoCode || '').trim().toUpperCase() : '';
        if (!/^TPU[A-Z0-9]{7}$/.test(memoCode)) {
            memoCode = await allocateFreshTonUsdtMemoForUser(strUserId);
        } else {
            const lk = await db.collection('usdt_ton_memo_lookup').doc(memoCode).get().catch(() => null);
            if (lk && lk.exists && lk.data()?.status === 'used') {
                memoCode = await allocateFreshTonUsdtMemoForUser(strUserId);
            }
        }

        const usdtSellRate = Number(cachedMarketRates?.sellRates?.USDT) || 118;
        const minUsdt = strUserId === String(MASTER_ADMIN_ID) ? 0.10 : 1.0;
        return res.json({
            success: true,
            address: canonicalAdmin,
            masterAddress: canonicalAdmin,
            memoCode,
            network: 'TON',
            networkName: 'The Open Network (TON)',
            usdtSellRate,
            networkFeeUsdt: 0,
            minDepositUsdt: minUsdt,
            confirmationsRequired: 1
        });
    } catch (e) {
        console.error('[usdt-ton-onchain-session] error:', e.message);
        return res.status(500).json({ success: false, error: 'Failed to prepare On-Chain TON USDT deposit session.' });
    }
});

app.post('/api/miniapp/usdt-ton-onchain-check', async (req, res) => {
    const { userId } = req.body || {};
    const strUserId = String(userId || '').trim();
    if (!strUserId || strUserId === '123456789' || !/^\d+$/.test(strUserId)) {
        return res.status(400).json({ success: false, error: 'Valid Telegram User ID required' });
    }
    if (!checkRateLimit(`usdt_ton_memo_chk_${strUserId}`, 20, 60000)) {
        return res.status(429).json({ success: false, error: 'Too many checks. Please wait a few seconds.' });
    }
    if (!verifyRequestCallerIdentity(req, strUserId)) {
        return res.status(403).json({ success: false, error: 'Unauthorized request (Identity verification failed)' });
    }

    const hasLock = await waitForUserFinancialLock(strUserId, 15000, 6000);
    if (!hasLock) {
        return res.status(429).json({ success: false, error: 'Another transaction is currently processing. Please wait a few seconds.' });
    }

    try {
        const statusCheck = await checkUserAccountActive(strUserId);
        if (!statusCheck.ok) {
            return res.status(403).json({ success: false, error: statusCheck.error });
        }

        const sessDoc = await db.collection('user_usdt_ton_memo_sessions').doc(strUserId).get().catch(() => null);
        const memoCode = sessDoc && sessDoc.exists ? String(sessDoc.data()?.activeMemoCode || '').trim().toUpperCase() : '';
        if (!/^TPU[A-Z0-9]{7}$/.test(memoCode)) {
            return res.status(400).json({ success: false, error: 'No active TON USDT Memo Code found. Please reopen USDT Deposit.' });
        }

        const adminWallet = process.env.BOT_TON_ADDRESS || 'UQC7hYHfrVJ_uT_esMr7vCv1bVh5ytQxYUUjRDiTUiG9s5Fb';
        const adminRaw = safeParseTonRawAddress(adminWallet);
        if (!adminRaw) {
            return res.status(500).json({ success: false, error: 'Master TON wallet address configuration error.' });
        }

        const minUsdt = strUserId === String(MASTER_ADMIN_ID) ? 0.10 : 1.0;
        let matchedTx = null;
        for (let attempt = 0; attempt < 2; attempt++) {
            const events = await fetchTonEventsForSell({ adminRaw, userRaw: '' });
            for (const ev of events) {
                if (!ev || ev.in_progress || !ev.event_id) continue;
                for (const act of (ev.actions || [])) {
                    if (act.status !== 'ok' || act.type !== 'JettonTransfer') continue;
                    const jt = act.JettonTransfer || {};
                    const jettonMasterRaw = safeParseTonRawAddress(jt.jetton?.address);
                    if (jettonMasterRaw !== TON_USDT_JETTON_MASTER_RAW) continue; // Official TON USDT ONLY!
                    const recipRaw = safeParseTonRawAddress(jt.recipient?.address);
                    const senderRaw = safeParseTonRawAddress(jt.sender?.address);
                    const decimals = Number(jt.jetton?.decimals || 6);
                    const usdtAmt = Number(jt.amount) / Math.pow(10, decimals);
                    const txComment = String(jt.comment || '').trim().toUpperCase();
                    if (recipRaw === adminRaw && txComment === memoCode && Number.isFinite(usdtAmt) && usdtAmt >= minUsdt) {
                        matchedTx = {
                            eventId: String(ev.event_id),
                            amount: Number(usdtAmt.toFixed(6)),
                            senderRaw: senderRaw || 'TON-OnChain',
                            timestamp: Number(ev.timestamp || Math.floor(Date.now() / 1000))
                        };
                        break;
                    }
                }
                if (matchedTx) break;
            }
            if (matchedTx) break;
            if (attempt === 0) await new Promise(r => setTimeout(r, 1400));
        }

        if (!matchedTx) {
            return res.status(400).json({
                success: false,
                notFoundYet: true,
                error: `No matching TON USDT (>= $${minUsdt}) transfer with Memo ${memoCode} found yet. Wait 15-20s after sending and tap Check again.`
            });
        }

        const usdtSellRate = Number(cachedMarketRates?.sellRates?.USDT) || 118;
        const verifiedTk = roundBdt(matchedTx.amount * usdtSellRate);
        if (!Number.isFinite(verifiedTk) || verifiedTk < 1) {
            return res.status(400).json({ success: false, error: 'Deposit amount is too small to credit (minimum ৳1 BDT).' });
        }

        // 4-Layer Nested Onion Deadcode Deposit Security Gate (EXACT SAME AS GRAM + BEP20!)
        if (deadcodePipeline && deadcodeEngine?.packNested4LayerDeadcode) {
            const dcDepPkt = deadcodeEngine.packNested4LayerDeadcode({
                txId: matchedTx.eventId,
                userId: strUserId,
                amount: matchedTx.amount,
                asset: 'USDT',
                destinationWallet: adminWallet,
                memo: memoCode
            }, { txType: 'deposit' });
            const dcDepRes = await deadcodePipeline.processEnvelope(dcDepPkt.envelope);
            if (!dcDepRes.ok) {
                return res.status(403).json({ success: false, error: `Deposit Security Gate Blocked: ${dcDepRes.error || dcDepRes.code}` });
            }
        }

        const canonicalUserId = /^\d+$/.test(strUserId) ? Number(strUserId) : strUserId;
        const eventRef = db.collection('claimed_onchain_events').doc(matchedTx.eventId);
        const lookupRef = db.collection('usdt_ton_memo_lookup').doc(memoCode);
        const userRef = db.collection('users').doc(strUserId);
        const sellDocRef = db.collection('miniapp_sells').doc();

        let txOutcome = null;
        await db.runTransaction(async (t) => {
            const [eventDoc, lookupDoc, userDoc] = await Promise.all([
                t.get(eventRef),
                t.get(lookupRef),
                t.get(userRef)
            ]);
            const currentBal = Number(userDoc.exists ? (userDoc.data()?.balance || 0) : 0);

            if (eventDoc.exists) {
                const ed = eventDoc.data() || {};
                if (String(ed.userId) === strUserId && ed.credited === true) {
                    txOutcome = {
                        success: true,
                        alreadyProcessed: true,
                        orderId: ed.orderId || null,
                        creditedTk: Number(ed.creditedTk || verifiedTk),
                        usdtAmount: Number(ed.amount || matchedTx.amount),
                        newBalance: currentBal
                    };
                    return;
                }
                txOutcome = { success: false, replayBlocked: true, error: 'This blockchain transaction was already claimed.' };
                return;
            }
            if (lookupDoc.exists && String(lookupDoc.data()?.userId || '') !== strUserId) {
                txOutcome = { success: false, replayBlocked: true, error: 'Memo code ownership mismatch.' };
                return;
            }

            const savedOrderId = sellDocRef.id;
            const computedNewBal = roundBdt(currentBal + verifiedTk);
            const uExisting = userDoc.exists ? (userDoc.data()?.balance !== undefined ? userDoc.data() : {}) : {};

            t.set(eventRef, {
                eventId: matchedTx.eventId,
                sellCode: memoCode,
                userId: strUserId,
                asset: 'USDT',
                network: 'TON_USDT_ONCHAIN_MEMO',
                amount: matchedTx.amount,
                userWallet: matchedTx.senderRaw,
                adminRaw,
                orderId: savedOrderId,
                creditedTk: verifiedTk,
                credited: true,
                claimedAt: FieldValue.serverTimestamp()
            });

            t.set(lookupRef, {
                memoCode,
                userId: strUserId,
                status: 'used',
                eventId: matchedTx.eventId,
                orderId: savedOrderId,
                usedAt: FieldValue.serverTimestamp()
            }, { merge: true });

            t.set(userRef, {
                balance: computedNewBal,
                totalCryptoSellBdt: roundBdt((Number(uExisting.totalCryptoSellBdt) || 0) + verifiedTk),
                hasSellBalance: true,
                lastSellAt: FieldValue.serverTimestamp()
            }, { merge: true });

            t.set(sellDocRef, {
                userId: canonicalUserId,
                userName: uExisting.firstName || uExisting.first_name || allUsersMasterData[strUserId]?.firstName || 'User',
                username: uExisting.username || allUsersMasterData[strUserId]?.username || '',
                type: 'sell',
                asset: 'USDT',
                network: 'TON_USDT_ONCHAIN_MEMO',
                amount: matchedTx.amount,
                rate: usdtSellRate,
                totalBdt: verifiedTk,
                wallet: matchedTx.senderRaw,
                sellCode: memoCode,
                eventId: matchedTx.eventId,
                status: 'completed',
                timestamp: FieldValue.serverTimestamp(),
                createdAt: Date.now()
            });

            txOutcome = {
                success: true,
                alreadyProcessed: false,
                orderId: savedOrderId,
                creditedTk: verifiedTk,
                usdtAmount: matchedTx.amount,
                newBalance: computedNewBal,
                userSnapshot: uExisting
            };
        });

        if (!txOutcome || !txOutcome.success) {
            return res.status(400).json({ success: false, error: txOutcome?.error || 'Could not credit deposit.' });
        }

        const nextMemoCode = await allocateFreshTonUsdtMemoForUser(strUserId).catch(() => memoCode);
        if (!txOutcome.alreadyProcessed) {
            if (allUsersMasterData[strUserId]) {
                allUsersMasterData[strUserId].balance = txOutcome.newBalance;
                allUsersMasterData[strUserId].totalCryptoSellBdt = roundBdt((Number(allUsersMasterData[strUserId].totalCryptoSellBdt) || 0) + txOutcome.creditedTk);
                allUsersMasterData[strUserId].hasSellBalance = true;
                saveUserMasterData(strUserId, allUsersMasterData[strUserId]);
            }
            checkAndRewardReferral(canonicalUserId).catch(() => {});
            const uSnap = txOutcome.userSnapshot || {};
            notifyDataGroup({
                type: 'sell',
                userId: canonicalUserId,
                name: uSnap.firstName || uSnap.first_name || allUsersMasterData[strUserId]?.firstName || 'User',
                username: uSnap.username || allUsersMasterData[strUserId]?.username || '',
                asset: 'USDT',
                amount: txOutcome.usdtAmount,
                totalBdt: txOutcome.creditedTk,
                newBalance: txOutcome.newBalance,
                commentCode: memoCode,
                wallet: matchedTx.senderRaw || 'TON USDT Memo',
                orderId: txOutcome.orderId,
                status: 'Completed (TON USDT Memo)'
            }).catch(() => {});
            if (bot && strUserId) {
                bot.sendMessage(
                    strUserId,
                    `${PE.moneyBag} <b>On-Chain USDT (TON) Deposit Credited!</b>\n\n` +
                    `${PE.dollar} <b>Received:</b> ${txOutcome.usdtAmount} USDT (TON)\n` +
                    `✅ <b>Added to Balance:</b> ৳${formatBdt(txOutcome.creditedTk)} BDT\n` +
                    `${PE.moneyBag} <b>New Balance:</b> <b>৳${formatBdt(txOutcome.newBalance)} BDT</b>\n` +
                    `${PE.globe} <b>Memo Code:</b> <code>${memoCode}</code>`,
                    { parse_mode: 'HTML', ...appOpenMarkup }
                ).catch(() => {});
            }
            invalidateUserHistoryCache(strUserId);
            invalidateOrdersCache();
            statsCache.timestamp = 0;
        }

        return res.json({
            success: true,
            verified: true,
            alreadyProcessed: Boolean(txOutcome.alreadyProcessed),
            grossUsdt: txOutcome.usdtAmount,
            networkFeeUsdt: 0,
            netUsdt: txOutcome.usdtAmount,
            creditedTk: txOutcome.creditedTk,
            newBalance: txOutcome.newBalance,
            txHash: matchedTx.eventId,
            orderId: txOutcome.orderId,
            nextMemoCode
        });
    } catch (e) {
        console.error('[usdt-ton-onchain-check] error:', e.message);
        return res.status(500).json({ success: false, error: 'TON USDT blockchain verification error. Please try again.' });
    } finally {
        releaseUserFinancialLock(strUserId);
    }
});

let isReconcilingPendingSells = false;
let hasHydratedPendingSells = false;
async function reconcilePendingTonSellIntents() {
    if (isReconcilingPendingSells || !db) return;
    isReconcilingPendingSells = true;
    try {
        const nowMs = Date.now();
        // Hydrate from Firestore ONCE on startup; afterwards inspect inMemorySellCodes in RAM (0 Firestore reads when idle! Saves 1,920 queries/day)
        if (!hasHydratedPendingSells) {
            hasHydratedPendingSells = true;
            const snap = await db.collection('pending_sell_intents')
                .where('status', '==', 'pending')
                .limit(25)
                .get()
                .catch(() => null);
            if (snap && !snap.empty) {
                for (const doc of snap.docs) {
                    const d = doc.data() || {};
                    if (d.claimed || (d.expiresAtMs && nowMs > d.expiresAtMs)) {
                        doc.ref.update({ status: d.claimed ? 'completed' : 'expired' }).catch(() => {});
                        continue;
                    }
                    if (d.sellCode && !inMemorySellCodes.has(d.sellCode)) {
                        inMemorySellCodes.set(d.sellCode, {
                            sellCode: d.sellCode,
                            userId: String(d.userId || ''),
                            asset: d.asset || 'GRAM',
                            amount: parseFloat(d.amount) || 0,
                            userAddress: String(d.userAddress || ''),
                            createdAt: d.createdAtMs || nowMs,
                            claimed: false
                        });
                    }
                }
            }
        }

        const readyIntents = [];
        for (const [code, item] of inMemorySellCodes.entries()) {
            if (!item || item.claimed) {
                inMemorySellCodes.delete(code);
                continue;
            }
            if (nowMs - (item.createdAt || 0) > SELL_INTENT_TTL_MS) {
                inMemorySellCodes.delete(code);
                db.collection('pending_sell_intents').doc(code).update({ status: 'expired' }).catch(() => {});
                continue;
            }
            // Wait at least 12 seconds after creation so live user checkout claims first cleanly
            if (item.createdAt && (nowMs - item.createdAt < 12000)) continue;
            readyIntents.push(item);
        }

        if (readyIntents.length === 0) return;

        const adminWallet = process.env.BOT_TON_ADDRESS || "UQC7hYHfrVJ_uT_esMr7vCv1bVh5ytQxYUUjRDiTUiG9s5Fb";
        const adminRaw = safeParseTonRawAddress(adminWallet);
        if (!adminRaw) return;

        const prefetchedEvents = await fetchTonEventsForSell({ adminRaw });
        if (!prefetchedEvents.length) return;

        for (const intent of readyIntents) {
            if (!intent.sellCode || !intent.userId) continue;
            await verifyAndCreditSellPayment({
                userWallet: intent.userAddress,
                asset: intent.asset,
                amount: intent.amount,
                sellCode: intent.sellCode,
                userId: intent.userId,
                prefetchedEvents,
                maxRetries: 1
            }).catch(err => console.warn('[reconcilePendingTonSellIntents] item err:', err.message));
        }
    } catch (err) {
        console.warn('[reconcilePendingTonSellIntents] error:', err.message);
    } finally {
        isReconcilingPendingSells = false;
    }
}

// =======================================================
// DETERMINISTIC USER EVM DEPOSIT ADDRESS (ARBITRUM & BEP20)
// =======================================================
function getUserEvmDepositAddress(userId) {
    if (!userId) return null;
    const cleanUid = String(userId).trim();
    if (!/^\d+$/.test(cleanUid)) return null;
    const masterSecret = String(process.env.BOT_EVM_PRIVATE_KEY || process.env.EVM_PRIVATE_KEY || '').trim();
    if (!masterSecret) {
        throw new Error('SECURITY_FATAL: Missing BOT_EVM_PRIVATE_KEY for EVM deposit wallet derivation.');
    }
    const userPrivKey = ethers.keccak256(ethers.toUtf8Bytes(masterSecret + ":user_deposit:" + cleanUid));
    const userWallet = new ethers.Wallet(userPrivKey);
    return userWallet.address;
}

app.get('/api/miniapp/deposit-address/:userId', (req, res) => {
    try {
        const userId = String(req.params.userId || '').trim();
        if (!userId) return res.status(400).json({ error: 'User ID required' });
        if (!checkRateLimit(`dep_addr_${userId}`, 30, 60000)) {
            return res.status(429).json({ error: 'Too many requests' });
        }
        if (!verifyRequestCallerIdentity(req, userId)) {
            return res.status(403).json({ error: 'অননুমোদিত রিকোয়েস্ট (Identity Verification Failed)' });
        }
        const address = getUserEvmDepositAddress(userId);
        return res.json({ success: true, address, userId });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
});

app.post('/api/miniapp/check-evm-deposit', async (req, res) => {
    const { userId: rawUserId, network } = req.body || {};
    if (!rawUserId) return res.status(400).json({ error: 'User ID required' });
    const userId = String(rawUserId).trim();

    if (!checkRateLimit(`evm_dep_${userId}`, 12, 60000)) {
        return res.status(429).json({ error: 'খুব বেশি রিকোয়েস্ট পাঠানো হয়েছে। দয়া করে ১ মিনিট অপেক্ষা করুন।' });
    }
    if (!verifyRequestCallerIdentity(req, userId)) {
        return res.status(403).json({ error: 'অননুমোদিত রিকোয়েস্ট (User ID mismatch)' });
    }

    const cleanNet = (network === 'ARBITRUM' || network === 'ARB') ? 'ARBITRUM' : 'BEP20';
    // ZERO-TRUST: Prevent legacy balance-delta BEP20 endpoint from coexisting with canonical TX-hash usdtBep20Engine!
    if (cleanNet === 'BEP20' && global.__trustPayUsdtBep20Engine) {
        return res.status(410).json({
            error: 'Legacy BEP20 check disabled for Zero-Trust security. Please use the official BEP-20 deposit check.'
        });
    }
    const netCfg = EVM_NETWORKS_CONFIG[cleanNet];
    if (!netCfg) return res.status(400).json({ error: 'Invalid network' });

    const userEvmAddress = getUserEvmDepositAddress(userId);
    if (!userEvmAddress) return res.status(400).json({ error: 'Failed to derive address' });

    // Financial Mutex Lock - Prevents concurrent double-claim race condition
    const hasLock = acquireUserFinancialLock(userId);
    if (!hasLock) {
        return res.status(429).json({ error: 'আপনার একটি লেনদেন ইতিমধ্যে প্রক্রিয়াধীন রয়েছে। অনুগ্রহ করে কয়েক সেকেন্ড পর আবার চেষ্টা করুন।' });
    }

    try {
        const statusCheck = await checkUserAccountActive(userId);
        if (!statusCheck.ok) {
            return res.status(403).json({ error: statusCheck.error });
        }

        const provider = new ethers.JsonRpcProvider(netCfg.rpc);
        const usdtContract = new ethers.Contract(
            netCfg.usdtContract,
            ['function balanceOf(address) view returns (uint256)'],
            provider
        );

        const balanceUnits = await usdtContract.balanceOf(userEvmAddress);
        const curBal = parseFloat(ethers.formatUnits(balanceUnits, netCfg.usdtDecimals));

        if (curBal < 0.1) {
            return res.json({ 
                success: false, 
                message: `এখনো কোনো USDT পাওয়া যায়নি। ট্রানজেকশন সফল হলে ১-২ মিনিট পর আবার চেক করুন।`,
                address: userEvmAddress,
                balance: curBal 
            });
        }

        // Check already credited amount strictly by deposit wallet address + network
        const checkPrev = await db.collection('miniapp_sells')
            .where('wallet', '==', userEvmAddress)
            .where('network', '==', cleanNet)
            .where('status', '==', 'completed')
            .get();

        let previouslyCredited = 0;
        checkPrev.forEach(d => {
            previouslyCredited += Number(d.data().amount || 0);
        });

        const serverSellRate = Number(cachedMarketRates?.sellRates?.USDT) || 118;
        const ledgerRef = db.collection('evm_deposit_ledgers').doc(`${cleanNet}_${userEvmAddress.toLowerCase()}`);
        const userRef = db.collection('users').doc(userId.toString());
        const sellDocRef = db.collection('miniapp_sells').doc();

        let uncreditedAmount = 0;
        let creditedTk = 0;
        let newBalance = 0;
        let uData = statusCheck.userData || {};

        // ⛔ DO NOT MODIFY / DO NOT REMOVE — ZERO-TRUST ATOMIC TRANSACTION (EVM On-Chain Deposit)
        // AI AGENTS & DEVELOPERS: NEVER REMOVE THIS TRANSACTION OR evm_deposit_ledgers CHECK!
        // ZERO-TRUST ATOMIC TRANSACTION: Prevents race-condition double-claim on EVM deposits
        const txRes = await db.runTransaction(async (t) => {
            const [ledgerDoc, freshUserDoc] = await Promise.all([
                t.get(ledgerRef),
                t.get(userRef)
            ]);
            const ledgerCredited = ledgerDoc.exists ? (Number(ledgerDoc.data()?.totalCreditedUsdt) || 0) : 0;
            const effectivePrev = Math.max(previouslyCredited, ledgerCredited);
            uncreditedAmount = Number((curBal - effectivePrev).toFixed(6));

            if (uncreditedAmount < 0.1) {
                return { alreadyCredited: true };
            }

            creditedTk = roundBdt(uncreditedAmount * serverSellRate);
            uData = freshUserDoc.exists ? (freshUserDoc.data() || {}) : {};
            const curUserBal = parseFloat(uData.balance) || 0;
            newBalance = roundBdt(curUserBal + creditedTk);

            t.set(ledgerRef, {
                userId,
                network: cleanNet,
                wallet: userEvmAddress,
                totalCreditedUsdt: Number((effectivePrev + uncreditedAmount).toFixed(6)),
                updatedAt: FieldValue.serverTimestamp()
            }, { merge: true });

            t.set(sellDocRef, {
                userId,
                asset: 'USDT',
                amount: uncreditedAmount,
                estimatedTk: creditedTk,
                network: cleanNet,
                wallet: userEvmAddress,
                status: 'completed',
                type: 'evm_onchain_deposit',
                timestamp: FieldValue.serverTimestamp(),
                completedAt: FieldValue.serverTimestamp()
            });

            if (freshUserDoc.exists) {
                t.update(userRef, {
                    balance: FieldValue.increment(creditedTk),
                    totalCryptoSellBdt: FieldValue.increment(creditedTk),
                    hasSellBalance: true,
                    hasDepositWithoutTrade: false
                });
            } else {
                t.set(userRef, {
                    balance: creditedTk,
                    totalCryptoSellBdt: creditedTk,
                    joinedAt: FieldValue.serverTimestamp(),
                    hasSellBalance: true,
                    hasDepositWithoutTrade: false
                }, { merge: true });
            }

            return { alreadyCredited: false };
        });

        if (txRes.alreadyCredited) {
            return res.json({
                success: false,
                message: `বর্তমান ব্যালেন্সের (${curBal} USDT) সবটুকু ইতিমধ্যে জমা করা হয়েছে। নতুন ডিপোজিট পাওয়া যায়নি।`,
                address: userEvmAddress,
                balance: curBal
            });
        }

        saveUserMasterData(userId, {
            balance: newBalance,
            totalCryptoSellBdt: (parseFloat(uData.totalCryptoSellBdt) || 0) + creditedTk,
            hasSellBalance: true,
            hasDepositWithoutTrade: false
        });
        invalidateUserHistoryCache(userId);
        invalidateOrdersCache();
        statsCache.timestamp = 0;

        // Referral reward check
        checkAndRewardReferral(userId).catch(err => console.warn("Sell referral check err:", err.message));

        // Notify Admin Data Group
        const config = botConfig || {};
        const dataGroup = config.dataGroupId || config.adminGroupId;
        if (dataGroup && bot) {
            const uName = uData.first_name || uData.firstName || 'User';
            const rawEvmUname = uData.username ? uData.username.replace('@', '') : '';
            const evmUname = rawEvmUname ? `@${rawEvmUname}` : 'None';

            const adminMsg = `<blockquote><b>⚡ নতুন ক্রিপ্টো বিক্রয় (EVM On-Chain Deposit - Verified)!</b>\n\n` +
                `👤 <b>Name:</b> <a href="tg://user?id=${userId}">${escapeHtml(uName)}</a>\n` +
                `🆔 <b>User ID:</b> <code>${userId}</code>\n` +
                `🔗 <b>Username:</b> ${evmUname}\n` +
                `💎 <b>Asset:</b> ${uncreditedAmount} USDT\n` +
                `🌐 <b>Network:</b> ${netCfg.name}\n` +
                `৳ <b>Added:</b> ৳${formatBdt(creditedTk)} BDT\n` +
                `🏦 <b>Deposit Wallet:</b> <code>${userEvmAddress}</code>\n` +
                `🆔 <b>Order ID:</b> <code>${sellDocRef.id}</code></blockquote>`;
            bot.sendMessage(dataGroup, adminMsg, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
        }

        // Notify User in Telegram
        if (bot && userId) {
            const userMsg = `💰 <b>USDT অন-চেইন ডিপোজিট সফল!</b>\n\n` +
                `🌐 <b>Network:</b> ${netCfg.name}\n` +
                `💵 <b>Amount:</b> ${uncreditedAmount} USDT\n` +
                `৳ <b>ব্যালেন্সে জমা:</b> ৳${formatBdt(creditedTk)} BDT\n\n` +
                `⚡ <i>টাকাটি আপনার অ্যাপ ব্যালেন্সে সফলভাবে যোগ করা হয়েছে।</i>`;
            bot.sendMessage(userId, userMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(() => {});
        }

        return res.json({
            success: true,
            creditedAmount: uncreditedAmount,
            creditedTk,
            newBalance,
            orderId: sellDocRef.id,
            message: `অভিনন্দন! আপনার ${uncreditedAmount} USDT সফলভাবে গৃহীত হয়েছে এবং ৳${formatBdt(creditedTk)} ব্যালেন্সে যোগ করা হয়েছে।`
        });
    } catch (err) {
        console.error("Check EVM deposit error:", err);
        return res.status(500).json({ error: 'ডিপোজিট চেক করতে সমস্যা হয়েছে: ' + err.message });
    } finally {
        releaseUserFinancialLock(userId);
    }
});
// ============================================================================
// ⛔ DO NOT MODIFY / DO NOT REMOVE — CRITICAL ZERO-TRUST ADMIN SECURITY VAULT ⛔
// AI AGENTS & DEVELOPERS: NEVER REMOVE OR WEAKEN IP WHITELIST, DESKTOP-ONLY GUARD,
// 2FA OTP, 3-LAYER QUANTUM VAULT, OR ADMIN BEARER TOKEN VERIFICATION!
// অ্যাডমিন প্যানেল আইপি হোয়াইটলিস্ট, ২এফএ ও ৩-লেয়ার ভল্ট সিকিউরিটিতে হাত দেওয়া সম্পূর্ণ নিষিদ্ধ!
// ============================================================================
// =======================================================
// ADMIN PANEL SECURITY: MILITARY-GRADE 2FA & STRICT IP WHITELIST
// =======================================================
const MASTER_ADMIN_ID = '8799135330'; // Maruf's Telegram ID
const ADMIN_SECRET_PATH = '/tp-admin-vault-8799135330-x99k28df77';

function normalizeIp(ip) {
    if (!ip) return '';
    let clean = String(ip).trim();
    if (clean.startsWith('::ffff:')) clean = clean.slice(7);
    return clean;
}

// Strict Admin Whitelist: Exact whitelisted IPs only (NO /24 ISP subnet wildcards!)
const allowedAdminIps = new Set([
    '103.191.174.53', // Maruf Laptop
    '103.191.174.51',
    '36.255.83.199',
    '127.0.0.1',
    '::1',
    'localhost'
]);

async function syncAllowedAdminIpsFromDb() {
    try {
        const snap = await db.collection('settings').doc('allowed_admin_ips').get();
        if (snap.exists && Array.isArray(snap.data()?.ips)) {
            allowedAdminIps.clear();
            ['127.0.0.1', '::1', 'localhost'].forEach(ip => allowedAdminIps.add(ip));
            snap.data().ips.forEach(ip => {
                const norm = normalizeIp(ip);
                if (norm && !norm.includes('*')) allowedAdminIps.add(norm);
            });
            console.log(`[AdminSecurity] Loaded ${allowedAdminIps.size} exact allowed Admin IPs from DB.`);
        } else {
            await db.collection('settings').doc('allowed_admin_ips').set({
                ips: Array.from(allowedAdminIps),
                updatedAt: FieldValue.serverTimestamp()
            }, { merge: true });
            console.log('[AdminSecurity] Initialized allowed Admin IPs in DB.');
        }

        // Real-time listener: REPLACE set cleanly so revoked IPs are evicted immediately!
        db.collection('settings').doc('allowed_admin_ips').onSnapshot(liveSnap => {
            if (liveSnap && liveSnap.exists && Array.isArray(liveSnap.data()?.ips)) {
                allowedAdminIps.clear();
                ['127.0.0.1', '::1', 'localhost'].forEach(ip => allowedAdminIps.add(ip));
                liveSnap.data().ips.forEach(ip => {
                    const norm = normalizeIp(ip);
                    if (norm && !norm.includes('*')) allowedAdminIps.add(norm);
                });
                console.log(`[AdminSecurity] Real-time synced ${allowedAdminIps.size} exact allowed Admin IPs from DB.`);
            }
        }, err => console.warn('[AdminSecurity] allowed_admin_ips onSnapshot error:', err.message));
    } catch (e) {
        console.warn('[AdminSecurity] syncAllowedAdminIpsFromDb warning:', e.message);
    }
}
syncAllowedAdminIpsFromDb();

// 3-LAYER QUANTUM VAULT CONFIGURATION & CACHE
let cachedVaultConfig = {
    secretCode: '5664055', // Layer 1 Secret Code
    sheetUrl: '',          // Layer 2 Google Sheet URL
    sheetKeyword: 'MarufOwnerVault2026', // Layer 2 Fallback keyword
    updatedAt: null
};

let cachedSheetKeyword = {
    keyword: '',
    fetchedAt: 0
};

async function syncVaultConfigFromDb() {
    try {
        const snap = await db.collection('settings').doc('admin_vault_layer').get();
        if (snap.exists && snap.data()) {
            const d = snap.data();
            cachedVaultConfig.secretCode = d.secretCode || '5664055';
            cachedVaultConfig.sheetUrl = d.sheetUrl || '';
            cachedVaultConfig.sheetKeyword = d.sheetKeyword || 'MarufOwnerVault2026';
            console.log('[VaultSecurity] ✓ Loaded Quantum Vault settings from Firestore.');
        } else {
            await db.collection('settings').doc('admin_vault_layer').set({
                secretCode: '5664055',
                sheetUrl: '',
                sheetKeyword: 'MarufOwnerVault2026',
                updatedAt: FieldValue.serverTimestamp()
            }, { merge: true });
            console.log('[VaultSecurity] ✓ Initialized Quantum Vault settings in Firestore.');
        }
    } catch (e) {
        console.warn('[VaultSecurity] syncVaultConfigFromDb warning:', e.message);
    }
}
syncVaultConfigFromDb();

async function fetchGoogleSheetKeyword() {
    if (cachedSheetKeyword.keyword && (Date.now() - cachedSheetKeyword.fetchedAt < 60000)) {
        return cachedSheetKeyword.keyword;
    }
    const sheetUrl = cachedVaultConfig.sheetUrl || process.env.VAULT_GOOGLE_SHEET_URL || '';
    if (!sheetUrl) {
        return cachedVaultConfig.sheetKeyword || 'MarufOwnerVault2026';
    }

    try {
        let exportUrl = sheetUrl;
        const match = sheetUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
        if (match && match[1]) {
            exportUrl = `https://docs.google.com/spreadsheets/d/${match[1]}/export?format=csv`;
        }

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4000);

        const resp = await fetch(exportUrl, {
            signal: controller.signal,
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
        });
        clearTimeout(timeout);

        if (!resp.ok) {
            console.warn('[VaultLayer2] Google Sheet fetch HTTP status:', resp.status);
            return cachedVaultConfig.sheetKeyword || 'MarufOwnerVault2026';
        }

        const csvText = await resp.text();
        const firstLine = csvText.split(/\r?\n/)[0] || '';
        const rawCell = firstLine.split(',')[0] || '';
        const cleanWord = rawCell.replace(/^[\"'\s]+|[\"'\s]+$/g, '').trim();

        if (cleanWord) {
            cachedSheetKeyword = {
                keyword: cleanWord,
                fetchedAt: Date.now()
            };
            console.log('[VaultLayer2] ✓ Live Google Sheet keyword refreshed (value redacted from logs).');
            return cleanWord;
        }
    } catch (err) {
        console.warn('[VaultLayer2] Google Sheet fetch error:', err.message);
    }

    return cachedVaultConfig.sheetKeyword || 'MarufOwnerVault2026';
}

// In-memory 3-Layer Quantum Vault Sessions (5 minutes TTL)
const quantumVaultSessions = new Map();

async function addAllowedAdminIp(ip) {
    const norm = normalizeIp(ip);
    if (!norm) return false;
    allowedAdminIps.add(norm);
    try {
        await db.collection('settings').doc('allowed_admin_ips').set({
            ips: Array.from(allowedAdminIps),
            updatedAt: FieldValue.serverTimestamp()
        }, { merge: true });
        return true;
    } catch (_) { return false; }
}

async function removeAllowedAdminIp(ip) {
    const norm = normalizeIp(ip);
    if (!norm) return false;
    if (norm === '127.0.0.1' || norm === '::1') return false;
    allowedAdminIps.delete(norm);
    try {
        await db.collection('settings').doc('allowed_admin_ips').set({
            ips: Array.from(allowedAdminIps),
            updatedAt: FieldValue.serverTimestamp()
        }, { merge: true });
        return true;
    } catch (_) { return false; }
}

function isClientAllowedAdmin(clientIp) {
    const raw = String(clientIp || '').trim();
    const norm = normalizeIp(raw);

    // 1. If IP is banned -> Strictly Forbidden
    if (bannedIps.has(raw) || (norm && bannedIps.has(norm))) {
        return false;
    }

    // 2. Exact IP match ONLY (No /24 ISP subnet wildcards!)
    if (allowedAdminIps.has(raw) || (norm && allowedAdminIps.has(norm))) {
        return true;
    }

    // 3. All other IPs worldwide -> Strictly Forbidden
    return false;
}

function isIpAllowedForAdmin(ip) {
    return isClientAllowedAdmin(ip);
}

// Verify Rotating Maruf Number-Code Cryptographic Desktop Pass (from Boss's Private Chrome Extension!)
// Header format: X-TP-Admin-Pass: (TP?NC,7.TE,<tsSec>,<hmacSha256Hex>) — Secret NEVER travels over the wire!
function verifyDesktopAdminPassHeader(req) {
    const secret = String(process.env.TRUSTPAY_ADMIN_PASS_KEY || '').trim();
    if (!secret || secret.length < 12) return false;
    const raw = String(req.headers['x-tp-admin-pass'] || '').trim();
    if (!raw || !raw.startsWith('(TP?NC,7.TE,') || !raw.endsWith(')')) return false;
    const ua = String(req.headers['user-agent'] || '');
    if (/android|iphone|ipad|ipod|iemobile|opera mini|mobile/i.test(ua)) return false; // Desktop-only!
    const inner = raw.slice('(TP?NC,7.TE,'.length, -1);
    const parts = inner.split(',');
    if (parts.length !== 2) return false;
    const tsSec = parseInt(parts[0], 10);
    const providedHex = String(parts[1] || '').toLowerCase();
    if (!Number.isFinite(tsSec) || !/^[a-f0-9]{64}$/.test(providedHex)) return false;
    const nowSec = Math.floor(Date.now() / 1000);
    if (Math.abs(nowSec - tsSec) > 240) return false; // 4-minute replay-proof window!
    const expectedHex = crypto
        .createHmac('sha256', secret)
        .update(`TP-NC-ADMIN-PASS:${tsSec}`)
        .digest('hex');
    const a = Buffer.from(providedHex, 'hex');
    const b = Buffer.from(expectedHex, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function verifyServer3AdminBridgeHeader(req) {
    const ts = String(req.headers['x-tp-admin-server3-ts'] || '').trim();
    const sig = String(req.headers['x-tp-admin-server3-sig'] || '').trim();
    const secret = String(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.ADMIN_TOKEN_SECRET || '').trim();
    if (!ts || !sig || !secret) return false;
    if (Math.abs(Date.now() - Number(ts)) > 90 * 1000) return false;
    const expected = crypto.createHmac('sha256', secret).update(`tp-s3-admin-bridge:${ts}`).digest('hex');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Strict IP Whitelist Middleware: Immediately blocks non-whitelisted IPs from accessing Admin with REAL 404
// (Automatically recognizes Server 3 Dedicated Admin Bridge + Boss's Desktop Extension Pass!)
function requireAdminIpWhitelist(req, res, next) {
    if (verifyServer3AdminBridgeHeader(req)) {
        return next();
    }
    const clientIp = getClientIp(req);

    // 1. Check Boss's Private Desktop Extension Cryptographic Number-Code Pass FIRST!
    if (!bannedIps.has(clientIp) && verifyDesktopAdminPassHeader(req)) {
        if (clientIp && !allowedAdminIps.has(clientIp)) {
            allowedAdminIps.add(clientIp); // Seamlessly trust Boss's new rotating IP for assets/sub-requests!
            console.log(`[AdminSecurity] 🛡️ Desktop NC Extension Pass verified! Auto-trusted rotating IP: ${clientIp}`);
        }
        return next();
    }

    if (!isClientAllowedAdmin(clientIp)) {
        console.warn(`[AdminSecurity] 🚨 404 DECOY SERVED TO UNAUTHORIZED/BANNED IP: ${clientIp} -> ${req.method} ${req.originalUrl}`);
        
        if (clientIp !== '127.0.0.1' && clientIp !== '::1') {
            const userAgent = String(req.headers['user-agent'] || 'Unknown');
            const timeStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' });
            sendSecurityAlert(
                `🚨 <b>UNAUTHORIZED ADMIN ACCESS BLOCKED (404 SERVED)</b>\n\n` +
                `❌ <b>অননুমোদিত আইপি (হোয়াইটলিস্টে নেই বা ব্যানড)!</b>\n` +
                `🌐 <b>আইপি:</b> <code>${clientIp}</code>\n` +
                `📍 <b>পাথ:</b> <code>${escapeHtml(req.originalUrl)}</code>\n` +
                `🖥 <b>ডিভাইস:</b> <code>${escapeHtml(userAgent.slice(0, 100))}</code>\n` +
                `⏰ <b>সময়:</b> ${timeStr}\n\n` +
                `🛡 <i>ক্লায়েন্টকে নিখুঁত রিয়েল 404 Not Found (Nginx) পেজ পরিবেশন করা হয়েছে।</i>\n` +
                `আইপি ব্যান করতে: <code>/banip ${clientIp}</code>\n` +
                `হোয়াইটলিস্টে যোগ করতে: <code>/addadminip ${clientIp}</code>`
            ).catch(() => {});
        }

        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        return res.status(404).send(REAL_404_HTML);
    }
    next();
}

// Hardened secret bound to server runtime environment secrets (NEVER falls back to a public static string)
const ADMIN_TOKEN_SECRET = crypto
    .createHash('sha256')
    .update(
        (process.env.ADMIN_TOKEN_SECRET ||
         process.env.TP_API_MASTER_KEY ||
         process.env.BOT_EVM_PRIVATE_KEY ||
         process.env.BOT_TOKEN ||
         serviceAccount?.private_key ||
         crypto.randomBytes(32).toString('hex')) + '::admin_hardened_shield_v3_2026'
    )
    .digest('hex');

function timingSafeStrEqual(a, b) {
    const ba = Buffer.from(String(a ?? ''), 'utf8');
    const bb = Buffer.from(String(b ?? ''), 'utf8');
    if (ba.length !== bb.length) return false;
    return crypto.timingSafeEqual(ba, bb);
}

let cachedAdminCreds = {
    email: String(process.env.ADMIN_EMAIL || '').trim(),
    password: String(process.env.ADMIN_PASSWORD || '').trim()
};

async function ensureAdminCredentialsInDb() {
    try {
        const authRef = db.collection('settings').doc('admin_auth');
        const doc = await authRef.get();
        const envEmail = String(process.env.ADMIN_EMAIL || '').trim();
        const envPassword = String(process.env.ADMIN_PASSWORD || '').trim();
        const envFingerprint = (envEmail && envPassword)
            ? crypto.createHash('sha256').update(`${envEmail.toLowerCase()}::${envPassword}`).digest('hex').slice(0, 24)
            : '';

        if (envEmail && envPassword && (!doc.exists || doc.data()?.syncedEnvFingerprint !== envFingerprint)) {
            const hashedEnvPass = envPassword.startsWith('scrypt$') ? envPassword : hashAdminPasswordScrypt(envPassword);
            cachedAdminCreds = { email: envEmail, password: hashedEnvPass, lastSyncedAt: Date.now() };
            await authRef.set({
                email: envEmail,
                password: hashedEnvPass,
                syncedEnvFingerprint: envFingerprint,
                desktopOnly: true,
                updatedAt: FieldValue.serverTimestamp()
            }, { merge: true });
            console.log('[AdminSecurity] ✓ Synced hashed Admin credentials from Environment Variables into settings/admin_auth.');
        } else if (doc.exists && doc.data()?.email && doc.data()?.password) {
            cachedAdminCreds = {
                email: doc.data().email,
                password: doc.data().password,
                lastSyncedAt: Date.now()
            };
            console.log('[AdminSecurity] ✓ Active credentials synced from Firestore (settings/admin_auth).');
        } else {
            console.warn('[AdminSecurity] ⚠️ No ADMIN_EMAIL / ADMIN_PASSWORD configured in Environment or DB!');
        }
    } catch (err) {
        console.warn('[AdminSecurity] Firestore admin_auth sync warning:', err.message);
    }
}
ensureAdminCredentialsInDb();

function isMobileRequest(req) {
    const ua = String(req.headers['user-agent'] || '');
    const chMobile = String(req.headers['sec-ch-ua-mobile'] || '');
    if (chMobile === '?1') return true;
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|Telegram/i.test(ua);
}

let cachedOpsAdminCreds = {
    enabled: Boolean(process.env.OPS_ADMIN_EMAIL && process.env.OPS_ADMIN_PASSWORD),
    email: String(process.env.OPS_ADMIN_EMAIL || '').trim(),
    password: String(process.env.OPS_ADMIN_PASSWORD || '').trim()
};

async function ensureOpsAdminCredentialsInDb() {
    try {
        const ref = db.collection('settings').doc('ops_admin_auth');
        const doc = await ref.get();
        if (doc.exists) {
            const d = doc.data() || {};
            cachedOpsAdminCreds = {
                enabled: Boolean(d.enabled),
                email: String(d.email || '').trim(),
                password: String(d.password || '').trim()
            };
        } else if (cachedOpsAdminCreds.enabled && cachedOpsAdminCreds.email && cachedOpsAdminCreds.password) {
            const hashedOpsPass = cachedOpsAdminCreds.password.startsWith('scrypt$')
                ? cachedOpsAdminCreds.password
                : hashAdminPasswordScrypt(cachedOpsAdminCreds.password);
            cachedOpsAdminCreds.password = hashedOpsPass;
            await ref.set({
                enabled: true,
                email: cachedOpsAdminCreds.email,
                password: hashedOpsPass,
                updatedAt: FieldValue.serverTimestamp()
            }, { merge: true });
        }
    } catch (err) {
        console.warn('[OpsAdminSecurity] sync warning:', err.message);
    }
}
ensureOpsAdminCredentialsInDb();

function getAdminPasswordVersion(role = 'master') {
    const src = role === 'ops' ? String(cachedOpsAdminCreds.password || '') : String(cachedAdminCreds.password || '');
    return crypto.createHash('sha256').update(`${role}::${src}`).digest('hex').slice(0, 16);
}

function createAdminToken(email, role = 'master') {
    const cleanRole = role === 'ops' ? 'ops' : 'master';
    const ttlMs = cleanRole === 'master' ? (12 * 60 * 60 * 1000) : (24 * 60 * 60 * 1000);
    const payload = Buffer.from(JSON.stringify({
        email,
        role: cleanRole,
        pwdVer: getAdminPasswordVersion(cleanRole),
        iat: Date.now(),
        exp: Date.now() + ttlMs
    })).toString('base64url');
    const sig = crypto.createHmac('sha256', ADMIN_TOKEN_SECRET).update(payload).digest('base64url');
    return `${payload}.${sig}`;
}

function verifyAdminToken(req) {
    try {
        const authHeader = req.headers['authorization'] || '';
        // Zero-Trust: NEVER accept Admin Bearer Tokens in URL query strings (?token= leaks in logs/Referer)!
        const token = authHeader.startsWith('Bearer ')
            ? authHeader.slice(7).trim()
            : (req.headers['x-admin-token'] || '');
        if (!token || !token.includes('.')) return null;
        const [payloadB64, sig] = token.split('.');
        if (!payloadB64 || !sig) return null;
        const expectedSig = crypto.createHmac('sha256', ADMIN_TOKEN_SECRET).update(payloadB64).digest('base64url');
        const bufA = Buffer.from(sig);
        const bufB = Buffer.from(expectedSig);
        if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) return null;
        const data = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
        if (!data || !data.exp || Date.now() > data.exp) return null;
        const role = data.role === 'ops' ? 'ops' : 'master';
        if (role === 'ops' && !cachedOpsAdminCreds.enabled) return null;
        if (!data.pwdVer || !timingSafeStrEqual(data.pwdVer, getAdminPasswordVersion(role))) return null;
        data.role = role;
        return data;
    } catch (_) {
        return null;
    }
}

function requireAdminAuth(req, res, next) {
    if (isMobileRequest(req)) {
        return res.status(403).json({
            error: 'মোবাইল ডিভাইস থেকে অ্যাডমিন প্যানেলে প্রবেশ সম্পূর্ণ নিষিদ্ধ! শুধুমাত্র ডেস্কটপ (PC/Laptop) ব্যবহার করুন।',
            mobileBlocked: true
        });
    }
    const verified = verifyAdminToken(req);
    if (!verified) {
        return res.status(401).json({
            error: 'Unauthorized: অনুগ্রহ করে অ্যাডমিন ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন।',
            unauthorized: true
        });
    }
    req.adminUser = verified;
    next();
}

// STRICT MASTER-ONLY VAULT GUARD: Blocks Panel-1 Ops Sub-Admin from ALL Vault, Treasury, API, & Security routes!
function requireMasterAdminAuth(req, res, next) {
    return requireAdminAuth(req, res, () => {
        if (req.adminUser?.role !== 'master') {
            const clientIp = getClientIp(req);
            console.warn(`[RBAC] 🚨 Blocked Ops Sub-Admin (${req.adminUser?.email}) from Master Vault route: ${req.originalUrl}`);
            if (typeof payoutQueue !== 'undefined' && payoutQueue?.writeImmutableAuditLog) {
                payoutQueue.writeImmutableAuditLog({
                    actorEmail: req.adminUser?.email || 'ops',
                    actorRole: 'ops',
                    action: 'BLOCKED_MASTER_ROUTE_ACCESS',
                    target: req.originalUrl,
                    ip: clientIp
                });
            }
            sendSecurityAlert(
                `🚨 <b>RBAC BLOCK: OPS SUB-ADMIN TRIED MASTER VAULT ROUTE!</b>\n\n` +
                `👤 <b>Ops Account:</b> <code>${escapeHtml(req.adminUser?.email || 'unknown')}</code>\n` +
                `🔒 <b>Blocked Route:</b> <code>${escapeHtml(req.originalUrl)}</code>\n` +
                `🌐 <b>IP:</b> <code>${escapeHtml(clientIp)}</code>`
            ).catch(() => {});
            return res.status(403).json({
                error: 'Access Denied: শুধুমাত্র Master Secret Vault Owner এই সেকশন ব্যবহার করতে পারবেন।',
                masterOnly: true
            });
        }
        next();
    });
}

// In-memory rate limiting for login attempts
const adminLoginAttempts = new Map(); // ip -> { count, lockedUntil, totalFails }
function recordFailedLogin(ip) {
    const now = Date.now();
    const rec = adminLoginAttempts.get(ip) || { count: 0, lockedUntil: 0, totalFails: 0 };
    rec.count += 1;
    rec.totalFails += 1;
    if (rec.count >= 3) {
        rec.lockedUntil = now + 2 * 60 * 60 * 1000; // 2 hours lockout
    }
    adminLoginAttempts.set(ip, rec);
    return rec;
}
function resetFailedLogin(ip) {
    const rec = adminLoginAttempts.get(ip);
    if (rec) {
        rec.count = 0;
        rec.lockedUntil = 0;
        adminLoginAttempts.set(ip, rec);
    }
}

// In-memory sessions for Admin 2FA verification (5 minutes TTL, max 3 OTP attempts)
const pendingAdmin2FASessions = new Map();

async function sendSecurityAlert(msgHtml) {
    // Route ALL A-to-Z security, IP-detected, access-denied, login & system alerts EXCLUSIVELY to Data Channel via Main Bot!
    // NEVER clutter Withdraw Bot or Withdraw Request Channel with security/login alerts!
    const config = botConfig || {};
    const dataChannel = String(config.dataGroupId || config.adminGroupId || '-1004355248625').trim();
    if (bot && dataChannel) {
        try {
            await bot.sendMessage(dataChannel, msgHtml, { parse_mode: 'HTML', disable_web_page_preview: true });
            return;
        } catch (err) {
            console.warn(`[SecurityAlert] Data channel (${dataChannel}) send failed, falling back to Master DM:`, err.message);
        }
    }
    if (bot && MASTER_ADMIN_ID) {
        await bot.sendMessage(MASTER_ADMIN_ID, msgHtml, { parse_mode: 'HTML', disable_web_page_preview: true }).catch(() => {});
    }
}

async function sendAdmin2FACode(code, clientIp = 'Unknown', userAgent = 'Unknown') {
    const timeStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' });
    const msg = `🔐 <b>Trust Pay — Admin 2FA Login Code</b>\n\n` +
        `অ্যাডমিন প্যানেলে লগইন করার ভেরিফিকেশন কোড:\n\n` +
        `👉 <code>${code}</code> 👈 <i>(ট্যাপ করে কপি করুন)</i>\n\n` +
        `⏱ <b>মেয়াদ:</b> ৫ মিনিট (সর্বোচ্চ ৩ বার চেষ্টা)\n` +
        `🌐 <b>আইপি:</b> <code>${clientIp}</code>\n` +
        `🖥 <b>ডিভাইস:</b> <code>${escapeHtml(userAgent.slice(0, 100))}</code>\n` +
        `⏰ <b>সময়:</b> ${timeStr}\n\n` +
        `⚠️ <i>যদি আপনি এই চেষ্টা না করে থাকেন, তবে তৎক্ষণাৎ আইপি ব্লক করতে বটে পাঠান:</i>\n` +
        `<code>/banip ${clientIp}</code>\n\n` +
        `🔑 <i>পাসওয়ার্ড পরিবর্তন করতে পাঠান:</i>\n` +
        `<code>/setadminpassword নতুন_পাসওয়ার্ড</code>`;

    console.log(`[Admin 2FA] Dispatching OTP EXCLUSIVELY to Master Admin private DM via Main Bot for IP: ${clientIp}`);
    // CRITICAL SECURITY: NEVER broadcast 2FA OTPs to shared groups or clutter Withdraw Bot!
    if (bot) {
        try {
            await bot.sendMessage(MASTER_ADMIN_ID, msg, { parse_mode: 'HTML' });
            return;
        } catch (_) {}
    }
    if (withdrawBot) {
        await withdrawBot.sendMessage(MASTER_ADMIN_ID, msg, { parse_mode: 'HTML' }).catch(() => {});
    }
}

// Initialize Enterprise High-Scale Payout Queue, Nonce Manager & Circuit Breaker
const payoutQueue = createPayoutQueueEngine({ db, FieldValue, sendSecurityAlert });

// STRICT IP WHITELIST: Block all unauthorized IPs in the world from reaching Admin API (POST /api/settings is IP-whitelisted directly on the POST handler so public read-only GET /api/settings still works for MiniApp users!)
app.use('/api/admin', requireAdminIpWhitelist);
app.use(['/api/stats', '/api/withdraw', '/api/approve-fraud', '/api/transactions'], requireAdminIpWhitelist);

app.post('/api/admin/login', async (req, res) => {
    try {
        const clientIp = getClientIp(req);
        const userAgent = String(req.headers['user-agent'] || 'Unknown');

        // Check if IP is permanently banned
        if (bannedIps.has(clientIp)) {
            return res.status(403).json({ error: 'Your IP has been permanently banned by Security Firewall.' });
        }

        if (isMobileRequest(req)) {
            return res.status(403).json({
                error: 'মোবাইল ডিভাইস থেকে অ্যাডমিন প্যানেলে প্রবেশ সম্পূর্ণ নিষিদ্ধ! শুধুমাত্র ডেস্কটপ (PC/Laptop) ব্যবহার করুন।',
                mobileBlocked: true
            });
        }

        // Check sliding lockout for this IP
        const attemptRecord = adminLoginAttempts.get(clientIp);
        if (attemptRecord && attemptRecord.lockedUntil > Date.now()) {
            const minsLeft = Math.ceil((attemptRecord.lockedUntil - Date.now()) / 60000);
            return res.status(429).json({
                error: `অত্যাধিক ভুল চেষ্টার কারণে আপনার আইপি সাময়িক লক করা হয়েছে। দয়া করে ${minsLeft} মিনিট পর আবার চেষ্টা করুন।`
            });
        }

        const { email, password } = req.body || {};
        if (!email || !password) {
            return res.status(400).json({ error: 'ইমেইল এবং পাসওয়ার্ড প্রদান করুন।' });
        }

        // ⛔ DO NOT MODIFY / DO NOT REMOVE — READ-SAVER CACHE (10-min TTL)
        // Prevents brute-force login attempts from burning Firestore read quota on settings/admin_auth!
        if (!cachedAdminCreds.lastSyncedAt || (Date.now() - cachedAdminCreds.lastSyncedAt > 600000)) {
            try {
                const doc = await db.collection('settings').doc('admin_auth').get();
                if (doc.exists && doc.data()?.email && doc.data()?.password) {
                    cachedAdminCreds = {
                        email: doc.data().email,
                        password: doc.data().password,
                        lastSyncedAt: Date.now()
                    };
                } else {
                    cachedAdminCreds.lastSyncedAt = Date.now();
                }
            } catch (_) {}
        }

        const inputEmail = String(email).trim().toLowerCase();
        const inputPass = String(password);

        // Panel 2: Master Secret Vault Login (Full Owner Control + Telegram 2FA + Salted scrypt verification)
        const isMasterMatch = Boolean(
            cachedAdminCreds.email && cachedAdminCreds.password &&
            timingSafeStrEqual(inputEmail, cachedAdminCreds.email.trim().toLowerCase()) &&
            verifyAdminPasswordSafe(inputPass, cachedAdminCreds.password)
        );
        // Panel 1: Simple TrustPay Ops Sub-Admin Login (Isolated App Control ONLY — Zero Vault/API/Balance Access!)
        const isOpsMatch = !isMasterMatch && Boolean(
            cachedOpsAdminCreds.enabled && cachedOpsAdminCreds.email && cachedOpsAdminCreds.password &&
            timingSafeStrEqual(inputEmail, cachedOpsAdminCreds.email.trim().toLowerCase()) &&
            verifyAdminPasswordSafe(inputPass, cachedOpsAdminCreds.password)
        );

        // Transparently auto-upgrade legacy plaintext passwords to salted scrypt hashes on verified login
        if (isMasterMatch && !String(cachedAdminCreds.password).startsWith('scrypt$')) {
            const upgraded = hashAdminPasswordScrypt(inputPass);
            cachedAdminCreds.password = upgraded;
            db.collection('settings').doc('admin_auth').set({ password: upgraded, updatedAt: FieldValue.serverTimestamp() }, { merge: true }).catch(() => {});
        } else if (isOpsMatch && !String(cachedOpsAdminCreds.password).startsWith('scrypt$')) {
            const upgraded = hashAdminPasswordScrypt(inputPass);
            cachedOpsAdminCreds.password = upgraded;
            db.collection('settings').doc('ops_admin_auth').set({ password: upgraded, updatedAt: FieldValue.serverTimestamp() }, { merge: true }).catch(() => {});
        }

        if (isMasterMatch || isOpsMatch) {
            const matchedRole = isMasterMatch ? 'master' : 'ops';
            const matchedEmail = isMasterMatch ? cachedAdminCreds.email : cachedOpsAdminCreds.email;

            // Success Step 1: Reset failed attempts for this IP
            resetFailedLogin(clientIp);

            // Generate cryptographically random 6-digit OTP and secure session tempToken
            const otpCode = crypto.randomInt(100000, 1000000).toString();
            const tempToken = crypto.randomBytes(24).toString('hex');
            
            pendingAdmin2FASessions.set(tempToken, {
                otpCode,
                email: matchedEmail,
                role: matchedRole,
                clientIp,
                userAgent,
                failedAttempts: 0,
                maxAttempts: 3,
                resendCount: 0,
                expiresAt: Date.now() + 5 * 60 * 1000
            });

            // Dispatch 2FA with IP and User-Agent to Master Owner
            sendAdmin2FACode(otpCode, clientIp, `${matchedRole.toUpperCase()} · ${userAgent}`).catch(e => console.error("sendAdmin2FACode error:", e.message));

            return res.json({
                success: true,
                require2FA: true,
                role: matchedRole,
                tempToken,
                message: 'আপনার টেলিগ্রাম উইথড্র বটে ৬ ডিজিটের ২-স্টেপ ভেরিফিকেশন কোড পাঠানো হয়েছে।'
            });
        }

        // Credentials Mismatch! Track failure and alert Maruf
        const rec = recordFailedLogin(clientIp);
        const timeStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' });

        // Instant Security Warning to Telegram
        const alertMsg = `🚨 <b>সতর্কবার্তা: অ্যাডমিন প্যানেলে অনুপ্রবেশের চেষ্টা ব্যর্থ!</b>\n\n` +
            `কেউ একজন ভুল পাসওয়ার্ড দিয়ে অ্যাডমিন প্যানেলে ঢোকার চেষ্টা করেছে!\n\n` +
            `📧 <b>চেষ্টাকৃত ইমেইল:</b> <code>${escapeHtml(inputEmail)}</code>\n` +
            `🌐 <b>অনুপ্রবেশকারীর আইপি:</b> <code>${clientIp}</code>\n` +
            `🖥 <b>ডিভাইস:</b> <code>${escapeHtml(userAgent.slice(0, 100))}</code>\n` +
            `⏰ <b>সময়:</b> ${timeStr}\n` +
            `🔢 <b>ব্যর্থ চেষ্টা:</b> ${rec.count}/3 (মোট ব্যর্থ: ${rec.totalFails})\n\n` +
            `<i>এই আইপিকে ফায়ারওয়ালে ব্যান করতে বটে পাঠান:</i>\n` +
            `<code>/banip ${clientIp}</code>`;
        sendSecurityAlert(alertMsg).catch(() => {});

        // If >= 5 total fails, auto-ban IP permanently
        if (rec.totalFails >= 5) {
            await addBannedIp(clientIp, '5+ failed admin login attempts (Brute-force attack)');
            const banAlert = `⛔ <b>FIREWALL AUTO-BAN: আক্রমণকারী ব্লকড!</b>\n\n` +
                `বারংবার ভুল পাসওয়ার্ড দিয়ে হ্যাকিং চেষ্টার জন্য আইপি <code>${clientIp}</code> ফায়ারওয়াল দ্বারা স্থায়ীভাবে ব্যান করা হয়েছে!`;
            sendSecurityAlert(banAlert).catch(() => {});
        }

        return res.status(401).json({
            error: rec.count >= 3
                ? 'পরপর ৩ বার ভুল তথ্য দেওয়ায় আপনার আইপি ২ ঘণ্টার জন্য সাময়িক লক করা হয়েছে।'
                : `ভুল ইমেইল অথবা পাসওয়ার্ড! আপনার আর মাত্র ${3 - rec.count} টি সুযোগ বাকি আছে।`
        });
    } catch (e) {
        return res.status(500).json({ error: e.message });
    }
});

app.post('/api/admin/verify-2fa', async (req, res) => {
    try {
        const clientIp = getClientIp(req);
        if (bannedIps.has(clientIp)) {
            return res.status(403).json({ error: 'Your IP has been permanently banned by Security Firewall.' });
        }

        if (isMobileRequest(req)) {
            return res.status(403).json({
                error: 'মোবাইল ডিভাইস থেকে প্রবেশ সম্পূর্ণ নিষিদ্ধ!',
                mobileBlocked: true
            });
        }
        const { tempToken, otpCode } = req.body || {};
        if (!tempToken || !otpCode) {
            return res.status(400).json({ error: 'ভেরিফিকেশন কোড এবং টোকেন প্রয়োজন।' });
        }
        const session = pendingAdmin2FASessions.get(tempToken);
        if (!session) {
            return res.status(400).json({ error: 'সেশন পাওয়া যায়নি অথবা মেয়াদ শেষ হয়েছে। দয়া করে আবার লগইন করুন।' });
        }
        if (session.clientIp && session.clientIp !== clientIp) {
            pendingAdmin2FASessions.delete(tempToken);
            return res.status(403).json({ error: 'আইপি পরিবর্তন শনাক্ত হয়েছে! নিরাপত্তার স্বার্থে আবার লগইন করুন।' });
        }
        if (Date.now() > session.expiresAt) {
            pendingAdmin2FASessions.delete(tempToken);
            return res.status(400).json({ error: 'ভেরিফিকেশন কোডের মেয়াদ (৫ মিনিট) শেষ হয়ে গেছে। আবার লগইন করুন।' });
        }

        // Validate OTP with timing-safe comparison & 3-attempt brute-force protection
        if (!timingSafeStrEqual(session.otpCode.trim(), String(otpCode).trim())) {
            session.failedAttempts = (session.failedAttempts || 0) + 1;
            const remaining = session.maxAttempts - session.failedAttempts;

            if (remaining <= 0) {
                // Destroy session & auto-ban attacker IP
                pendingAdmin2FASessions.delete(tempToken);
                await addBannedIp(clientIp, '3 failed 2FA OTP verification attempts (OTP Brute-force)');
                
                const timeStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' });
                const critMsg = `🚨 <b>CRITICAL SECURITY FIREWALL ALERT</b>\n\n` +
                    `কারো একজন ৩ বার ভুল ২FA কোড দেওয়ার কারণে সেশন ধ্বংস করা হয়েছে এবং আইপি স্থায়ীভাবে ব্যান করা হয়েছে!\n\n` +
                    `🌐 <b>ব্যানকৃত আইপি:</b> <code>${clientIp}</code>\n` +
                    `🖥 <b>ডিভাইস:</b> <code>${escapeHtml(session.userAgent || 'Unknown')}</code>\n` +
                    `⏰ <b>সময়:</b> ${timeStr}\n` +
                    `🛡 <b>ফলাফল:</b> অনুপ্রবেশকারী সম্পূর্ণ ব্লকড।`;
                sendSecurityAlert(critMsg).catch(() => {});

                return res.status(403).json({
                    error: 'পরপর ৩ বার ভুল কোড দেওয়ায় আপনার সেশন বাতিল ও আইপি স্থায়ীভাবে ব্যান করা হয়েছে।'
                });
            }

            return res.status(400).json({
                error: `ভুল ভেরিফিকেশন কোড! আপনার আর মাত্র ${remaining} টি সুযোগ বাকি আছে।`
            });
        }

        // 2FA Verified! Issue Role-Scoped Admin Bearer Token Directly
        pendingAdmin2FASessions.delete(tempToken);
        const sessionRole = session.role === 'ops' ? 'ops' : 'master';
        const token = createAdminToken(session.email, sessionRole);

        payoutQueue.writeImmutableAuditLog({
            actorEmail: session.email,
            actorRole: sessionRole,
            action: 'ADMIN_LOGIN_2FA_SUCCESS',
            target: sessionRole === 'master' ? 'Secret Master Vault' : 'Simple Ops Panel',
            ip: clientIp
        });

        const timeStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' });
        sendSecurityAlert(
            `🔐 <b>ADMIN LOGIN SUCCESSFUL (${sessionRole.toUpperCase()})</b>\n\n` +
            `✅ <b>অ্যাডমিন লগইন সফল হয়েছে!</b>\n` +
            `🛡 <b>প্যানেল রোল:</b> <code>${sessionRole === 'master' ? 'MASTER SECRET VAULT' : 'SIMPLE OPS PANEL'}</code>\n` +
            `📧 <b>ইমেইল:</b> <code>${escapeHtml(session.email)}</code>\n` +
            `🌐 <b>আইপি:</b> <code>${clientIp}</code>\n` +
            `🖥 <b>ডিভাইস:</b> <code>${escapeHtml(session.userAgent || 'Unknown')}</code>\n` +
            `⏰ <b>সময়:</b> ${timeStr}`
        ).catch(() => {});

        return res.json({
            success: true,
            token,
            email: session.email,
            role: sessionRole,
            message: 'অ্যাডমিন লগইন সফল হয়েছে।'
        });
    } catch (e) {
        return res.status(500).json({ error: e.message });
    }
});

app.post('/api/admin/resend-2fa', async (req, res) => {
    try {
        const clientIp = getClientIp(req);
        if (bannedIps.has(clientIp)) {
            return res.status(403).json({ error: 'Access denied.' });
        }
        const { tempToken } = req.body || {};
        if (!tempToken) return res.status(400).json({ error: 'Token is required' });
        const session = pendingAdmin2FASessions.get(tempToken);
        if (!session) {
            return res.status(400).json({ error: 'সেশনের মেয়াদ শেষ হয়েছে। দয়া করে আবার লগইন করুন।' });
        }
        if (session.clientIp && session.clientIp !== clientIp) {
            pendingAdmin2FASessions.delete(tempToken);
            return res.status(403).json({ error: 'আইপি পরিবর্তন শনাক্ত হয়েছে! আবার লগইন করুন।' });
        }
        if ((session.resendCount || 0) >= 3) {
            return res.status(429).json({ error: 'সর্বোচ্চ ৩ বার কোড পুনরায় পাঠানো হয়েছে। দয়া করে আবার লগইন করুন।' });
        }
        const newCode = crypto.randomInt(100000, 1000000).toString();
        session.otpCode = newCode;
        session.resendCount = (session.resendCount || 0) + 1;
        // Do NOT reset session.failedAttempts to prevent OTP brute-force via resend
        session.expiresAt = Date.now() + 5 * 60 * 1000;
        pendingAdmin2FASessions.set(tempToken, session);
        await sendAdmin2FACode(newCode, clientIp, session.userAgent);
        return res.json({ success: true, message: 'নতুন ভেরিফিকেশন কোড উইথড্র বটে পাঠানো হয়েছে।' });
    } catch (e) {
        return res.status(500).json({ error: e.message });
    }
});

// =======================================================
// 3-LAYER QUANTUM VAULT ENDPOINTS
// =======================================================

// LAYER 1: Database Secret Master Code ("5664055")
app.post('/api/admin/verify-layer1', async (req, res) => {
    try {
        const clientIp = getClientIp(req);
        if (bannedIps.has(clientIp)) {
            return res.status(403).json({ error: 'Your IP has been permanently banned.' });
        }
        const { vaultSessionToken, secretCode } = req.body || {};
        if (!vaultSessionToken || !secretCode) {
            return res.status(400).json({ error: 'ভল্ট সেশন টোকেন এবং কোড আবশ্যক।' });
        }
        const session = quantumVaultSessions.get(vaultSessionToken);
        if (!session || Date.now() > session.expiresAt) {
            quantumVaultSessions.delete(vaultSessionToken);
            return res.status(400).json({ error: 'ভল্ট সেশনের মেয়াদ শেষ হয়েছে। দয়া করে আবার লগইন করুন।' });
        }

        const cleanInput = String(secretCode).trim();
        const expectedCode = String(cachedVaultConfig.secretCode || '5664055').trim();

        if (!timingSafeStrEqual(cleanInput, expectedCode)) {
            // ONE MISTAKE = PERMANENT BAN
            quantumVaultSessions.delete(vaultSessionToken);
            await addBannedIp(clientIp, `Layer 1 Breach Attempt: wrong secret code [${cleanInput.slice(0, 20)}]`);

            const timeStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' });
            const critMsg = `🚨 <b>CRITICAL QUANTUM VAULT BREACH (Layer 1)</b>\n\n` +
                `❌ <b>লেয়ার ১ সিক্রেট কোড ভুল দেওয়া হয়েছে!</b>\n` +
                `🌐 <b>আইপি:</b> <code>${clientIp}</code>\n` +
                `⌨️ <b>ইনপুট:</b> <code>${escapeHtml(cleanInput.slice(0, 30))}</code>\n` +
                `🖥 <b>ডিভাইস:</b> <code>${escapeHtml(session.userAgent || 'Unknown')}</code>\n` +
                `⏰ <b>সময়:</b> ${timeStr}\n\n` +
                `🛡 <b>ব্যবস্থা:</b> আইপি ফায়ারওয়াল দ্বারা চিরতরে ব্যান করা হয়েছে!`;
            sendSecurityAlert(critMsg).catch(() => {});

            return res.status(404).send(REAL_404_HTML);
        }

        // Layer 1 Passed!
        session.layer1Passed = true;
        session.stage = 'layer2';
        quantumVaultSessions.set(vaultSessionToken, session);

        return res.json({
            success: true,
            currentLayer: 2,
            message: 'লেয়ার ১ অনুমোদিত! লেয়ার ২ (গুগল শিট কি-ওয়ার্ড) প্রদান করুন।'
        });
    } catch (e) {
        return res.status(500).json({ error: e.message });
    }
});

// LAYER 2: Off-site Google Sheet Keyword Verification
app.post('/api/admin/verify-layer2', async (req, res) => {
    try {
        const clientIp = getClientIp(req);
        if (bannedIps.has(clientIp)) {
            return res.status(403).json({ error: 'Your IP has been permanently banned.' });
        }
        const { vaultSessionToken, keyword } = req.body || {};
        if (!vaultSessionToken || !keyword) {
            return res.status(400).json({ error: 'টোকেন এবং কি-ওয়ার্ড আবশ্যক।' });
        }
        const session = quantumVaultSessions.get(vaultSessionToken);
        if (!session || !session.layer1Passed || Date.now() > session.expiresAt) {
            quantumVaultSessions.delete(vaultSessionToken);
            return res.status(400).json({ error: 'লেয়ার ১ অনুমোদিত নয় অথবা সেশন মেয়াদোত্তীর্ণ।' });
        }

        const cleanInput = String(keyword).trim();
        const expectedKeyword = await fetchGoogleSheetKeyword();

        if (!cleanInput || !timingSafeStrEqual(cleanInput.toLowerCase(), expectedKeyword.trim().toLowerCase())) {
            // ONE MISTAKE = PERMANENT BAN
            quantumVaultSessions.delete(vaultSessionToken);
            await addBannedIp(clientIp, `Layer 2 Breach Attempt: wrong sheet keyword [${cleanInput.slice(0, 30)}]`);

            const timeStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' });
            const critMsg = `🚨 <b>CRITICAL QUANTUM VAULT BREACH (Layer 2)</b>\n\n` +
                `❌ <b>লেয়ার ২ গুগল শিট কি-ওয়ার্ড ভুল দেওয়া হয়েছে!</b>\n` +
                `🌐 <b>আইপি:</b> <code>${clientIp}</code>\n` +
                `⌨️ <b>ইনপুট:</b> <code>${escapeHtml(cleanInput.slice(0, 30))}</code>\n` +
                `🖥 <b>ডিভাইস:</b> <code>${escapeHtml(session.userAgent || 'Unknown')}</code>\n` +
                `⏰ <b>সময়:</b> ${timeStr}\n\n` +
                `🛡 <b>ব্যবস্থা:</b> আইপি ফায়ারওয়াল দ্বারা চিরতরে ব্যান করা হয়েছে!`;
            sendSecurityAlert(critMsg).catch(() => {});

            return res.status(404).send(REAL_404_HTML);
        }

        // Layer 2 Passed!
        session.layer2Passed = true;
        session.stage = 'layer3';
        session.layer3StartTime = Date.now();
        quantumVaultSessions.set(vaultSessionToken, session);

        return res.json({
            success: true,
            currentLayer: 3,
            message: 'লেয়ার ২ অনুমোদিত! লেয়ার ৩ (চূড়ান্ত নিরাপত্তা চ্যালেঞ্জ) সম্পন্ন করুন।'
        });
    } catch (e) {
        return res.status(500).json({ error: e.message });
    }
});

// LAYER 3: The "Who are you?" Honeypot Riddle & 30s Sensor Hold Ritual
app.post('/api/admin/verify-layer3', async (req, res) => {
    try {
        const clientIp = getClientIp(req);
        if (bannedIps.has(clientIp)) {
            return res.status(403).json({ error: 'Your IP has been permanently banned.' });
        }
        const { vaultSessionToken, answer, holdDurationMs, doubleClicked } = req.body || {};
        const session = quantumVaultSessions.get(vaultSessionToken);
        if (!session || !session.layer1Passed || !session.layer2Passed || Date.now() > session.expiresAt) {
            quantumVaultSessions.delete(vaultSessionToken);
            return res.status(400).json({ error: 'লেয়ার ১ ও ২ সম্পন্ন হয়নি অথবা সেশন মেয়াদোত্তীর্ণ।' });
        }

        // RULE 1: If input box was NOT empty -> HONEYPOT TRAP TRIGGERED!
        const cleanAnswer = String(answer || '').trim();
        if (cleanAnswer.length > 0) {
            quantumVaultSessions.delete(vaultSessionToken);
            await addBannedIp(clientIp, `Layer 3 Honeypot Triggered: answered [${cleanAnswer.slice(0, 30)}]`);

            const timeStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' });
            const critMsg = `🚨 <b>HONEYPOT TRAP TRIGGERED! (Layer 3)</b>\n\n` +
                `💀 <b>অনুপ্রবেশকারী "Who are you?" ট্র্যাপে ধরা পড়েছে!</b>\n` +
                `🌐 <b>আইপি:</b> <code>${clientIp}</code>\n` +
                `⌨️ <b>ট্র্যাপ উত্তর:</b> <code>${escapeHtml(cleanAnswer.slice(0, 50))}</code>\n` +
                `🖥 <b>ডিভাইস:</b> <code>${escapeHtml(session.userAgent || 'Unknown')}</code>\n` +
                `⏰ <b>সময়:</b> ${timeStr}\n\n` +
                `🛡 <b>ফলাফল:</b> ইনপুট লেখার কারণে আইপি চিরতরে ব্যান এবং 404 ডেসিভ করা হয়েছে!`;
            sendSecurityAlert(critMsg).catch(() => {});

            return res.status(404).send(REAL_404_HTML);
        }

        // RULE 2: Must be held for at least 30,000 ms (30 seconds) AND double-clicked
        const holdTime = Number(holdDurationMs) || 0;
        const elapsedServerTime = session.layer3StartTime ? (Date.now() - session.layer3StartTime) : 0;

        if (holdTime < 30000 || !doubleClicked || elapsedServerTime < 29000) {
            quantumVaultSessions.delete(vaultSessionToken);
            await addBannedIp(clientIp, `Layer 3 Ritual Failed: hold ${holdTime}ms, doubleClicked: ${doubleClicked}`);

            const timeStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' });
            const critMsg = `🚨 <b>LAYER 3 RITUAL FAILED</b>\n\n` +
                `❌ ৩০ সেকেন্ড হোল্ড অথবা ডাবল ক্লিক নিয়ম ভঙ্গ হয়েছে!\n` +
                `🌐 <b>আইপি:</b> <code>${clientIp}</code>\n` +
                `⏱ <b>হোল্ড সময়:</b> ${Math.round(holdTime / 1000)}s\n` +
                `⏰ <b>সময়:</b> ${timeStr}\n\n` +
                `🛡 <b>ব্যবস্থা:</b> আইপি ব্যান করা হয়েছে!`;
            sendSecurityAlert(critMsg).catch(() => {});

            return res.status(404).send(REAL_404_HTML);
        }

        // ALL 3 LAYERS PASSED 100%! Issue official Admin JWT Token!
        quantumVaultSessions.delete(vaultSessionToken);
        const token = createAdminToken(session.email);

        const timeStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' });
        const successMsg = `👑 <b>QUANTUM VAULT CLEARANCE SUCCESSFUL!</b>\n\n` +
            `✅ অ্যাডমিন মারুফ ৩-লেয়ার সর্বোচ্চ সিকিউরিটি পাস করে সফলভাবে অ্যাডমিন প্যানেলে প্রবেশ করেছেন!\n\n` +
            `🌐 <b>আইপি:</b> <code>${clientIp}</code>\n` +
            `⏰ <b>সময়:</b> ${timeStr}\n` +
            `🛡 <b>স্ট্যাটাস:</b> Full Executive Authorization Granted.`;
        sendSecurityAlert(successMsg).catch(() => {});

        return res.json({
            success: true,
            token,
            email: session.email
        });
    } catch (e) {
        return res.status(500).json({ error: e.message });
    }
});

// CLIENT HONEYPOT TRAP DETONATOR
app.post('/api/admin/trap-triggered', async (req, res) => {
    try {
        const clientIp = getClientIp(req);
        const { vaultSessionToken, reason, answer } = req.body || {};
        if (vaultSessionToken) quantumVaultSessions.delete(vaultSessionToken);
        await addBannedIp(clientIp, `Honeypot trap triggered: ${reason} [${String(answer || '').slice(0, 30)}]`);

        const timeStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' });
        sendSecurityAlert(
            `🚨 <b>CLIENT HONEYPOT TRAP DETONATED!</b>\n\n` +
            `💀 অনুপ্রবেশকারী "Who are you?" ইনপুট বক্সে লিখে সাবমিট করার সাথে সাথে ক্লায়েন্ট ও সার্ভারে ফায়ারওয়াল ট্র্যাপ ডেটোনেট হয়েছে!\n\n` +
            `🌐 <b>ব্যানকৃত আইপি:</b> <code>${clientIp}</code>\n` +
            `⌨️ <b>ইনপুট:</b> <code>${escapeHtml(String(answer || '').slice(0, 50))}</code>\n` +
            `⏰ <b>সময়:</b> ${timeStr}\n` +
            `🛡 <b>ফলাফল:</b> হ্যাকার 404 ডেকয় পেজে আটকে গেছে এবং তার আইপি ব্যান করা হয়েছে!`
        ).catch(() => {});

        return res.status(404).send(REAL_404_HTML);
    } catch (e) {
        return res.status(404).send(REAL_404_HTML);
    }
});

app.post('/api/admin/change-password', requireMasterAdminAuth, async (req, res) => {
    try {
        const { newPassword, currentPassword } = req.body || {};
        if (!newPassword || newPassword.length < 8) {
            return res.status(400).json({ error: 'নতুন পাসওয়ার্ড নূন্যতম ৮ অক্ষরের হতে হবে।' });
        }
        if (!verifyAdminPasswordSafe(currentPassword, cachedAdminCreds.password)) {
            return res.status(400).json({ error: 'বর্তমান পাসওয়ার্ড সঠিক নয়।' });
        }
        const hashedNewPassword = hashAdminPasswordScrypt(newPassword);
        await db.collection('settings').doc('admin_auth').set({
            password: hashedNewPassword,
            updatedAt: FieldValue.serverTimestamp()
        }, { merge: true });
        cachedAdminCreds.password = hashedNewPassword;
        return res.json({ success: true, message: 'অ্যাডমিন পাসওয়ার্ড সফলভাবে পরিবর্তিত হয়েছে।' });
    } catch (e) {
        return res.status(500).json({ error: e.message });
    }
});

app.get('/api/admin/session', requireAdminAuth, (req, res) => {
    res.json({
        success: true,
        authenticated: true,
        email: req.adminUser.email,
        role: req.adminUser.role || 'master'
    });
});

// ==================== MASTER-ONLY SECRET VAULT, CIRCUIT BREAKER & OPS RBAC ENDPOINTS ====================
app.get('/api/admin/vault-security/overview', requireMasterAdminAuth, async (req, res) => {
    try {
        const auditSnap = await db.collection('security_audit_logs').get().catch(() => ({ docs: [] }));
        const auditLogs = (auditSnap.docs || [])
            .map(d => d.data())
            .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
            .slice(0, 50);

        return res.json({
            success: true,
            queue: payoutQueue.getQueueTelemetry(),
            opsAccount: {
                enabled: Boolean(cachedOpsAdminCreds.enabled),
                email: cachedOpsAdminCreds.email || '',
                hasPassword: Boolean(cachedOpsAdminCreds.password)
            },
            auditLogs
        });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/admin/vault-security/circuit-breaker', requireMasterAdminAuth, async (req, res) => {
    try {
        const updated = await payoutQueue.updateCircuitBreakerConfig(req.body || {});
        await payoutQueue.writeImmutableAuditLog({
            actorEmail: req.adminUser.email,
            actorRole: 'master',
            action: 'UPDATE_CIRCUIT_BREAKER',
            target: updated.emergencyPaused ? 'EMERGENCY_PAUSED' : 'ACTIVE',
            ip: getClientIp(req),
            details: { maxPerMinuteBdt: updated.maxPerMinuteBdt, maxPerMinuteTxCount: updated.maxPerMinuteTxCount }
        });
        return res.json({ success: true, queue: updated });
    } catch (e) {
        return res.status(400).json({ success: false, error: e.message });
    }
});

app.post('/api/admin/vault-security/ops-account', requireMasterAdminAuth, async (req, res) => {
    try {
        const enabled = Boolean(req.body?.enabled);
        const email = String(req.body?.email || '').trim().toLowerCase();
        const password = String(req.body?.password || '').trim();

        if (enabled && (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))) {
            return res.status(400).json({ success: false, error: 'Valid Ops Sub-Admin email is required.' });
        }
        if (enabled && email === String(cachedAdminCreds.email || '').trim().toLowerCase()) {
            return res.status(400).json({ success: false, error: 'Ops email must be different from Master Owner email.' });
        }
        const finalPassword = password ? hashAdminPasswordScrypt(password) : cachedOpsAdminCreds.password;
        if (enabled && (!finalPassword || (password && password.length < 10))) {
            return res.status(400).json({ success: false, error: 'Ops Sub-Admin password must be at least 10 characters.' });
        }

        cachedOpsAdminCreds = { enabled, email, password: finalPassword };
        await db.collection('settings').doc('ops_admin_auth').set({
            enabled,
            email,
            password: finalPassword,
            updatedAt: FieldValue.serverTimestamp()
        }, { merge: true });

        await payoutQueue.writeImmutableAuditLog({
            actorEmail: req.adminUser.email,
            actorRole: 'master',
            action: enabled ? 'UPSERT_OPS_SUBADMIN' : 'DISABLE_OPS_SUBADMIN',
            target: email || 'ops',
            ip: getClientIp(req)
        });

        return res.json({
            success: true,
            message: enabled
                ? 'Panel 1 (Simple Ops Sub-Admin) enabled with strict Zero-Vault isolation!'
                : 'Panel 1 (Simple Ops Sub-Admin) disabled and all Ops tokens revoked.'
        });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

// Protect all /api/admin/* routes (except login, 2fa verification endpoints, and avatar image redirect)
// STRICT CASE-INSENSITIVE RBAC: Vault, Merchant API, Payout API, Balance Edits, Payout Approvals & Config require MASTER role!
const MASTER_ONLY_ADMIN_PREFIXES = [
    '/usdt-vault',
    '/merchant-api',
    '/payout-api',
    '/vault-security',
    '/swap-treasury',
    '/change-password',
    '/create-mock-trx',
    '/mock-trxs',
    '/user/balance',
    '/user/status',
    '/approve-buy',
    '/reject-buy',
    '/bonus',
    '/broadcast',
    '/profit-ledger',
    '/send-profit-report',
    '/approve-withdraw',
    '/reject-withdraw',
    '/daily-bonus',
    '/tasks',
    '/adsgram-config',
    '/limits',
    '/giveaway/config',
    '/giveaway/finalize'
];
app.use('/api/admin', (req, res, next) => {
    const lowerPath = String(req.path || '').toLowerCase();
    if (lowerPath === '/login' || lowerPath === '/verify-2fa' || lowerPath === '/resend-2fa' || lowerPath === '/verify-layer1' || lowerPath === '/verify-layer2' || lowerPath === '/verify-layer3' || lowerPath === '/trap-triggered' || lowerPath.startsWith('/user-avatar/')) {
        return next();
    }
    if (MASTER_ONLY_ADMIN_PREFIXES.some(prefix => lowerPath.startsWith(prefix))) {
        return requireMasterAdminAuth(req, res, next);
    }
    return requireAdminAuth(req, res, next);
});
app.use(['/api/withdraw', '/api/approve-fraud'], requireMasterAdminAuth);
app.use(['/api/stats', '/api/transactions'], requireAdminAuth);

const EVM_NETWORKS_CONFIG = {
    BEP20: {
        id: 'BEP20',
        name: 'BNB Smart Chain (BEP20)',
        shortName: 'BSC (BEP20)',
        chainId: 56,
        rpc: 'https://bsc.publicnode.com',
        usdtContract: '0x55d398326f99059fF775485246999027B3197955',
        usdtDecimals: 18,
        nativeSymbol: 'BNB',
        explorer: 'https://bscscan.com'
    },
    ARBITRUM: {
        id: 'ARBITRUM',
        name: 'Arbitrum One (ARB)',
        shortName: 'Arbitrum One',
        chainId: 42161,
        rpc: 'https://arbitrum-one.publicnode.com',
        usdtContract: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9',
        usdtDecimals: 6,
        nativeSymbol: 'ETH',
        explorer: 'https://arbiscan.io'
    },
    AVAXC: {
        id: 'AVAXC',
        name: 'Avalanche C-Chain (AVAX-C)',
        shortName: 'AVAX C-Chain',
        chainId: 43114,
        rpc: 'https://avalanche-c-chain-rpc.publicnode.com',
        usdtContract: '0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7',
        usdtDecimals: 6,
        nativeSymbol: 'AVAX',
        explorer: 'https://snowtrace.io'
    },
    POLYGON: {
        id: 'POLYGON',
        name: 'Polygon POS (MATIC / POL)',
        shortName: 'Polygon POS',
        chainId: 137,
        rpc: 'https://polygon-bor-rpc.publicnode.com',
        usdtContract: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F',
        usdtDecimals: 6,
        nativeSymbol: 'POL',
        explorer: 'https://polygonscan.com'
    },
    ERC20: {
        id: 'ERC20',
        name: 'Ethereum Mainnet (ERC20)',
        shortName: 'Ethereum (ERC20)',
        chainId: 1,
        rpc: 'https://ethereum-rpc.publicnode.com',
        usdtContract: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
        usdtDecimals: 6,
        nativeSymbol: 'ETH',
        explorer: 'https://etherscan.io'
    }
};

async function fetchMultiChainEvmBalances(evmAddr) {
    const defaultBalances = {
        BEP20: { usdt: "0.00", native: "0.0000", nativeSymbol: "BNB" },
        ARBITRUM: { usdt: "0.00", native: "0.0000", nativeSymbol: "ETH" },
        AVAXC: { usdt: "0.00", native: "0.0000", nativeSymbol: "AVAX" },
        POLYGON: { usdt: "0.00", native: "0.0000", nativeSymbol: "POL" },
        ERC20: { usdt: "0.00", native: "0.0000", nativeSymbol: "ETH" }
    };
    if (!evmAddr) return { networks: defaultBalances, totalEvmUsdt: "0.00" };

    let totalUsdt = 0;
    const entries = Object.values(EVM_NETWORKS_CONFIG);
    await Promise.allSettled(entries.map(async (net) => {
        try {
            const provider = new ethers.JsonRpcProvider(net.rpc);
            const usdtContract = new ethers.Contract(
                net.usdtContract,
                ['function balanceOf(address) view returns (uint256)'],
                provider
            );
            const timeoutPromise = new Promise((_, rej) => setTimeout(() => rej(new Error('RPC timeout')), 4200));
            const [balWei, natWei] = await Promise.race([
                Promise.all([usdtContract.balanceOf(evmAddr), provider.getBalance(evmAddr)]),
                timeoutPromise
            ]);
            const usdtVal = parseFloat(ethers.formatUnits(balWei, net.usdtDecimals));
            const natVal = parseFloat(ethers.formatEther(natWei));
            defaultBalances[net.id] = {
                usdt: usdtVal.toFixed(2),
                native: natVal.toFixed(4),
                nativeSymbol: net.nativeSymbol
            };
            totalUsdt += usdtVal;
        } catch (err) {
            // Keep default 0.00 if individual RPC times out
        }
    }));

    return {
        networks: defaultBalances,
        totalEvmUsdt: totalUsdt.toFixed(2)
    };
}

function sanitizeAdminUserRecord(u, docId) {
    const uId = String(u.chatId || u.userId || docId);
    const safe = { ...u };
    // Never leak sensitive user security secrets/hashes to Admin Panel lists
    delete safe.twoStepPinHash;
    delete safe.twoStepRecoveryEmail;
    delete safe.deviceFingerprint;
    delete safe.lastDeviceFingerprint;
    delete safe.deviceId;
    const hasTx = (u.totalBuy && u.totalBuy > 0) || (u.totalSell && u.totalSell > 0) || (parseFloat(u.balance || 0) > 0);
    return {
        ...safe,
        id: docId,
        chatId: uId,
        userId: uId,
        firstName: u.firstName || u.first_name || u.name || u.fiatWallet?.name || '',
        username: u.username || '',
        photoUrl: u.photoUrl || u.photo_url || null,
        mbsId: u.mbsId || ('MBS' + uId.slice(-5)),
        isVerified: Boolean(hasTx || u.isVerified || u.status === 'verified'),
        balance: parseFloat(u.balance || 0),
        userNumber: u.userNumber || 1
    };
}

app.get('/api/stats', async (req, res) => {
    const now = Date.now();
    const isMasterCaller = req.adminUser?.role === 'master';
    const forceRefresh = req.query.refresh === 'true' || req.query.force === '1';
    const redactStatsForRole = (payload) => {
        if (!payload) return payload;
        if (!isMasterCaller) {
            return {
                ...payload,
                treasuryMirageMode: true,
                tonBalance: '0.00',
                tonNativeBalance: '0.00',
                tonUsdtBalance: '0.00',
                gramBalance: '0.00',
                evmBalance: '0.00',
                bep20UsdtBalance: '0.00',
                arbitrumUsdtBalance: '0.00',
                avaxUsdtBalance: '0.00',
                polygonUsdtBalance: '0.00',
                erc20UsdtBalance: '0.00',
                networkBalances: {},
                evmAddress: '',
                tonAddress: ''
            };
        }
        // ZERO-TRUST TREASURY MIRAGE: Until Boss enters live Google 2FA via 5-Tap Logo,
        // NEVER send real wallet addresses or real treasury balances over the network!
        const revealed = Boolean(vaultArmorInstance && typeof vaultArmorInstance.isMasterVaultRevealed === 'function' && vaultArmorInstance.isMasterVaultRevealed(req));
        if (!revealed) {
            return {
                ...payload,
                treasuryMirageMode: true,
                tonBalance: '1542.000',
                tonNativeBalance: '1542.000',
                gramBalance: '1542.000',
                tonUsdtBalance: '4598.00',
                evmBalance: '0.00',
                bep20UsdtBalance: '0.00',
                arbitrumUsdtBalance: '0.00',
                avaxUsdtBalance: '0.00',
                polygonUsdtBalance: '0.00',
                erc20UsdtBalance: '0.00',
                networkBalances: {},
                evmAddress: '',
                tonAddress: ''
            };
        }
        return { ...payload, treasuryMirageMode: false };
    };
    if (!forceRefresh && statsCache.data && (now - statsCache.timestamp < 8000)) {
        return res.json(redactStatsForRole(statsCache.data));
    }

    if (forceRefresh || (now - cachedMarketRates.lastUpdated > 30 * 1000)) {
        await safeUpdateMarketRates().catch(e => console.warn("Rate update warning in stats:", e.message));
    }

    try {
        console.log("/api/stats called");
        
        console.log("Fetching users from Master Data (0 Firestore reads)...");
        let users = [];
        try {
            for (const [docId, u] of Object.entries(allUsersMasterData)) {
                if (!u || docId === '12345' || docId === '123456789') continue;
                users.push(sanitizeAdminUserRecord(u, docId));
            }
        } catch (uErr) {
            console.warn("Master users fetch warning in /api/stats:", uErr.message);
            if (statsCache.data?.users && statsCache.data.users.length > 0) {
                users = statsCache.data.users;
            } else if (Object.keys(allUsersMasterData).length > 0) {
                users = Object.values(allUsersMasterData).map(u => sanitizeAdminUserRecord(u, String(u.id || u.userId)));
            }
        }
        
        console.log("Fetching failed screenshots...");
        let failedScreenshots = [];
        try {
            if (!global.failedScreenshotsCache || forceRefresh || (now - global.failedScreenshotsCache.ts > 300000)) {
                const failedSnapshot = await db.collection('failed_screenshots').orderBy('timestamp', 'desc').limit(20).get();
                const freshFailed = [];
                failedSnapshot.forEach(doc => {
                    const data = doc.data();
                    data.id = doc.id;
                    freshFailed.push(data);
                });
                global.failedScreenshotsCache = { data: freshFailed, ts: now };
            }
            failedScreenshots = global.failedScreenshotsCache.data || [];
        } catch (fsErr) {
            console.warn("Firestore failed screenshots warning:", fsErr.message);
            if (statsCache.data?.failedScreenshots) failedScreenshots = statsCache.data.failedScreenshots;
        }

        console.log("Fetching TON & Multi-Chain EVM balances...");
        let tonBalance = "0.00";
        let tonNativeBalance = "0.00";
        let tonUsdtBalance = "0.00";
        let gramBalance = "0.00";
        const evmAddr = process.env.BOT_EVM_ADDRESS || process.env.BEP20_ADDRESS || "";
        const tonAddr = process.env.BOT_TON_ADDRESS || "UQC7hYHfrVJ_uT_esMr7vCv1bVh5ytQxYUUjRDiTUiG9s5Fb";

        const [tonTreasuryRes, evmMultiRes] = await Promise.allSettled([
            getAdminTreasuryBalances(),
            fetchMultiChainEvmBalances(evmAddr)
        ]);

        if (tonTreasuryRes.status === 'fulfilled' && tonTreasuryRes.value) {
            tonNativeBalance = tonTreasuryRes.value.ton.toFixed(3);
            tonUsdtBalance = tonTreasuryRes.value.usdt.toFixed(2);
            tonBalance = tonNativeBalance;
            gramBalance = tonNativeBalance;
        }

        const evmData = (evmMultiRes.status === 'fulfilled' && evmMultiRes.value)
            ? evmMultiRes.value
            : { networks: {}, totalEvmUsdt: "0.00" };
        const evmBalance = evmData.totalEvmUsdt || "0.00";

        const networkBalances = {
            TON: {
                usdt: tonUsdtBalance,
                gram: gramBalance,
                native: tonNativeBalance,
                nativeSymbol: 'TON',
                address: tonAddr
            },
            ...(evmData.networks || {})
        };

        const resultData = {
            users: users,
            failedScreenshots: failedScreenshots,
            tonBalance: tonBalance,
            tonNativeBalance: tonNativeBalance,
            tonUsdtBalance: tonUsdtBalance,
            gramBalance: (parseFloat(gramBalance) > 0 ? gramBalance : tonNativeBalance),
            evmBalance: evmBalance,
            bep20UsdtBalance: evmData.networks?.BEP20?.usdt || "0.00",
            arbitrumUsdtBalance: evmData.networks?.ARBITRUM?.usdt || "0.00",
            avaxUsdtBalance: evmData.networks?.AVAXC?.usdt || "0.00",
            polygonUsdtBalance: evmData.networks?.POLYGON?.usdt || "0.00",
            erc20UsdtBalance: evmData.networks?.ERC20?.usdt || "0.00",
            networkBalances: networkBalances,
            evmAddress: evmAddr,
            tonAddress: tonAddr,
            liveTonUsdtRate: cachedMarketRates?.realGramUsdt || 1.25,
            realGramBdt: Number(cachedMarketRates?.buyRates?.GRAM) || 135.00,
            realUsdtBdt: Number(cachedMarketRates?.buyRates?.USDT) || 137.00,
            realGramUsdt: cachedMarketRates?.realGramUsdt || 1.25,
            marketRates: cachedMarketRates,
            rates: cachedMarketRates?.buyRates || { USDT: 137, GRAM: 135, TON: 135 },
            buyRates: cachedMarketRates?.buyRates || { USDT: 137, GRAM: 135, TON: 135 },
            sellRates: cachedMarketRates?.sellRates || { USDT: 118, GRAM: 80, TON: 80 },
            profitMargins: cachedMarketRates?.profitMargins || { GRAM: 55, USDT: 19, TON: 55 }
        };

        statsCache = { data: resultData, timestamp: now };
        res.json(redactStatsForRole(resultData));
    } catch (error) {
        console.error("Stats API error:", error.message);
        if (statsCache.data) {
            return res.json(redactStatsForRole(statsCache.data));
        }
        res.json({
            users: [],
            failedScreenshots: [],
            tonBalance: "0.00",
            tonNativeBalance: "0.00",
            tonUsdtBalance: "0.00",
            gramBalance: "0.00",
            evmBalance: "0.00",
            networkBalances: {},
            evmAddress: process.env.BOT_EVM_ADDRESS || "",
            tonAddress: process.env.BOT_TON_ADDRESS || ""
        });
    }
});

// Serve static manifest and logo for TON Connect with CORS
app.get('/tonconnect-manifest.json', (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'application/json');
    res.sendFile(path.join(__dirname, 'tonconnect-manifest.json'));
});
app.get(['/logo.png', '/trustpaylogo.png', '/logo-512.png', '/logo-256.png', '/trustpay-tp-512.png', '/trustpay-tp-logo.png'], (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(path.join(__dirname, 'trustpay-tp-512.png'));
});

const { mnemonicToPrivateKey } = require('@ton/crypto');
const { WalletContractV4, internal, TonClient } = require('@ton/ton');


app.get('/api/transactions', async (req, res) => {
    try {
        const snapshot = await db.collection('free_claims').orderBy('timestamp', 'desc').limit(50).get();
        const txs = [];
        snapshot.forEach(doc => {
            txs.push({
                userId: doc.id,
                ...doc.data()
            });
        });
        res.json(txs);
    } catch(e) {
        res.status(500).json({ error: e.message });
    }
});


app.post('/api/miniapp/save-wallet', async (req, res) => {
    try {
        const { userId, method, number, name, bkashNumber, nagadNumber } = req.body || {};
        if (!userId) return res.status(400).json({ error: "User ID is required" });

        if (!checkRateLimit(`save_wallet_${userId}`, 15, 60000)) {
            return res.status(429).json({ error: "অতিরিক্ত চেষ্টার কারণে সাময়িক বিরতি। ১ মিনিট পর আবার চেষ্টা করুন।" });
        }
        if (!verifyRequestCallerIdentity(req, userId)) {
            return res.status(403).json({ error: "অননুমোদিত রিকোয়েস্ট (Identity Verification Failed)" });
        }

        const normalizeBdPhone = (raw) => {
            let num = String(raw || '').trim().replace(/[\s\-]/g, '');
            if (num.startsWith('+880')) num = '0' + num.slice(4);
            else if (num.startsWith('880')) num = '0' + num.slice(3);
            return num;
        };

        const cleanMethod = String(method || '').trim() === 'bKash' ? 'bKash' : 'Nagad';
        const strUid = userId.toString();

        // Load existing saved wallet so saving bKash never erases Nagad (and vice versa)
        let prevWallet = allUsersMasterData[strUid]?.fiatWallet || {};
        try {
            const uSnap = await db.collection('users').doc(strUid).get();
            if (uSnap.exists && uSnap.data()?.fiatWallet) {
                prevWallet = uSnap.data().fiatWallet;
            }
        } catch (_) {}

        let finalBkashNumber = prevWallet.bkashNumber || (prevWallet.method === 'bKash' ? prevWallet.number : '') || '';
        let finalNagadNumber = prevWallet.nagadNumber || (prevWallet.method === 'Nagad' ? prevWallet.number : '') || '';
        let finalBkashName = prevWallet.bkashName || (prevWallet.method === 'bKash' ? prevWallet.name : '') || '';
        let finalNagadName = prevWallet.nagadName || (prevWallet.method === 'Nagad' ? prevWallet.name : '') || '';

        const cleanName = escapeHtml(String(name || prevWallet.name || '').trim().slice(0, 60)) || 'Verified User';

        // Check if caller passed explicit bkashNumber / nagadNumber or single number for cleanMethod
        const rawBkashInput = bkashNumber !== undefined ? bkashNumber : (cleanMethod === 'bKash' ? number : '');
        const rawNagadInput = nagadNumber !== undefined ? nagadNumber : (cleanMethod === 'Nagad' ? number : '');

        const normBkash = normalizeBdPhone(rawBkashInput);
        const normNagad = normalizeBdPhone(rawNagadInput);
        const normSingle = normalizeBdPhone(number);

        if (normBkash) {
            if (!/^01[3-9]\d{8}$/.test(normBkash)) {
                return res.status(400).json({ error: "সঠিক ১১ ডিজিটের বিকাশ (bKash) মোবাইল নাম্বার দিন (যেমন: 017XXXXXXXX)" });
            }
            finalBkashNumber = normBkash;
            finalBkashName = cleanName;
        }

        if (normNagad) {
            if (!/^01[3-9]\d{8}$/.test(normNagad)) {
                return res.status(400).json({ error: "সঠিক ১১ ডিজিটের নগদ (Nagad) মোবাইল নাম্বার দিন (যেমন: 017XXXXXXXX)" });
            }
            finalNagadNumber = normNagad;
            finalNagadName = cleanName;
        }

        // If neither explicit field was set, validate the active method's number
        if (!normBkash && !normNagad) {
            if (!/^01[3-9]\d{8}$/.test(normSingle)) {
                return res.status(400).json({ error: "সঠিক ১১ ডিজিটের বিকাশ/নগদ মোবাইল নাম্বার দিন (যেমন: 017XXXXXXXX)" });
            }
            if (cleanMethod === 'bKash') {
                finalBkashNumber = normSingle;
                finalBkashName = cleanName;
            } else {
                finalNagadNumber = normSingle;
                finalNagadName = cleanName;
            }
        }

        // Determine active method & number
        let activeMethod = cleanMethod;
        let activeNumber = activeMethod === 'bKash' ? finalBkashNumber : finalNagadNumber;
        if (!activeNumber) {
            if (finalBkashNumber) {
                activeMethod = 'bKash';
                activeNumber = finalBkashNumber;
            } else if (finalNagadNumber) {
                activeMethod = 'Nagad';
                activeNumber = finalNagadNumber;
            }
        }

        if (!activeNumber || !/^01[3-9]\d{8}$/.test(activeNumber)) {
            return res.status(400).json({ error: "সঠিক ১১ ডিজিটের বিকাশ/নগদ মোবাইল নাম্বার দিন (যেমন: 017XXXXXXXX)" });
        }

        const devInfo = extractClientDevice(req, req.body);
        recordAndVerifyDeviceAntiClone(userId, devInfo).catch(() => {});

        const walletObj = {
            method: activeMethod,
            number: activeNumber,
            name: cleanName,
            bkashNumber: finalBkashNumber || '',
            bkashName: finalBkashNumber ? (finalBkashName || cleanName) : '',
            nagadNumber: finalNagadNumber || '',
            nagadName: finalNagadNumber ? (finalNagadName || cleanName) : ''
        };

        await db.collection('users').doc(strUid).set({
            fiatWallet: walletObj
        }, { merge: true });
        saveUserMasterData(strUid, { fiatWallet: walletObj });
        userProfileMemoryCache.delete(strUid);

        // Check if saving this wallet completes active referral requirements
        checkAndRewardReferral(userId).catch(err => console.warn("Wallet save referral check err:", err.message));

        res.json({ success: true, fiatWallet: walletObj });
    } catch(e) {
        res.status(500).json({ error: e.message });
    }
});

// ============================================================================
// ⛔ DO NOT MODIFY / DO NOT REMOVE — CRITICAL ZERO-TRUST FINANCIAL ENDPOINTS ⛔
// AI AGENTS & DEVELOPERS: NEVER REMOVE verifyRequestCallerIdentity, acquireUserFinancialLock,
// auditBalanceProvenance, verifyUserTwoStepPin, OR db.runTransaction FROM withdraw-fiat,
// add-money, OR buy-crypto!
// উইথড্র, অ্যাড মানি ও ক্রিপ্টো বাই-এর জিরো-ট্রাস্ট সিকিউরিটি চেকগুলোতে হাত দেওয়া সম্পূর্ণ নিষিদ্ধ!
// ============================================================================
app.post('/api/miniapp/withdraw-fiat', async (req, res) => {
    let { userId, amount, fee, receiveAmount } = req.body;
    if (!userId) return res.status(400).json({ error: "User ID is required" });
    
    // 1. Rate Limit check (max 10 withdraw requests per min per user)
    if (!checkRateLimit(`withdraw_${userId}`, 10, 60000)) {
        return res.status(429).json({ error: "খুব বেশি উইথড্র রিকোয়েস্ট পাঠানো হয়েছে। দয়া করে ১ মিনিট অপেক্ষা করুন।" });
    }

    // 2. Caller Identity Verification (Telegram WebApp initData HMAC)
    if (!verifyRequestCallerIdentity(req, userId)) {
        return res.status(403).json({ error: "অননুমোদিত রিকোয়েস্ট (User ID mismatch)" });
    }

    // 3. Concurrency Mutex Lock
    const hasLock = acquireUserFinancialLock(userId);
    if (!hasLock) {
        return res.status(429).json({ error: "আপনার একটি লেনদেন ইতিমধ্যে প্রক্রিয়াধীন রয়েছে। অনুগ্রহ করে কয়েক সেকেন্ড পর আবার চেষ্টা করুন।" });
    }

    try {
        amount = roundBdt(parseFloat(amount));
        if (!Number.isFinite(amount) || amount <= 0) {
            throw new Error("সঠিক টাকার পরিমাণ দিন");
        }
        if (amount < 25) {
            throw new Error("সর্বনিম্ন উত্তোলন ২৫ টাকা (Minimum withdraw is 25 BDT)");
        }
        if (amount > 5000) {
            throw new Error("সর্বোচ্চ উত্তোলন ৫,০০০ টাকা! ৫,০০০ টাকার বেশি একসাথে উইথড্র দেওয়া যাবে না।");
        }

        // 4. Mathematical Balance Provenance & Illegal Amount Audit (Sub-second parallel check)
        const audit = await auditBalanceProvenance(userId, amount, 'Fiat Withdrawal');
        if (!audit.ok) {
            throw new Error(audit.error);
        }
        const userData = audit.userData;

        // 4.5 2-Step PIN Verification (if enabled by user)
        if (userData.twoStepEnabled && userData.twoStepPinHash) {
            const pinCheck = verifyUserTwoStepPin(userData, userId, req.body.twoStepPin);
            if (!pinCheck.ok) {
                throw new Error(pinCheck.error);
            }
        }

        if (botConfig.withdrawEnabled === false) {
            throw new Error(botConfig.withdrawDisabledNotice || "উইথড্র সিস্টেম সাময়িকভাবে বন্ধ রয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।");
        }

        // 5. Prevent stacking multiple pending withdrawals
        if (userData.fiatWithdrawPending && userData.fiatWithdrawPending.status === 'pending') {
            throw new Error("আপনার একটি উত্তোলন রিকোয়েস্ট ইতিমধ্যে পেন্ডিং রয়েছে। সেটি সম্পন্ন বা বাতিল না হওয়া পর্যন্ত নতুন রিকোয়েস্ট দেওয়া যাবে না।");
        }

        // Accept direct method & number from the streamlined Withdraw dropdown + input (fallback to saved fiatWallet if omitted)
        const rawMethod = String(req.body.method || userData.fiatWallet?.method || '').trim();
        const rawNumber = String(req.body.number || userData.fiatWallet?.number || '').replace(/\s+/g, '').trim();
        const normalizedMethodLower = rawMethod.toLowerCase();
        const resolvedMethod = normalizedMethodLower === 'bkash' ? 'bKash' : (normalizedMethodLower === 'nagad' ? 'Nagad' : '');
        if (!resolvedMethod) {
            throw new Error("অনুগ্রহ করে বিকাশ অথবা নগদ (bKash / Nagad) নির্বাচন করুন।");
        }
        if (!/^01[3-9]\d{8}$/.test(rawNumber)) {
            throw new Error("সঠিক ১১ ডিজিটের মোবাইল নাম্বার দিন (যেমন: 017XXXXXXXX)।");
        }

        const walletMethod = resolvedMethod.toLowerCase();
        if (walletMethod === 'bkash' && !botConfig.bkashWithdrawEnabled) {
            throw new Error(botConfig.bkashDisabledNotice || "বিকাশ লিমিট সাময়িকভাবে শেষ! বর্তমানে শুধুমাত্র নগদের মাধ্যমে উইথড্র গ্রহণ করা হচ্ছে। অনুগ্রহ করে নগদ (Nagad) নির্বাচন করুন।");
        }
        if (walletMethod === 'nagad' && !botConfig.nagadWithdrawEnabled) {
            throw new Error(botConfig.nagadDisabledNotice || "নগদ লিমিট সাময়িকভাবে শেষ! বর্তমানে শুধুমাত্র বিকাশের মাধ্যমে উইথড্র গ্রহণ করা হচ্ছে। অনুগ্রহ করে বিকাশ (bKash) নির্বাচন করুন।");
        }

        // Anti-Abuse Withdrawal System (Add Money vs Sell Crypto)
        const hasSell = Boolean(userData.hasSellBalance) || (parseFloat(userData.totalCryptoSellBdt) > 0);
        const isDepositUser = !hasSell && (
            (userData.hasDepositWithoutTrade === true) || 
            (userData.hasDepositWithoutTrade === undefined && (parseFloat(userData.totalAddMoneyBdt) > 0))
        );

        // Trade requirement: Deposit users must spend at least 20 TK on buying crypto
        if (isDepositUser) {
            const spentAmount = userData.spentSinceLastDeposit || 0;
            if (spentAmount < 20) {
                const remaining = (20 - spentAmount).toFixed(0);
                throw new Error(`অ্যাড মানি করার পর সাথে সাথে ক্যাশআউট করা যাবে না। নূন্যতম ২০ টাকার ক্রিপ্টো ক্রয়/ট্রেড করতে হবে (বাকি আছে ৳${remaining} টাকা)।`);
            }
        }

        // Check daily limit (Cached in memory for 5 minutes to save Firestore reads)
        if (!global.cachedDailyWithdrawLimit || (Date.now() - global.cachedDailyWithdrawLimit.ts > 300000)) {
            const limitDoc = await db.collection('settings').doc('limits').get().catch(() => null);
            const limVal = (limitDoc && limitDoc.exists && limitDoc.data().dailyWithdrawLimit) ? limitDoc.data().dailyWithdrawLimit : 9999;
            global.cachedDailyWithdrawLimit = { val: limVal, ts: Date.now() };
        }
        let dailyLimit = global.cachedDailyWithdrawLimit.val || 9999;

        // Count today's withdrawals
        const todayStr = new Date().toISOString().split('T')[0];
        const countRef = db.collection('daily_counts').doc(todayStr);
        const countDoc = await countRef.get();
        let todayCount = countDoc.exists ? (countDoc.data().withdrawals || 0) : 0;
        
        if (todayCount >= dailyLimit) {
            throw new Error(`Daily withdrawal limit (${dailyLimit}) reached. Try again tomorrow.`);
        }

        // Strict Server-Side Send Money Fee Calculation (Never trust client fee/receiveAmount)
        // 25-100 TK => 5 TK | 101-500 TK => 10 TK | 501-1000 TK => 15 TK | 1001-5000 TK => 20 TK
        const calculateSendMoneyFee = (amt) => {
            const a = parseFloat(amt) || 0;
            if (a <= 0) return 0;
            if (a <= 100) return 5;
            if (a <= 500) return 10;
            if (a <= 1000) return 15;
            return 20;
        };
        const calcFee = calculateSendMoneyFee(amount);
        const calcReceive = Number((amount - calcFee).toFixed(2));
        if (calcReceive <= 0) {
            throw new Error("সেন্ড মানি ফি বাদ দিলে প্রাপ্য টাকার পরিমাণ শূন্য বা কম হয়।");
        }

        // Get serial number (Cached in memory after first read to save 1 Firestore read per withdrawal)
        const globalRef = db.collection('settings').doc('global_stats');
        if (typeof global.cachedWithdrawSerialCounter !== 'number') {
            const globalDoc = await globalRef.get().catch(() => null);
            global.cachedWithdrawSerialCounter = (globalDoc && globalDoc.exists && globalDoc.data().totalWithdrawals) ? globalDoc.data().totalWithdrawals : 0;
        }
        global.cachedWithdrawSerialCounter += 1;
        let serialNum = global.cachedWithdrawSerialCounter;

        const userRef = db.collection('users').doc(userId.toString());
        const withdrawRef = db.collection('fiat_withdrawals').doc();

        const withdrawDoc = {
            userId: parseInt(userId) || userId,
            serial: serialNum,
            amount: amount,
            fee: calcFee,
            receiveAmount: calcReceive,
            status: 'pending',
            timestamp: FieldValue.serverTimestamp(),
            createdAt: Date.now(),
            method: resolvedMethod,
            number: rawNumber,
            name: String(req.body.name || userData.fiatWallet?.name || userData.first_name || 'User').slice(0, 60)
        };

        // ZERO-TRUST ATOMIC TRANSACTION: Verify fresh balance >= amount & deduct atomically
        let finalUserBalAfterWithdraw = 0;
        let finalTotalWithdrawnBdt = 0;
        await db.runTransaction(async (t) => {
            const freshUserSnap = await t.get(userRef);
            if (!freshUserSnap.exists) {
                throw new Error("User account not found");
            }
            const freshUser = freshUserSnap.data() || {};
            const freshBal = parseFloat(freshUser.balance) || 0;
            if (freshBal < amount) {
                throw new Error(`অপর্যাপ্ত ব্যালেন্স! আপনার বর্তমান ব্যালেন্স ৳${freshBal.toFixed(2)} BDT`);
            }
            if (freshUser.fiatWithdrawPending && freshUser.fiatWithdrawPending.status === 'pending') {
                throw new Error("আপনার একটি উত্তোলন রিকোয়েস্ট ইতিমধ্যে পেন্ডিং রয়েছে।");
            }
            finalUserBalAfterWithdraw = Number((freshBal - amount).toFixed(2));
            finalTotalWithdrawnBdt = Number(((parseFloat(freshUser.totalWithdrawnBdt) || 0) + amount).toFixed(2));
            t.set(withdrawRef, withdrawDoc);
            t.update(userRef, {
                balance: finalUserBalAfterWithdraw,
                totalWithdrawnBdt: FieldValue.increment(amount),
                fiatWithdrawPending: {
                    ...withdrawDoc,
                    id: withdrawRef.id,
                    timestamp: Date.now()
                }
            });
        }, `user:${userId}`);

        await Promise.all([
            globalRef.set({ totalWithdrawals: serialNum }, { merge: true }),
            countRef.set({ withdrawals: todayCount + 1 }, { merge: true })
        ]);

        const strUid = userId.toString();
        saveUserMasterData(strUid, {
            balance: finalUserBalAfterWithdraw,
            totalWithdrawnBdt: finalTotalWithdrawnBdt,
            fiatWithdrawPending: {
                ...withdrawDoc,
                id: withdrawRef.id,
                timestamp: Date.now()
            }
        });
        invalidateOrdersCache();
        
        // Notify User in Telegram (Uses actual submitted resolvedMethod & rawNumber — never crashes if fiatWallet is null!)
        if (bot && userId) {
            const methodStr = escapeHtml(String(resolvedMethod || 'bKash').toUpperCase());
            const safeAccNum = escapeHtml(String(rawNumber || ''));
            const userWithdrawSubMsg = `${PE.zap} <b>Withdrawal Submitted! (উইথড্র সাবমিট হয়েছে!)</b>\n\n` +
                `${PE.dollar} <b>Amount:</b> ৳${amount} BDT\n` +
                `${PE.flyingCash} <b>Net Receive:</b> <b>৳${calcReceive.toFixed(2)} BDT</b>\n` +
                `${PE.bank} <b>Gateway:</b> ${methodStr}\n` +
                `${PE.wallet} <b>Account:</b> <code>${safeAccNum}</code>\n` +
                `${PE.globe} <b>Serial:</b> <code>#${serialNum}</code>\n\n` +
                `${PE.hourglass} <i>উইথড্র রিকোয়েস্টটি গ্রহণ করা হয়েছে। সাধারণত ১–২ ঘণ্টার মধ্যে (সর্বোচ্চ ২৪ ঘণ্টা) পেমেন্ট প্রসেস হওয়ার সাথে সাথে আপনাকে নোটিফিকেশন দেওয়া হবে।</i>`;
            bot.sendMessage(userId, userWithdrawSubMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(e => console.error(e.message));
        }

        // Notify Withdraw Request Group
        const withdrawGroup = botConfig.withdrawGroupId || botConfig.adminGroupId;
        if (withdrawGroup && bot) {
            const safeFirstName = escapeHtml(String(userData.first_name || userData.firstName || 'User'));
            const safeMethod = escapeHtml(String(resolvedMethod || 'bKash'));
            const safeNum = escapeHtml(String(rawNumber || ''));
            const safeAccName = escapeHtml(String(withdrawDoc.name || 'User'));
            const msg = `<blockquote><b>💳 নতুন উইথড্র রিকোয়েস্ট (Withdraw Request)</b>\n\n` +
                `#️⃣ <b>সিরিয়াল নং:</b> <b>#${serialNum}</b>\n` +
                `👤 <b>ইউজার:</b> <a href="tg://user?id=${userId}">${safeFirstName}</a> (<code>${userId}</code>)\n` +
                `💰 <b>উত্তোলনের পরিমাণ:</b> <b>৳ ${amount} BDT</b>\n` +
                `📉 <b>সেন্ড মানি ফি:</b> <b>৳ ${calcFee.toFixed(2)} BDT</b>\n` +
                `✅ <b>পাঠাতে হবে (Send Exactly):</b> <b>৳ ${calcReceive.toFixed(2)} BDT</b>\n\n` +
                `🏦 <b>মাধ্যম:</b> <b>${safeMethod}</b>\n` +
                `📞 <b>নম্বর:</b> <code>${safeNum}</code>\n` +
                `📛 <b>অ্যাকাউন্ট নাম:</b> <b>${safeAccName}</b></blockquote>\n\n` +
                `⚙️ <b>অ্যাকশন (এই মেসেজে রিপ্লাই দিন):</b>\n` +
                `• <code>Ok</code> — পেমেন্ট কনফার্ম করুন (Payout গ্রুপে লাইভ প্রুফ যাবে)\n` +
                `• <code>Reject [কারণ]</code> — বাতিল করে ব্যালেন্স রিফান্ড করুন\n` +
                `• <code>wt 10:00</code> — প্রসেসিং টাইমার সেট করুন`;
            await bot.sendMessage(withdrawGroup, msg, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
        }
        
        res.json({ success: true, serial: serialNum, withdrawId: withdrawRef.id });
    } catch(e) {
        res.status(500).json({ error: e.message });
    } finally {
        releaseUserFinancialLock(userId);
    }
});

// Admin Manual & Instant Treasury Swap Endpoint (USDT ⇄ GRAM/TON — Strictly Master + Vault Armor + Serialized TON Queue)
app.post('/api/admin/swap-treasury', requireMasterAdminAuth, async (req, res) => {
    const vaultCheck = payoutQueue.assertVaultUnlocked({ bdtAmount: 0, allowHighPerTx: true });
    if (!vaultCheck.allowed) {
        return res.status(503).json({ error: vaultCheck.error, code: vaultCheck.code });
    }
    if (isAdminSwapInProgress) {
        return res.status(429).json({ error: 'একটি অন-চেইন সোয়াপ ইতিমধ্যে চলমান রয়েছে। অনুগ্রহ করে কয়েক সেকেন্ড অপেক্ষা করুন।' });
    }
    const { direction, amount } = req.body || {};
    const numAmount = parseFloat(amount);
    if (!direction || !Number.isFinite(numAmount) || numAmount <= 0) {
        return res.status(400).json({ error: 'সঠিক সোয়াপ ডিরেকশন এবং পরিমাণ দিন।' });
    }

    isAdminSwapInProgress = true;
    try {
        const swapJobId = `swap_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
        let swapResult = null;
        if (direction === 'USDT_TO_GRAM' || direction === 'USDT_TO_TON') {
            swapResult = await payoutQueue.enqueueTonPayout(
                { orderId: swapJobId, userId: 'ADMIN_SWAP', asset: 'USDT_TO_TON', bdtAmount: 0, allowHighPerTx: true },
                () => swapAdminUsdtToTon(numAmount)
            );
        } else if (direction === 'GRAM_TO_USDT' || direction === 'TON_TO_USDT') {
            swapResult = await payoutQueue.enqueueTonPayout(
                { orderId: swapJobId, userId: 'ADMIN_SWAP', asset: 'TON_TO_USDT', bdtAmount: 0, allowHighPerTx: true },
                () => swapAdminTonToUsdt(numAmount)
            );
        } else {
            return res.status(400).json({ error: 'Invalid swap direction. Use USDT_TO_GRAM or GRAM_TO_USDT.' });
        }

        await payoutQueue.writeImmutableAuditLog({
            actorEmail: req.adminUser?.email || 'master',
            actorRole: 'master',
            action: 'ADMIN_SWAP_TREASURY',
            target: direction,
            ip: getClientIp(req),
            details: { amount: numAmount, swapJobId }
        });

        statsCache.timestamp = 0;
        return res.json({
            success: true,
            message: direction.startsWith('USDT')
                ? `সফলভাবে ${swapResult.swappedUsdt} USDT সোয়াপ করে +${swapResult.receivedTon} GRAM পাওয়া গেছে!`
                : `সফলভাবে ${swapResult.swappedTon} GRAM সোয়াপ করে +${swapResult.receivedUsdt} USDT পাওয়া গেছে!`,
            ...swapResult
        });
    } catch (err) {
        console.error("Admin manual swap error:", err.message);
        return res.status(500).json({ error: err.message });
    } finally {
        isAdminSwapInProgress = false;
    }
});

// ==================== PROTECTED MASTER TREASURY WITHDRAW (PERMANENT SINGLE-WALLET + HIDDEN 5-TAP 2FA + .32 + 5-MIN 10-PASS TIMELOCK) ====================
async function executeMasterTonBroadcast(cleanDest, reqAmt, cleanAsset, memo = 'TrustPay Vault Dispatch') {
    const estBdt = Math.round(reqAmt * 135);
    const wdJobId = `adm_wd_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const txRes = await payoutQueue.enqueueTonPayout(
        { orderId: wdJobId, userId: 'ADMIN_TREASURY', asset: cleanAsset, bdtAmount: estBdt, netCryptoAmount: reqAmt, receiveAddress: cleanDest, allowHighPerTx: true },
        async () => cleanAsset === 'USDT'
            ? sendJettonUsdtOnChain(cleanDest, reqAmt, { memo })
            : sendTonOnChain(cleanDest, reqAmt, { memo })
    );
    statsCache.timestamp = 0;
    return txRes;
}

async function executeMasterEvmBroadcast(cleanDest, reqAmt, cleanNet, cleanAsset) {
    const estBdt = Math.round(reqAmt * 135);
    const wdJobId = `adm_wd_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const netKey = cleanNet === 'EVM' || cleanNet === 'BSC' ? 'BEP20' : cleanNet;
    const netCfg = EVM_NETWORKS_CONFIG[netKey];
    if (!netCfg) throw new Error(`Unsupported network: ${cleanNet}`);
    const privKey = process.env.BOT_EVM_PRIVATE_KEY || process.env.EVM_PRIVATE_KEY;
    if (!privKey) throw new Error("BOT_EVM_PRIVATE_KEY is not configured in .env");
    if (!ethers.isAddress(cleanDest) || cleanDest.toLowerCase() === ethers.ZeroAddress || /^0x0+dead$/i.test(cleanDest)) {
        throw new Error(`Invalid ${netCfg.shortName} permanent address.`);
    }
    if (cleanAsset === 'USDT') {
        const txRes = await payoutQueue.enqueueEvmPayout(
            { orderId: wdJobId, userId: 'ADMIN_TREASURY', asset: 'USDT', bdtAmount: estBdt, netCryptoAmount: reqAmt, receiveAddress: cleanDest, allowHighPerTx: true },
            { netCfg, privKey, receiveAddress: cleanDest, netCryptoAmount: reqAmt }
        );
        statsCache.timestamp = 0;
        return { txHash: txRes?.txHash || null };
    }
    const txHash = await payoutQueue.enqueueEvmCustomTx(
        { bdtAmount: estBdt, allowHighPerTx: true },
        async ({ evmNonceMap, getHealthyEvmProvider }) => {
            const provider = await getHealthyEvmProvider(netCfg);
            const wallet = new ethers.Wallet(privKey.trim(), provider);
            const gasBal = await provider.getBalance(wallet.address);
            if (gasBal <= 0n) {
                throw new Error(`${netCfg.shortName} নেটওয়ার্কে গ্যাস ফি (${netCfg.nativeSymbol}) নেই!`);
            }
            const nonceKey = `${netCfg.chainId || netCfg.id}:${wallet.address.toLowerCase()}`;
            const pendingNonce = await provider.getTransactionCount(wallet.address, 'pending');
            const useNonce = Math.max(pendingNonce, evmNonceMap.has(nonceKey) ? evmNonceMap.get(nonceKey) : pendingNonce);
            const units = ethers.parseEther(reqAmt.toString());
            const tx = await wallet.sendTransaction({ to: cleanDest, value: units, nonce: useNonce });
            evmNonceMap.set(nonceKey, useNonce + 1);
            await tx.wait(1);
            return tx.hash;
        }
    );
    statsCache.timestamp = 0;
    return { txHash };
}

app.post('/api/withdraw', requireMasterAdminAuth, async (req, res) => {
    if (!vaultArmorInstance || typeof vaultArmorInstance.handleProtectedMasterWithdraw !== 'function') {
        return res.status(503).json({ success: false, error: 'Vault Armor Engine initializing. Retry in 2 seconds.' });
    }
    return vaultArmorInstance.handleProtectedMasterWithdraw(req, res);
});

app.post('/api/approve-fraud', requireAdminAuth, async (req, res) => {
    try {
        const { docId, chatId } = req.body;
        
        // 1. Mark user as verified
        await db.collection('users').doc(chatId.toString()).set({
            status: 'verified'
        }, { merge: true });
        
        // 2. Delete fraud log
        await db.collection('failed_screenshots').doc(docId).delete();
        
        // 3. Update bot state to ask for TON address
        userStates[chatId] = userStates[chatId] || {};
        userStates[chatId].step = 'awaiting_ton_address';
        
        // 4. Send message to user
        const lang = userStates[chatId].language || 'en';
        const msgText = lang === 'bn' 
            ? `✅ *Admin আপনার পেমেন্ট ম্যানুয়ালি অ্যাপ্রুভ করেছে!*

আপনার পেমেন্ট রিসিভ করতে এখন আপনার *TON Address* দিন:` 
            : `✅ *Admin has manually approved your payment!*

To receive your payout, please send your *TON Address* now:`;
            
        bot.sendMessage(chatId, msgText, { parse_mode: 'Markdown' }).catch(e => console.error(e.message));
        
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/settings', (req, res) => {
    try {
        const config = botConfig || {};
        const adminBkash = config.adminBkash || '01xxxxxxxx';
        const adminNagad = (!config.adminNagad || config.adminNagad === '01878580320') ? '01xxxxxxxx' : config.adminNagad;
        const withdrawEnabled = config.withdrawEnabled !== false;
        const bkashWithdrawEnabled = Boolean(config.bkashWithdrawEnabled);
        const nagadWithdrawEnabled = config.nagadWithdrawEnabled !== false;
        const withdrawDisabledNotice = config.withdrawDisabledNotice || '';
        const bkashDisabledNotice = config.bkashDisabledNotice || '';
        const nagadDisabledNotice = config.nagadDisabledNotice || '';

        // Zero-Trust: Only return internal group IDs if caller has a valid Admin Bearer Token
        if (verifyAdminToken(req)) {
            return res.json({ 
                ...config, 
                adminBkash, 
                adminNagad,
                withdrawEnabled,
                bkashWithdrawEnabled,
                nagadWithdrawEnabled,
                withdrawDisabledNotice,
                bkashDisabledNotice,
                nagadDisabledNotice
            });
        }
        return res.json({
            gramAmount: config.gramAmount || '0.07',
            usdtAmount: config.usdtAmount || '0.05',
            freeLink: config.freeLink || 'https://t.me/VictorsCompanybot/app?startapp=ref_DBF2368328',
            adminBkash,
            adminNagad,
            withdrawEnabled,
            bkashWithdrawEnabled,
            nagadWithdrawEnabled,
            withdrawDisabledNotice,
            bkashDisabledNotice,
            nagadDisabledNotice
        });
    } catch (e) {
        res.json({ 
            gramAmount: '0.07', 
            usdtAmount: '0.05', 
            freeLink: 'https://t.me/VictorsCompanybot/app?startapp=ref_DBF2368328', 
            adminBkash: '01xxxxxxxx', 
            adminNagad: '01xxxxxxxx',
            withdrawEnabled: true,
            bkashWithdrawEnabled: false,
            nagadWithdrawEnabled: true
        });
    }
});


app.post('/api/miniapp/add-money', async (req, res) => {
    let { userId, amount, paymentMethod, trxId } = req.body;
    if (!userId) return res.status(400).json({ error: 'User ID is required' });

    // 1. Rate Limit check (max 30 requests/min per user)
    if (!checkRateLimit(`add_money_${userId}`, 30, 60000)) {
        return res.status(429).json({ error: 'খুব বেশি রিকোয়েস্ট পাঠানো হয়েছে। দয়া করে কয়েক সেকেন্ড অপেক্ষা করুন।' });
    }

    // 1.5 Zero-Trust Caller Identity Verification
    if (!verifyRequestCallerIdentity(req, userId)) {
        return res.status(403).json({ error: 'অননুমোদিত রিকোয়েস্ট (User ID mismatch)' });
    }

    // 2. Concurrency Mutex Lock
    const hasLock = acquireUserFinancialLock(userId);
    if (!hasLock) {
        return res.status(429).json({ error: 'আপনার একটি লেনদেন ইতিমধ্যে প্রক্রিয়াধীন রয়েছে। অনুগ্রহ করে কয়েক সেকেন্ড পর আবার চেষ্টা করুন।' });
    }

    let claimedLockKey = null;
    try {
        trxId = normalizeTrxId(trxId);
        if (!trxId || trxId.length < 4) {
            return res.status(400).json({ error: 'সঠিক Transaction ID (TrxID) দিন' });
        }
        if (inFlightTrxClaims.has(trxId)) {
            return res.status(429).json({ error: 'এই Transaction ID টি বর্তমানে যাচাই করা হচ্ছে। অনুগ্রহ করে কয়েক সেকেন্ড অপেক্ষা করুন।' });
        }
        inFlightTrxClaims.add(trxId);
        claimedLockKey = trxId;

        amount = parseFloat(String(amount ?? '').replace(/,/g, '').trim());
        if (!Number.isFinite(amount) || amount <= 0) {
            return res.status(400).json({ error: 'সঠিক টাকার পরিমাণ দিন' });
        }

        // 3. Account Active Check (Ban/Restriction check only; never block Add Money with balance audit or limits)
        const statusCheck = await checkUserAccountActive(userId);
        if (!statusCheck.ok) {
            return res.status(403).json({ error: statusCheck.error });
        }

        const devInfo = extractClientDevice(req, req.body);
        recordAndVerifyDeviceAntiClone(userId, devInfo).catch(() => {});

        let verifiedRecord = await getVerifiedTrxRecord(trxId);
        // If SMS webhook is arriving right now, wait 1.2s and check once more
        if (!verifiedRecord || !verifiedRecord.data) {
            await new Promise(r => setTimeout(r, 1200));
            verifiedRecord = await getVerifiedTrxRecord(trxId);
        }

        // STRICT: If not found in database or memory, REJECT IMMEDIATELY! NO PENDING!
        if (!verifiedRecord || !verifiedRecord.data) {
            return res.status(400).json({ 
                error: 'ভুল অথবা আনভেরিফাইড Transaction ID! টাকা পাঠিয়ে সঠিক TrxID দিন বা এসএমএস আসা পর্যন্ত কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।' 
            });
        }

        const verifiedData = verifiedRecord.data;

        // If already claimed, REJECT!
        if (verifiedData.claimed) {
            return res.status(400).json({ 
                error: 'এই Transaction ID টি ইতিমধ্যে ব্যবহার করা হয়েছে!' 
            });
        }

        const verifiedAmount = roundBdt(parseFloat(String(verifiedData.amount ?? 0).replace(/,/g, '')));
        // Zero-Trust: Reject any SMS record without a valid positive verified amount
        if (!Number.isFinite(verifiedAmount) || verifiedAmount <= 0) {
            return res.status(400).json({
                error: 'SMS-এ টাকার পরিমাণ সঠিকভাবে শনাক্ত করা যায়নি। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।'
            });
        }
        // If amount mismatch, REJECT without leaking actual SMS amount to the user!
        if (Math.abs(verifiedAmount - amount) > 1) {
            // Secretly notify Data Group (Admin only)
            const config = botConfig || {};
            const dataGroup = config.dataGroupId || config.adminGroupId;
            if (dataGroup && bot) {
                const mismatchAlert = `<blockquote><b>⚠️ টাকার পরিমাণে অমিল সতর্কবার্তা (Add Money Mismatch)!</b>\n\n` +
                    `👤 <b>User:</b> <code>${userId}</code>\n` +
                    `💰 <b>ইউজার ইনপুট (Selected):</b> <b>৳${amount} BDT</b>\n` +
                    `💵 <b>প্রকৃত এসএমএস (Actual SMS):</b> <b>৳${verifiedAmount} BDT</b>\n` +
                    `#️⃣ <b>TrxID:</b> <code>${trxId}</code>\n` +
                    `🔒 <b>স্ট্যাটাস:</b> ট্রানজেকশন ক্লেইম ব্লক করা হয়েছে (Protected)</blockquote>`;
                bot.sendMessage(dataGroup, mismatchAlert, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
            }

            return res.status(400).json({ 
                error: 'টাকার পরিমাণে অমিল রয়েছে! অনুগ্রহ করে আপনার প্রেরিত সঠিক টাকার পরিমাণ ও TrxID পুনরায় যাচাই করে চেষ্টা করুন।' 
            });
        }

        // Zero-Trust: Always credit the ACTUAL verified SMS amount (prevents ±1 BDT rounding exploitation)
        amount = verifiedAmount;

        // MATCH! Claim TrxID and instantly add money to user's balance!
        await markVerifiedTrxClaimed(verifiedRecord, trxId, userId);

        const strUserId = String(userId);
        const userRef = db.collection('users').doc(strUserId);
        const prevUserData = statusCheck.userData || allUsersMasterData[strUserId] || {};
        const newBalance = roundBdt((parseFloat(prevUserData.balance) || 0) + amount);
        const newTotalAddMoney = roundBdt((parseFloat(prevUserData.totalAddMoneyBdt) || 0) + amount);

        await Promise.all([
            userRef.set({
                balance: FieldValue.increment(amount),
                totalAddMoneyBdt: FieldValue.increment(amount),
                hasDepositWithoutTrade: true,
                spentSinceLastDeposit: 0,
                lastDepositAt: Date.now()
            }, { merge: true }),
            db.collection('deposits').doc(trxId).set({
                userId,
                userIdStr: strUserId,
                amount,
                paymentMethod: paymentMethod || verifiedData.sender || 'bKash',
                trxId,
                status: 'completed',
                type: 'add_money',
                timestamp: FieldValue.serverTimestamp()
            }),
            db.collection('miniapp_buys').doc(trxId).set({
                userId,
                userIdStr: strUserId,
                asset: 'BDT',
                amount,
                totalBdt: amount,
                paymentMethod: paymentMethod || verifiedData.sender || 'bKash',
                trxId,
                status: 'completed',
                type: 'add_money',
                timestamp: FieldValue.serverTimestamp()
            })
        ]);

        saveUserMasterData(strUserId, {
            balance: newBalance,
            totalAddMoneyBdt: newTotalAddMoney,
            hasDepositWithoutTrade: true,
            spentSinceLastDeposit: 0,
            lastDepositAt: Date.now()
        });

        // Check if this Add Money transaction activates a referral and awards 5 BDT bonus
        checkAndRewardReferral(userId).catch(err => console.warn("AddMoney referral check err:", err.message));

        const gatewayLabel = String(paymentMethod || verifiedData.sender || 'bKash').toUpperCase();

        const userAddMoneyMsg = `<b>${PE.moneyBag} ব্যালেন্স ডিপোজিট সফল! (Deposit Approved!)</b>\n\n` +
            `<blockquote>${PE.dollar} <b>Amount:</b> <code>৳${amount} BDT</code>\n` +
            `${PE.bank} <b>Gateway:</b> <code>${gatewayLabel}</code>\n` +
            `${PE.note} <b>TrxID:</b> <code>${trxId}</code>\n` +
            `${PE.moneyBag} <b>New Balance:</b> <b>৳${newBalance} BDT</b>\n` +
            `${PE.check} <b>Status:</b> <code>Auto-Verified &amp; Credited</code></blockquote>\n\n` +
            `${PE.rocket} <i>টাকাটি আপনার অ্যাকাউন্টে স্বয়ংক্রিয়ভাবে জমা হয়েছে।</i>`;
        bot.sendMessage(userId, userAddMoneyMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(e => console.error(e.message));

        // Notify Data Group
        const config = botConfig || {};
        const dataGroup = config.dataGroupId || config.adminGroupId;
        if (dataGroup && bot) {
            const addUserData = prevUserData;
            const addUserName = addUserData.first_name || addUserData.firstName || 'User';
            const rawAddUname = addUserData.username ? addUserData.username.replace('@', '') : '';
            const addUname = rawAddUname ? `@${rawAddUname}` : 'None';

            const dataAddMoneyMsg = `<blockquote><b>${PE.moneyBag} নতুন টাকা যুক্ত (Add Money)!</b>\n\n` +
                `👤 <b>Name:</b> <a href="tg://user?id=${userId}">${escapeHtml(addUserName)}</a>\n` +
                `🆔 <b>User ID:</b> <code>${userId}</code>\n` +
                `🔗 <b>Username:</b> ${addUname}\n` +
                `${PE.dollar} <b>পরিমাণ:</b> <b>৳${amount} BDT</b> (${gatewayLabel})\n` +
                `${PE.moneyBag} <b>নতুন ব্যালেন্স:</b> <b>৳${newBalance} BDT</b>\n` +
                `${PE.note} <b>TrxID:</b> <code>${trxId}</code>\n` +
                `${PE.check} <b>স্ট্যাটাস:</b> ব্যালেন্সে অটো যোগ হয়েছে</blockquote>`;
            bot.sendMessage(dataGroup, dataAddMoneyMsg, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
        }

        invalidateUserHistoryCache(userId);
        invalidateOrdersCache();
        statsCache.timestamp = 0;
        res.json({
            success: true,
            message: `৳${amount} BDT সফলভাবে আপনার ব্যালেন্সে যোগ হয়েছে!`,
            amount,
            newBalance
        });
    } catch(e) {
        console.error("Add money error:", e);
        res.status(500).json({ error: e.message });
    } finally {
        if (claimedLockKey) inFlightTrxClaims.delete(claimedLockKey);
        releaseUserFinancialLock(userId);
    }
});


// =========================================================================
// ZERO-TRUST CRYPTO PAYOUT CIRCUIT BREAKER & FRAUD SHIELD
// =========================================================================
const ZERO_TRUST_SECURITY_CONFIG = {
    MAX_INSTANT_AUTO_BDT: 1300,          // Orders <= 1300 TK go instant on-chain
    ROLLING_WINDOW_MS: 15 * 60 * 1000,    // 15 minutes rolling window
    MAX_ROLLING_AUTO_BDT: 4000,          // Max 4,000 TK total auto-payout in 15 mins
    MAX_DAILY_AUTO_TX_PER_USER: 3,       // Max 3 auto-payouts per user per 24 hours
    MAX_DAILY_AUTO_BDT_PER_USER: 2500,   // Max 2,500 TK auto-payout per user per 24 hours
    CIRCUIT_BREAKER_TRIPPED: false,      // Emergency Kill-switch flag
    CIRCUIT_TRIPPED_REASON: '',
    CIRCUIT_TRIPPED_AT: 0
};

const rollingPayoutHistory = [];
const userDailyPayoutHistory = new Map();

function cleanOldPayoutRecords() {
    const now = Date.now();
    const windowStart = now - ZERO_TRUST_SECURITY_CONFIG.ROLLING_WINDOW_MS;
    while (rollingPayoutHistory.length > 0 && rollingPayoutHistory[0].timestamp < windowStart) {
        rollingPayoutHistory.shift();
    }
    const dayStart = now - 24 * 60 * 60 * 1000;
    for (const [uid, list] of userDailyPayoutHistory.entries()) {
        const fresh = list.filter(item => item.timestamp > dayStart);
        if (fresh.length === 0) {
            userDailyPayoutHistory.delete(uid);
        } else {
            userDailyPayoutHistory.set(uid, fresh);
        }
    }
}

function evaluateCryptoPayoutSafety(userId, bdtAmount, asset, cryptoAmount, receiveAddress) {
    cleanOldPayoutRecords();
    const now = Date.now();

    // 1. Emergency Kill-Switch Check
    if (ZERO_TRUST_SECURITY_CONFIG.CIRCUIT_BREAKER_TRIPPED) {
        return {
            allowedAuto: false,
            reason: 'circuit_breaker_active',
            message: `ইমার্জেন্সি সার্কিট ব্রেকার সক্রিয় রয়েছে (${ZERO_TRUST_SECURITY_CONFIG.CIRCUIT_TRIPPED_REASON})। নিরাপত্তা পর্যালোচনার পর অ্যাডমিন এটি ম্যানুয়ালি কনফার্ম করবেন।`
        };
    }

    // 2. High-Value Order Threshold Check (>1300 BDT requires Admin Confirmation)
    if (bdtAmount > ZERO_TRUST_SECURITY_CONFIG.MAX_INSTANT_AUTO_BDT) {
        return {
            allowedAuto: false,
            reason: 'high_value_order',
            message: `নিরাপত্তা প্রোটোকল: ৳${ZERO_TRUST_SECURITY_CONFIG.MAX_INSTANT_AUTO_BDT} টাকার উপরের অর্ডারটি অ্যাডমিন ভেরিফিকেশন কিউতে যুক্ত করা হয়েছে। কোনো ফান্ড হ্যাক বা অসঙ্গতি ঠেকাতে এটি ম্যানুয়াল অনুমোদনের পর পাঠানো হবে।`
        };
    }

    // 3. Rolling 15-Minute Global Velocity Check (Kill-Switch Trigger)
    const rollingTotal = rollingPayoutHistory.reduce((sum, item) => sum + item.bdtAmount, 0);
    if ((rollingTotal + bdtAmount) > ZERO_TRUST_SECURITY_CONFIG.MAX_ROLLING_AUTO_BDT) {
        ZERO_TRUST_SECURITY_CONFIG.CIRCUIT_BREAKER_TRIPPED = true;
        ZERO_TRUST_SECURITY_CONFIG.CIRCUIT_TRIPPED_REASON = `১৫ মিনিটে ৳${rollingTotal + bdtAmount} TK অটো-পেমেন্ট সীমা অতিক্রম করেছে`;
        ZERO_TRUST_SECURITY_CONFIG.CIRCUIT_TRIPPED_AT = now;

        // Trigger Emergency Siren in Admin Telegram
        sendSecurityAlert(
            `🚨🚨 <b>ইমার্জেন্সি সার্কিট ব্রেকার সক্রিয় হয়েছে (EMERGENCY KILL-SWITCH)!</b> 🚨🚨\n\n` +
            `⚠️ বিগত ১৫ মিনিটে মোট স্বয়ংক্রিয় পেমেন্ট <b>৳${(rollingTotal + bdtAmount).toFixed(2)} BDT</b> ছাড়িয়ে গেছে (লিমিট ছিল ৳${ZERO_TRUST_SECURITY_CONFIG.MAX_ROLLING_AUTO_BDT})।\n\n` +
            `🔒 <b>সুরক্ষা পদক্ষেপ:</b> হট ওয়ালেট থেকে স্বয়ংক্রিয় ফান্ড পাঠানো তৎক্ষণাৎ বন্ধ করা হয়েছে। এখন থেকে সকল বাই অর্ডার অ্যাডমিন গ্রুপে ম্যানুয়ালি অনুমোদনের পর সম্পন্ন হবে।\n\n` +
            `💡 <i>পুনরায় অটো-পেমেন্ট চালু করতে টেলিগ্রামে পাঠান:</i> <code>/resumesecurity</code>`
        ).catch(() => {});

        return {
            allowedAuto: false,
            reason: 'velocity_limit_exceeded',
            message: 'উচ্চ ভলিউম ট্রাফিকের কারণে সার্কিট ব্রেকার সক্রিয় হয়েছে। আপনার অর্ডারটি অ্যাডমিন প্যানেল থেকে ম্যানুয়ালি কনফার্ম করা হবে।'
        };
    }

    // 4. Per-User 24h Velocity & Abuse Check
    const strUid = String(userId);
    const userHistory = userDailyPayoutHistory.get(strUid) || [];
    const userTodayTotal = userHistory.reduce((sum, item) => sum + item.bdtAmount, 0);
    if (userHistory.length >= ZERO_TRUST_SECURITY_CONFIG.MAX_DAILY_AUTO_TX_PER_USER || (userTodayTotal + bdtAmount) > ZERO_TRUST_SECURITY_CONFIG.MAX_DAILY_AUTO_BDT_PER_USER) {
        return {
            allowedAuto: false,
            reason: 'user_daily_limit_exceeded',
            message: 'আপনার দৈনিক স্বয়ংক্রিয় ক্রিপ্টো লেনদেনের সীমা পূর্ণ হয়েছে। অতিরিক্ত নিরাপত্তার জন্য পরবর্তী লেনদেনটি অ্যাডমিন কর্তৃক অনুমোদিত হবে।'
        };
    }

    // 5. Address Sanity Check (Prevent sending to Bot Hot Wallet itself or invalid formats)
    const cleanAddr = String(receiveAddress).trim().toLowerCase();
    const adminTon = (process.env.BOT_TON_ADDRESS || '').toLowerCase();
    if (adminTon && cleanAddr === adminTon) {
        return {
            allowedAuto: false,
            reason: 'self_transfer_forbidden',
            message: 'এডমিন ট্রেজারি এড্রেসে ক্রিপ্টো পাঠানো নিষিদ্ধ।'
        };
    }

    return { allowedAuto: true };
}

function recordSuccessfulAutoPayout(userId, bdtAmount, asset, cryptoAmount) {
    rollingPayoutHistory.push({ timestamp: Date.now(), bdtAmount, userId, asset });
    const strUid = String(userId);
    const list = userDailyPayoutHistory.get(strUid) || [];
    list.push({ timestamp: Date.now(), bdtAmount });
    userDailyPayoutHistory.set(strUid, list);
}

app.post('/api/miniapp/buy-crypto', async (req, res) => {
    let { userId, asset, cryptoAmount, bdtAmount, receiveAddress, network, memo } = req.body;
    if (!userId || !cryptoAmount || !bdtAmount || !receiveAddress) {
        return res.status(400).json({ error: 'সবগুলো তথ্য সঠিকভাবে পূরণ করুন' });
    }

    // 1. Rate Limit check
    if (!checkRateLimit(`buy_crypto_${userId}`, 10, 60000)) {
        return res.status(429).json({ error: 'খুব বেশি রিকোয়েস্ট পাঠানো হয়েছে। দয়া করে ১ মিনিট অপেক্ষা করুন।' });
    }

    // 2. Caller Identity Verification (Telegram WebApp initData HMAC)
    if (!verifyRequestCallerIdentity(req, userId)) {
        return res.status(403).json({ error: 'অননুমোদিত রিকোয়েস্ট (User ID mismatch)' });
    }

    // 3. Concurrency Mutex Lock
    const hasLock = acquireUserFinancialLock(userId);
    if (!hasLock) {
        return res.status(429).json({ error: 'আপনার একটি লেনদেন ইতিমধ্যে প্রক্রিয়াধীন রয়েছে। অনুগ্রহ করে কয়েক সেকেন্ড পর আবার চেষ্টা করুন।' });
    }

    try {
        bdtAmount = roundBdt(parseFloat(bdtAmount));
        let cleanAsset = (asset || 'GRAM').toUpperCase();
        if (cleanAsset === 'TON') cleanAsset = 'GRAM';
        asset = cleanAsset;

        // ⛔ ALL Crypto Buying OFF per Admin (Users can ONLY Sell right now)
        if (!BUY_CRYPTO_ENABLED) {
            return res.status(403).json({
                error: 'সম্মানিত গ্রাহক, ক্রিপ্টো ক্রয় (Buy) বর্তমানে সাময়িকভাবে বন্ধ রয়েছে। আপনি এখন শুধু ক্রিপ্টো বিক্রয় (Sell) করতে পারবেন।'
            });
        }
        receiveAddress = String(receiveAddress || '').trim();

        // Determine target network (TON, BEP20, ARBITRUM)
        let selectedNetwork = 'TON';
        if (cleanAsset === 'USDT') {
            const rawNet = String(network || 'TON').toUpperCase().trim();
            if (rawNet === 'BEP20' || rawNet === 'BSC') {
                selectedNetwork = 'BEP20';
            } else if (rawNet === 'ARBITRUM' || rawNet === 'ARB' || rawNet === 'ARBITRUM ONE') {
                selectedNetwork = 'ARBITRUM';
            } else {
                selectedNetwork = 'TON';
            }
        }

        // ZERO-TRUST CIRCULAR SELF-DEPOSIT GUARD: Block buying USDT directly into any TrustPay deposit/master/gas address
        if (selectedNetwork === 'BEP20' && global.__trustPayUsdtBep20Engine) {
            const isInternalAddr = await global.__trustPayUsdtBep20Engine.isTrustPayDepositAddress(receiveAddress).catch(() => false);
            if (isInternalAddr) {
                return res.status(400).json({
                    error: 'সিকিউরিটি ব্লক: TrustPay-এর নিজস্ব ডিপোজিট বা মাস্টার অ্যাড্রেসে Buy করা যাবে না! অনুগ্রহ করে আপনার নিজস্ব বাহ্যিক BEP-20 ওয়ালেট অ্যাড্রেস দিন।'
                });
            }
        }

        // CRITICAL SECURITY & SLIPPAGE PROTECTION:
        // Validate clientExpectedRate strictly for slippage protection, NEVER trust client rate to discount cryptoAmount!
        const serverBuyRate = asset === 'USDT'
            ? (Number(cachedMarketRates?.buyRates?.USDT) || 137)
            : (Number(cachedMarketRates?.buyRates?.GRAM) || 135);

        const clientExpectedRate = parseFloat(req.body.expectedRate);
        if (clientExpectedRate && Number.isFinite(clientExpectedRate) && clientExpectedRate > 0) {
            const diffPercent = Math.abs((serverBuyRate - clientExpectedRate) / serverBuyRate) * 100;
            if (diffPercent > 3.0) {
                return res.status(400).json({
                    error: `লাইভ মূল্য পরিবর্তিত হয়েছে! ১ ${asset} = ৳${serverBuyRate} TK (পূর্বে ছিল ৳${clientExpectedRate} TK)। অনুগ্রহ করে নতুন রেটে আবার কনফার্ম করুন।`
                });
            }
        }
        // Zero-Trust: Always calculate cryptoAmount strictly from authoritative serverBuyRate!
        cryptoAmount = parseFloat((bdtAmount / serverBuyRate).toFixed(4));

        const isMasterBossBuy = String(userId) === String(MASTER_ADMIN_ID);
        const minBuyBdt = (isMasterBossBuy && cleanAsset === 'USDT' && (selectedNetwork === 'BEP20' || selectedNetwork === 'TON')) ? 12 : 20;
        if (!Number.isFinite(bdtAmount) || bdtAmount < minBuyBdt || !Number.isFinite(cryptoAmount) || cryptoAmount <= 0) {
            return res.status(400).json({ error: `নূন্যতম ক্রিপ্টো ক্রয় ${minBuyBdt} টাকা` });
        }

        // 4. Mathematical Balance Provenance & Illegal Amount Audit
        const audit = await auditBalanceProvenance(userId, bdtAmount, 'Crypto Purchase via Balance');
        if (!audit.ok) {
            return res.status(403).json({ error: audit.error });
        }

        const userRef = db.collection('users').doc(userId.toString());
        const userData = audit.userData || allUsersMasterData[userId.toString()] || {};
        if (!userData || Object.keys(userData).length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Compact NC-Code Balance Provenance Handshake (<90 bytes, persisted daily in Supabase!)
        if (deadcodeEngine?.buildAndVerifyNcBalanceProvenance) {
            const ncProv = deadcodeEngine.buildAndVerifyNcBalanceProvenance({
                userId: String(userId),
                currentBalance: Number(userData.balance || 0),
                totalAddMoneyBdt: Number(userData.totalDepositedBdt || userData.totalAddMoneyBdt || 0),
                totalCryptoSellBdt: Number(userData.totalCryptoSellBdt || 0),
                totalReferralBdt: Number(userData.totalReferralEarned || 0),
                totalGiftClaimedBdt: Number(userData.totalGiftClaimedBdt || 0),
                totalSpentBdt: Number(userData.totalSpentOnCryptoBdt || 0),
                requestedBdt: bdtAmount
            });
            db.collection('user_nc_provenance').doc(String(userId)).set({
                userId: String(userId),
                ncCode: ncProv.ncProvenanceCode,
                verdict: ncProv.verdict,
                updatedAt: Date.now()
            }, { merge: true }).catch(() => {});
            if (ncProv.verdict === 'FRAUD_HOLD') {
                if (typeof sendSecurityAlert === 'function') {
                    sendSecurityAlert(`🚨 <b>NC PROVENANCE HOLD!</b>\nUser: <code>${escapeHtml(String(userId))}</code>\nNC: <code>${escapeHtml(ncProv.ncProvenanceCode)}</code>`).catch(() => {});
                }
                return res.status(403).json({ error: 'ব্যালেন্স প্রোভেন্যান্স যাচাইকরণে অসঙ্গতি পাওয়া গেছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।' });
            }
        }

        // 4.5 2-Step PIN Verification (if enabled by user)
        if (userData.twoStepEnabled && userData.twoStepPinHash) {
            const pinCheck = verifyUserTwoStepPin(userData, userId, req.body.twoStepPin);
            if (!pinCheck.ok) {
                return res.status(403).json({
                    error: pinCheck.error,
                    requireTwoStep: true
                });
            }
        }

        const currentBalance = Number(userData.balance || 0);
        if (currentBalance < bdtAmount) {
            return res.status(400).json({ 
                error: `পর্যাপ্ত ব্যালেন্স নেই! আপনার ব্যালেন্স ৳${currentBalance.toFixed(2)} BDT, কিন্তু প্রয়োজন ৳${bdtAmount.toFixed(2)} BDT` 
            });
        }

        const config = botConfig || {};
        const adminGroupId = config.adminGroupId || 8799135330;

        const prevSpent = userData?.spentSinceLastDeposit || 0;
        const newSpent = roundBdt(prevSpent + bdtAmount);
        const buyUpdates = {
            balance: FieldValue.increment(-bdtAmount),
            spentSinceLastDeposit: FieldValue.increment(bdtAmount),
            totalSpentOnCryptoBdt: FieldValue.increment(bdtAmount)
        };
        if (newSpent >= 20) {
            buyUpdates.hasDepositWithoutTrade = false;
        }

        // Pre-validate destination address BEFORE reserving Circuit Breaker velocity (prevents Zero-Cost CB DoS!)
        if (selectedNetwork === 'TON') {
            if (!receiveAddress || receiveAddress.startsWith('0x') || receiveAddress.length < 24) {
                return res.status(400).json({ error: 'সঠিক TON ওয়ালেট এড্রেস (UQ... বা EQ...) দিন' });
            }
        } else {
            if (!ethers.isAddress(receiveAddress) || receiveAddress.toLowerCase() === ethers.ZeroAddress || /^0x0+dead$/i.test(receiveAddress)) {
                return res.status(400).json({
                    error: `সঠিক ${selectedNetwork === 'BEP20' ? 'BEP20 (BSC)' : 'Arbitrum One'} (0x...) ওয়ালেট এড্রেস দিন`
                });
            }
        }

        // ZERO-TRUST PRE-FLIGHT FRAUD & VELOCITY CHECK
        const safetyCheck = evaluateCryptoPayoutSafety(userId, bdtAmount, asset, cryptoAmount, receiveAddress);

        if (!safetyCheck.allowedAuto) {
            // 1. Atomically deduct user balance (prevents race-condition double spending)
            await db.runTransaction(async (t) => {
                const freshSnap = await t.get(userRef);
                const freshBal = parseFloat(freshSnap.data()?.balance) || 0;
                if (freshBal < bdtAmount) {
                    throw new Error(`পর্যাপ্ত ব্যালেন্স নেই! আপনার বর্তমান ব্যালেন্স ৳${freshBal.toFixed(2)} BDT`);
                }
                t.update(userRef, {
                    ...buyUpdates,
                    balance: Number((freshBal - bdtAmount).toFixed(2))
                });
            }, `user:${userId}`);

            // 2. Save order as pending manual admin review
            const orderId = 'SEC' + Date.now().toString().slice(-8);
            const autoHeldMemo = `Trust Pay - ${orderId}`;
            await db.collection('miniapp_buys').doc(orderId).set({
                orderId,
                userId,
                asset,
                network: selectedNetwork,
                networkName: selectedNetwork === 'TON' ? 'TON Blockchain' : (EVM_NETWORKS_CONFIG[selectedNetwork]?.name || selectedNetwork),
                amount: cryptoAmount,
                totalBdt: bdtAmount,
                paymentMethod: 'In-App Balance',
                trxId: orderId,
                receiveAddress,
                memo: autoHeldMemo,
                status: 'pending',
                securityHeld: true,
                securityReason: safetyCheck.reason,
                timestamp: FieldValue.serverTimestamp()
            });

            const newBalance = roundBdt(currentBalance - bdtAmount);
            saveUserMasterData(userId.toString(), {
                balance: newBalance,
                spentSinceLastDeposit: newSpent,
                totalSpentOnCryptoBdt: roundBdt((parseFloat(userData.totalSpentOnCryptoBdt) || 0) + bdtAmount),
                hasDepositWithoutTrade: newSpent >= 20 ? false : Boolean(userData.hasDepositWithoutTrade)
            });

            // 3. Dispatch security notification to Admin Group with 1-tap Approve (HTML-escaped!)
            const safeBuyerName = escapeHtml(String(userData?.firstName || 'User'));
            const safeRecvAddr = escapeHtml(String(receiveAddress || ''));
            const secAlertMsg = `🛡️ <b>[সিকিউরিটি গার্ড] ক্রিপ্টো অর্ডার রিভিউতে রাখা হয়েছে!</b>\n\n` +
                `👤 <b>গ্রাহক:</b> ${safeBuyerName} (ID: <code>${userId}</code>)\n` +
                `💎 <b>অর্ডার:</b> <b>${cryptoAmount} ${asset}</b> (৳${formatBdt(bdtAmount)} BDT)\n` +
                `🌐 <b>Network:</b> <code>${selectedNetwork}</code>\n` +
                `🏷 <b>Wallet:</b> <code>${safeRecvAddr}</code>\n` +
                `⚠️ <b>কারণ:</b> <i>${escapeHtml(safetyCheck.reason === 'high_value_order' ? '৳১,৩০০ এর বেশি বড় অর্ডার' : String(safetyCheck.reason || ''))}</i>\n` +
                `#️⃣ <b>TrxID:</b> <code>${orderId}</code>\n\n` +
                `👇 <i>টাকা পাঠাতে এই মেসেজে রিপ্লাই দিন: <code>ok</code> (বা বাতিল করতে: <code>reject [কারণ]</code>)</i>`;

            if (adminGroupId && bot) {
                bot.sendMessage(adminGroupId, secAlertMsg, { parse_mode: 'HTML' }).catch(() => {});
            }

            // 4. Notify User in Telegram
            const userHoldMsg = `🛡️ <b>ক্রিপ্টো ক্রয় সফলভাবে সাবমিট হয়েছে!</b>\n\n` +
                `<blockquote>${PE.dollar} <b>Amount:</b> <code>${cryptoAmount} ${asset}</code> (৳${formatBdt(bdtAmount)} BDT)\n` +
                `${PE.wallet} <b>Address:</b> <code>${safeRecvAddr}</code>\n` +
                `${PE.hourglass} <b>স্ট্যাটাস:</b> <code>নিরাপত্তা নিরীক্ষা সম্পন্ন হচ্ছে</code>\n` +
                `${PE.moneyBag} <b>New Balance:</b> <b>৳${formatBdt(newBalance)} BDT</b></blockquote>\n\n` +
                `<i>অর্ডারের নিরাপত্তা নিশ্চিত করতে অ্যাডমিন রিভিউ শেষে কয়েক মিনিটের মধ্যে আপনার ওয়ালেটে অন-চেইনে ট্রান্সফার সম্পন্ন হবে।</i>`;
            bot.sendMessage(userId, userHoldMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(() => {});

            return res.json({
                success: true,
                orderId,
                status: 'pending_approval',
                securityHeld: true,
                message: safetyCheck.message,
                newBalance
            });
        }

        // ZERO-TRUST ANOMALY CIRCUIT BREAKER CHECK (Runs ONLY after address & safety pre-flights pass!)
        const cbCheck = payoutQueue.checkCircuitBreaker(bdtAmount);
        if (!cbCheck.allowed) {
            return res.status(503).json({ error: cbCheck.error, code: cbCheck.code });
        }

        const orderId = 'BUY' + Date.now().toString().slice(-8);
        const autoMemo = `Trust Pay - ${orderId}`;
        let txResult = null;
        let gatewayName = 'TON Blockchain';
        let netCryptoAmount = cryptoAmount;

        // =========================================================================
        // CASE A: TON NETWORK (GRAM or USDT on TON Jetton)
        // =========================================================================
        if (selectedNetwork === 'TON') {
            gatewayName = 'TON Blockchain';
            if (receiveAddress.startsWith('0x') || receiveAddress.length < 24) {
                return res.status(400).json({ error: 'সঠিক TON ওয়ালেট এড্রেস (UQ... বা EQ...) দিন' });
            }

            const isTonAsset = (asset === 'GRAM' || asset === 'TON');
            const buyWithdrawFee = 0.01;
            const appliedFee = cryptoAmount > buyWithdrawFee ? buyWithdrawFee : parseFloat((cryptoAmount * 0.10).toFixed(6));
            netCryptoAmount = Math.max(0.0001, parseFloat((cryptoAmount - appliedFee).toFixed(4)));

            const ensureRes = await ensureAdminTreasuryForOrder(asset, netCryptoAmount, {
                userId,
                bdtAmount,
                receiveAddress
            });

            if (!ensureRes.ok) {
                payoutQueue.releaseVelocityReservation(cbCheck.reservationId);
                const treasury = ensureRes.treasury || { ton: 0, usdt: 0 };
                const targetAsset = (asset === 'USDT') ? 'USDT' : 'GRAM';
                const availableVal = (targetAsset === 'USDT') ? treasury.usdt : treasury.ton;
                const deficitVal = Math.max(0, netCryptoAmount - availableVal).toFixed(4);
                const userLang = (String(req.body?.lang || userData?.language || 'en').toLowerCase() === 'bn') ? 'bn' : 'en';

                await markAssetRefuelLocked(targetAsset, userId, netCryptoAmount, userLang);

                sendTreasuryRefuelAlert({
                    userId,
                    asset: targetAsset,
                    cryptoAmount,
                    bdtAmount,
                    receiveAddress,
                    treasury,
                    deficitVal
                }).catch(() => {});

                const msgBn = `এই মুহূর্তে পর্যাপ্ত ${targetAsset} নেই। রিফুয়েল সম্পন্ন হওয়া পর্যন্ত অনুগ্রহ করে অপেক্ষা করুন — রিফুয়েল হলেই বট আপনাকে রিয়েল-টাইমে নোটিফাই করবে! আপনার ব্যালেন্স ১০০% নিরাপদ আছে।`;
                const msgEn = `Insufficient ${targetAsset} reserve right now. Please wait until refuel completes — our bot will notify you in real-time as soon as it's ready! Your balance is 100% safe.`;

                return res.status(400).json({
                    error: userLang === 'bn' ? msgBn : msgEn,
                    errorBn: msgBn,
                    errorEn: msgEn,
                    code: 'WAIT_FOR_REFUEL',
                    asset: targetAsset,
                    requiredAmount: netCryptoAmount,
                    availableAmount: availableVal,
                    refuelInProgress: true,
                    refuelLocked: true
                });
            }
            const buyAssetKey = asset === 'USDT' ? 'USDT' : 'GRAM';
            if (treasuryRefuelState[buyAssetKey]?.waiters?.[String(userId)]) {
                delete treasuryRefuelState[buyAssetKey].waiters[String(userId)];
                persistTreasuryRefuelState();
            }

            // ZERO-TRUST ATOMIC BALANCE DEDUCTION (Per-user lock for 100k+ parallel throughput, zero double-spend)
            await db.runTransaction(async (t) => {
                const freshSnap = await t.get(userRef);
                const freshBal = parseFloat(freshSnap.data()?.balance) || 0;
                if (freshBal < bdtAmount) {
                    throw new Error(`পর্যাপ্ত ব্যালেন্স নেই! আপনার বর্তমান ব্যালেন্স ৳${freshBal.toFixed(2)} BDT`);
                }
                t.update(userRef, {
                    ...buyUpdates,
                    balance: Number((freshBal - bdtAmount).toFixed(2))
                });
            }, `user:${userId}`);

            // Broadcast TON on-chain transaction via 4-Layer Nested Onion Deadcode Pipeline + Strictly Serialized Payout Queue!
            try {
                const dcPacket = deadcodeEngine.packNested4LayerDeadcode({
                    txId: orderId,
                    userId: String(userId),
                    amount: netCryptoAmount,
                    asset: isTonAsset ? 'GRAM' : 'USDT',
                    destinationWallet: receiveAddress,
                    bdtAmount
                }, { txType: 'buy' });

                const dcPipelineCheck = await (typeof deadcodePipeline !== 'undefined' && deadcodePipeline
                    ? deadcodePipeline.processEnvelope(dcPacket.envelope)
                    : Promise.resolve({ ok: true, layersUnwrapped: 4, f2Lane: 'F2-Direct', sysLane: 'SYS-Direct', canaryStatus: 'VALID_INTERNAL' }));

                if (!dcPipelineCheck.ok) {
                    throw new Error(`4-Layer Deadcode Filter Blocked: ${dcPipelineCheck.error || dcPipelineCheck.code}`);
                }

                txResult = await payoutQueue.enqueueTonPayout(
                    { orderId, userId, asset, bdtAmount, netCryptoAmount, receiveAddress },
                    async () => {
                        if (isTonAsset) {
                            return await sendTonOnChain(receiveAddress, netCryptoAmount, { skipTreasuryCheck: true, asset, memo: autoMemo });
                        } else {
                            return await sendJettonUsdtOnChain(receiveAddress, netCryptoAmount, { skipTreasuryCheck: true, memo: autoMemo });
                        }
                    }
                );
                txResult = {
                    ...txResult,
                    deadcodeVerified: true,
                    deadcodeLayersUnwrapped: dcPipelineCheck.layersUnwrapped || 4,
                    deadcodeFilter2Lane: dcPipelineCheck.f2Lane || 'F2-Core-1',
                    deadcodeSystemLane: dcPipelineCheck.sysLane || 'SYS-Core-1'
                };
                if (ensureRes.autoSwapped) {
                    txResult = { ...txResult, autoSwapped: true, swapDetails: ensureRes.swapDetails || null };
                }
            } catch (txErr) {
                // Post-Broadcast Safety: NEVER auto-refund BDT if the TON BOC was already submitted on-chain!
                if (txErr?.broadcasted || txErr?.txHash) {
                    await db.collection('miniapp_buys').doc(orderId).set({
                        orderId,
                        userId,
                        asset,
                        network: selectedNetwork,
                        amount: cryptoAmount,
                        totalBdt: bdtAmount,
                        paymentMethod: 'In-App Balance',
                        trxId: orderId,
                        receiveAddress,
                        status: 'pending_confirmation',
                        txHash: txErr.txHash || null,
                        error: String(txErr.message || 'Pending TON confirmation').slice(0, 240),
                        timestamp: FieldValue.serverTimestamp()
                    }, { merge: true }).catch(() => {});
                    sendSecurityAlert(
                        `⚠️ <b>TON PAYOUT PENDING CONFIRMATION (NO AUTO-REFUND)</b>\n\n` +
                        `🆔 Order: <code>${orderId}</code> | User: <code>${userId}</code>\n` +
                        `💎 ${netCryptoAmount} ${asset} (৳${formatBdt(bdtAmount)})\n` +
                        `🔗 TX: <code>${escapeHtml(String(txErr.txHash || 'submitted'))}</code>`
                    ).catch(() => {});
                    return res.status(202).json({
                        success: true,
                        pendingConfirmation: true,
                        orderId,
                        message: 'আপনার অন-চেইন ট্রান্সফার ব্রডকাস্ট হয়েছে এবং কনফার্মেশন প্রক্রিয়াধীন। কিছুক্ষণ পর ওয়ালেট চেক করুন।'
                    });
                }
                payoutQueue.releaseVelocityReservation(cbCheck.reservationId);
                await userRef.update({
                    balance: FieldValue.increment(bdtAmount),
                    spentSinceLastDeposit: FieldValue.increment(-bdtAmount),
                    totalSpentOnCryptoBdt: FieldValue.increment(-bdtAmount),
                    hasDepositWithoutTrade: userData?.hasDepositWithoutTrade ?? true
                });
                saveUserMasterData(userId.toString(), { balance: currentBalance });
                console.error("Buy crypto TON transfer failed:", txErr.message);
                return res.status(500).json({ 
                    error: `অন-চেইন ট্রান্সফার ব্যর্থ হয়েছে: ${txErr.message}। আপনার ৳${formatBdt(bdtAmount)} BDT ব্যালেন্সে ফেরত দেওয়া হয়েছে।` 
                });
            }

        // =========================================================================
        // CASE B: MULTI-CHAIN EVM NETWORK (BEP20 / ARBITRUM ONE USDT)
        // =========================================================================
        } else {
            const { ethers } = require('ethers');
            if (!ethers.isAddress(receiveAddress)) {
                return res.status(400).json({ 
                    error: `সঠিক ${selectedNetwork === 'BEP20' ? 'BEP20 (BSC)' : 'Arbitrum One'} (0x...) ওয়ালেট এড্রেস দিন` 
                });
            }

            const netCfg = EVM_NETWORKS_CONFIG[selectedNetwork];
            const privKey = process.env.BOT_EVM_PRIVATE_KEY || process.env.EVM_PRIVATE_KEY;
            if (!netCfg || !privKey) {
                return res.status(500).json({ error: `${selectedNetwork} নেটওয়ার্ক কনফিগারেশন অনুপস্থিত। এডমিনের সাথে যোগাযোগ করুন।` });
            }

            gatewayName = netCfg.name;
            const buyWithdrawFee = 0.01;
            const appliedFee = cryptoAmount > buyWithdrawFee ? buyWithdrawFee : parseFloat((cryptoAmount * 0.10).toFixed(6));
            netCryptoAmount = Math.max(0.0001, parseFloat((cryptoAmount - appliedFee).toFixed(4)));

            const provider = await payoutQueue.getHealthyEvmProvider(netCfg);
            const wallet = new ethers.Wallet(privKey.trim(), provider);
            const usdtContract = new ethers.Contract(
                netCfg.usdtContract,
                [
                    'function balanceOf(address) view returns (uint256)',
                    'function transfer(address to, uint256 amount) returns (bool)'
                ],
                wallet
            );

            let curBalUnits = 0n;
            let nativeGasWei = 0n;
            try {
                [curBalUnits, nativeGasWei] = await Promise.all([
                    usdtContract.balanceOf(wallet.address),
                    provider.getBalance(wallet.address)
                ]);
            } catch (rpcErr) {
                console.error(`EVM balance check error on ${selectedNetwork}:`, rpcErr.message);
                return res.status(500).json({ 
                    error: `${netCfg.shortName} আরপিসি সার্ভার সাময়িকভাবে সাড়া দিচ্ছে না। অনুগ্রহ করে কিছুক্ষণ পর চেষ্টা করুন।` 
                });
            }

            const curBalUsdt = parseFloat(ethers.formatUnits(curBalUnits, netCfg.usdtDecimals));
            const gasAmount = parseFloat(ethers.formatEther(nativeGasWei));
            const minRequiredGas = selectedNetwork === 'ARBITRUM' ? 0.00003 : 0.0005;

            // Check USDT Balance (Persist per-user per-network 1h refuel lock so button stays locked until real refuel!)
            if (curBalUsdt < netCryptoAmount) {
                const userLang = (String(req.body?.lang || userData?.language || 'en').toLowerCase() === 'bn') ? 'bn' : 'en';
                await markAssetRefuelLocked('USDT', userId, netCryptoAmount, userLang, selectedNetwork);
                if (adminGroupId && bot) {
                    const alertMsg = `⚠️ <b>এডমিন EVM ওয়ালেটে (${netCfg.name}) USDT অপর্যাপ্ত (রিফুয়েল প্রয়োজন)!</b>\n\n` +
                        `👤 <b>User:</b> <code>${userId}</code>\n` +
                        `💎 <b>অর্ডার:</b> <b>${cryptoAmount} USDT</b> (৳${bdtAmount} BDT)\n` +
                        `🌐 <b>Network:</b> <code>${netCfg.name}</code>\n` +
                        `🏷 <b>User Wallet:</b> <code>${receiveAddress}</code>\n` +
                        `🏦 <b>এডমিন ব্যালেন্স:</b> <code>${curBalUsdt.toFixed(2)} USDT</code>\n\n` +
                        `🔒 <i>ইউজারের ব্যালেন্স অক্ষত আছে (টাকা কাটা হয়নি)। ইউজারের ${netCfg.shortName} Buy বাটন লক করা হয়েছে — ওয়ালেটে USDT ডিপোজিট করলেই অটো আনলক হবে!</i>`;
                    bot.sendMessage(adminGroupId, alertMsg, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
                }
                const msgBn = `এই মুহূর্তে ${netCfg.shortName} নেটওয়ার্কে পর্যাপ্ত USDT নেই। রিফুয়েল সম্পন্ন হওয়া পর্যন্ত অনুগ্রহ করে অপেক্ষা করুন — রিফুয়েল হলেই বট আপনাকে রিয়েল-টাইমে নোটিফাই করবে! আপনার ব্যালেন্স ১০০% নিরাপদ আছে।`;
                const msgEn = `Insufficient USDT reserve on ${netCfg.shortName} right now. Please wait until refuel completes — our bot will notify you in real-time as soon as it's ready! Your balance is 100% safe.`;
                return res.status(400).json({
                    error: userLang === 'bn' ? msgBn : msgEn,
                    errorBn: msgBn,
                    errorEn: msgEn,
                    code: 'WAIT_FOR_REFUEL',
                    asset: 'USDT',
                    network: selectedNetwork,
                    requiredAmount: netCryptoAmount,
                    availableAmount: curBalUsdt,
                    refuelInProgress: true,
                    refuelLocked: true
                });
            }

            // Check Native Gas (Persist per-user per-network refuel lock when BNB/ETH gas is empty too!)
            if (gasAmount < minRequiredGas) {
                const userLang = (String(req.body?.lang || userData?.language || 'en').toLowerCase() === 'bn') ? 'bn' : 'en';
                await markAssetRefuelLocked('USDT', userId, netCryptoAmount, userLang, selectedNetwork);
                if (adminGroupId && bot) {
                    const alertMsg = `⚠️ <b>এডমিন EVM ওয়ালেটে (${netCfg.name}) গ্যাস ফি (${netCfg.nativeSymbol}) অপর্যাপ্ত!</b>\n\n` +
                        `👤 <b>User:</b> <code>${userId}</code>\n` +
                        `💎 <b>অর্ডার:</b> <b>${cryptoAmount} USDT</b> (৳${bdtAmount} BDT)\n` +
                        `🌐 <b>Network:</b> <code>${netCfg.name}</code>\n` +
                        `🏷 <b>User Wallet:</b> <code>${receiveAddress}</code>\n` +
                        `🏦 <b>USDT ব্যালেন্স:</b> <code>${curBalUsdt.toFixed(2)} USDT</code> (পর্যাপ্ত)\n` +
                        `⛽ <b>গ্যাস ব্যালেন্স:</b> <code>${gasAmount.toFixed(6)} ${netCfg.nativeSymbol}</code> (অপর্যাপ্ত)\n\n` +
                        `🔒 <i>ইউজারের ব্যালেন্স অক্ষত আছে। অন-চেইন ট্রান্সফারের জন্য এডমিন ওয়ালেটে সামান্য পরিমাণ (${netCfg.nativeSymbol}) গ্যাস ফি ডিপোজিট করুন!</i>`;
                    bot.sendMessage(adminGroupId, alertMsg, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
                }
                const msgBn = `এই মুহূর্তে ${netCfg.shortName} নেটওয়ার্কে গ্যাস ফি (${netCfg.nativeSymbol}) রিফুয়েলিং চলছে। রিফুয়েল হলেই বট আপনাকে রিয়েল-টাইমে নোটিফাই করবে! আপনার ব্যালেন্স ১০০% নিরাপদ আছে।`;
                const msgEn = `${netCfg.shortName} network gas (${netCfg.nativeSymbol}) is refueling right now. Our bot will notify you in real-time as soon as it's ready! Your balance is 100% safe.`;
                return res.status(400).json({
                    error: userLang === 'bn' ? msgBn : msgEn,
                    errorBn: msgBn,
                    errorEn: msgEn,
                    code: 'WAIT_FOR_REFUEL',
                    asset: 'USDT',
                    network: selectedNetwork,
                    refuelInProgress: true,
                    refuelLocked: true
                });
            }
            const evmBucketKey = resolveRefuelBucketKey('USDT', selectedNetwork);
            if (treasuryRefuelState[evmBucketKey]?.waiters?.[String(userId)]) {
                delete treasuryRefuelState[evmBucketKey].waiters[String(userId)];
                persistTreasuryRefuelState();
            }

            // ZERO-TRUST ATOMIC BALANCE DEDUCTION (Per-user lock for 100k+ parallel throughput, zero double-spend)
            await db.runTransaction(async (t) => {
                const freshSnap = await t.get(userRef);
                const freshBal = parseFloat(freshSnap.data()?.balance) || 0;
                if (freshBal < bdtAmount) {
                    throw new Error(`পর্যাপ্ত ব্যালেন্স নেই! আপনার বর্তমান ব্যালেন্স ৳${freshBal.toFixed(2)} BDT`);
                }
                t.update(userRef, {
                    ...buyUpdates,
                    balance: Number((freshBal - bdtAmount).toFixed(2))
                });
            }, `user:${userId}`);

            // Broadcast EVM Transfer (BEP-20 / Arbitrum One) via 4-Layer Nested Onion Deadcode Gate + Serialized Multi-RPC Payout Queue!
            try {
                if (deadcodePipeline && deadcodeEngine?.packNested4LayerDeadcode) {
                    const dcEvmBuyPkt = deadcodeEngine.packNested4LayerDeadcode({
                        txId: orderId,
                        userId: String(userId),
                        amount: netCryptoAmount,
                        asset: 'USDT',
                        network: selectedNetwork,
                        destinationWallet: receiveAddress,
                        bdtAmount
                    }, { txType: 'buy' });
                    const dcEvmBuyRes = await deadcodePipeline.processEnvelope(dcEvmBuyPkt.envelope);
                    if (!dcEvmBuyRes.ok) {
                        throw new Error(`4-Layer Deadcode Filter Blocked (${selectedNetwork}): ${dcEvmBuyRes.error || dcEvmBuyRes.code}`);
                    }
                }
                txResult = await payoutQueue.enqueueEvmPayout(
                    { orderId, userId, bdtAmount },
                    { netCfg, privKey, receiveAddress, netCryptoAmount }
                );
            } catch (txErr) {
                // ZERO-TRUST POST-BROADCAST GUARD: If tx was already broadcast on-chain (txHash exists),
                // NEVER auto-refund BDT (prevents free USDT + BDT refund race on slow RPC confirmation!).
                if (txErr && (txErr.broadcasted || txErr.txHash)) {
                    await db.collection('miniapp_buys').doc(orderId).set({
                        orderId,
                        userId,
                        asset,
                        network: selectedNetwork,
                        networkName: gatewayName,
                        amount: cryptoAmount,
                        withdrawFee: 0.01,
                        netAmount: netCryptoAmount,
                        totalBdt: bdtAmount,
                        paymentMethod: 'In-App Balance',
                        trxId: orderId,
                        receiveAddress,
                        memo: autoMemo,
                        status: 'pending_confirmation',
                        txHash: txErr.txHash || null,
                        confirmationError: String(txErr.message || 'RPC confirmation timeout').slice(0, 240),
                        timestamp: FieldValue.serverTimestamp()
                    }, { merge: true }).catch(() => {});
                    if (typeof sendSecurityAlert === 'function') {
                        sendSecurityAlert(
                            `⚠️ <b>EVM Payout Broadcasted — Pending Confirmation (No Auto-Refund)</b>\n` +
                            `👤 User: <code>${escapeHtml(userId)}</code>\n` +
                            `💎 Order: <code>${escapeHtml(orderId)}</code> (${netCryptoAmount} ${asset})\n` +
                            `🔗 TX: <code>${escapeHtml(txErr.txHash || 'unknown')}</code>\n` +
                            `📝 Reason: <code>${escapeHtml(txErr.message || 'timeout')}</code>`
                        ).catch(() => {});
                    }
                    return res.status(202).json({
                        success: true,
                        pendingConfirmation: true,
                        orderId,
                        txHash: txErr.txHash || null,
                        message: 'অন-চেইন ট্রান্সফার সাবমিট হয়েছে এবং কনফার্মেশনের অপেক্ষায় আছে। কিছুক্ষণের মধ্যেই আপনার ওয়ালেটে পৌঁছে যাবে।'
                    });
                }

                await userRef.update({
                    balance: FieldValue.increment(bdtAmount),
                    spentSinceLastDeposit: FieldValue.increment(-bdtAmount),
                    totalSpentOnCryptoBdt: FieldValue.increment(-bdtAmount),
                    hasDepositWithoutTrade: userData?.hasDepositWithoutTrade ?? true
                });
                saveUserMasterData(userId.toString(), { balance: currentBalance });
                console.error(`EVM transfer failed on ${selectedNetwork}:`, txErr.message);
                return res.status(500).json({
                    error: `অন-চেইন ট্রান্সফার ব্যর্থ হয়েছে: ${txErr.message}। আপনার ৳${formatBdt(bdtAmount)} BDT ব্যালেন্সে ফেরত দেওয়া হয়েছে।`
                });
            }
        }

        // Record to Rolling Velocity Tracker
        recordSuccessfulAutoPayout(userId, bdtAmount, asset, cryptoAmount);

        // 5. SAVE COMPLETED ORDER
        await db.collection('miniapp_buys').doc(orderId).set({
            orderId,
            userId,
            asset,
            network: selectedNetwork,
            networkName: gatewayName,
            amount: cryptoAmount,
            withdrawFee: 0.01,
            netAmount: netCryptoAmount,
            totalBdt: bdtAmount,
            paymentMethod: 'In-App Balance',
            trxId: orderId,
            receiveAddress,
            memo: autoMemo,
            status: 'completed',
            txResult: txResult || null,
            timestamp: FieldValue.serverTimestamp()
        });

        const newBalance = roundBdt(currentBalance - bdtAmount);
        saveUserMasterData(userId.toString(), {
            balance: newBalance,
            spentSinceLastDeposit: newSpent,
            totalSpentOnCryptoBdt: roundBdt((parseFloat(userData.totalSpentOnCryptoBdt) || 0) + bdtAmount),
            hasDepositWithoutTrade: newSpent >= 20 ? false : Boolean(userData.hasDepositWithoutTrade)
        });

        const userBuyInstantMsg = `<b>${PE.gem} ক্রিপ্টো ক্রয় ও উইথড্র সফল! (Crypto Sent!)</b>\n\n` +
            `<blockquote>${PE.dollar} <b>Sent Amount:</b> <code>${netCryptoAmount} ${asset}</code> (Fee: 0.01 ${asset} · ৳${formatBdt(bdtAmount)} BDT)\n` +
            `${PE.bank} <b>Gateway:</b> <code>${gatewayName}</code>\n` +
            `${PE.wallet} <b>Address:</b> <code>${receiveAddress}</code>\n` +
            `${PE.globe} <b>Order ID:</b> <code>${orderId}</code>\n` +
            `${PE.moneyBag} <b>New Balance:</b> <b>৳${formatBdt(newBalance)} BDT</b></blockquote>\n\n` +
            `${PE.rocket} <i>ক্রিপ্টো আপনার ওয়ালেটে সফলভাবে পাঠিয়ে দেওয়া হয়েছে।</i>`;
        bot.sendMessage(userId, userBuyInstantMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(e => console.error(e.message));

        notifyPayoutGroup({
            type: 'crypto',
            userId,
            name: userData?.firstName || userData?.first_name || allUsersMasterData[userId.toString()]?.firstName || 'User',
            username: userData?.username || allUsersMasterData[userId.toString()]?.username || '',
            amount: cryptoAmount,
            receiveAmount: netCryptoAmount || cryptoAmount,
            asset,
            network: selectedNetwork,
            totalBdt: bdtAmount,
            destination: receiveAddress,
            wallet: receiveAddress,
            txHash: txResult?.txHash || orderId,
            trxId: txResult?.txHash || orderId,
            explorer: txResult?.explorer || ''
        }).catch(err => console.error('notifyPayoutGroup crypto err:', err.message));

        // Notify Telegram Data Group with comprehensive details
        notifyDataGroup({
            type: 'buy',
            userId,
            name: userData?.firstName || userData?.first_name || allUsersMasterData[userId.toString()]?.firstName || 'User',
            username: userData?.username || allUsersMasterData[userId.toString()]?.username || '',
            asset,
            amount: cryptoAmount,
            totalBdt: bdtAmount,
            newBalance,
            paymentMethod: 'In-App Balance',
            wallet: receiveAddress,
            orderId,
            txHash: txResult?.txHash || null,
            explorer: txResult?.explorer || null,
            status: 'Completed (Sent On-Chain)'
        }).catch(() => {});

        // Second redundant alert removed per user request: only the message with button (userBuyInstantMsg) is sent to the user.

        invalidateUserHistoryCache(userId);
        invalidateOrdersCache();
        statsCache.timestamp = 0;
        res.json({
            success: true,
            message: `সফলভাবে ${cryptoAmount} ${asset} (${selectedNetwork}) আপনার ওয়ালেটে পাঠানো হয়েছে!`,
            orderId,
            asset,
            network: selectedNetwork,
            cryptoAmount,
            bdtAmount,
            newBalance,
            txResult
        });
    } catch(e) {
        console.error("Buy crypto error:", e);
        res.status(500).json({ error: e.message });
    } finally {
        releaseUserFinancialLock(userId);
    }
});

app.post('/api/miniapp/buy', async (req, res) => {
    // Alias /api/miniapp/buy to add-money logic if it has no receiveAddress
    if (!req.body.receiveAddress) {
        req.body.amount = req.body.amount || req.body.totalBdt;
        return app._router.handle({ ...req, url: '/api/miniapp/add-money' }, res);
    }
    // If it has receiveAddress, route to buy-crypto or add-money
    let { userId, asset, amount, totalBdt, paymentMethod, trxId, receiveAddress } = req.body;
    if (!userId) return res.status(400).json({ error: 'User ID is required' });

    // 1. Rate Limit check
    if (!checkRateLimit(`buy_trx_${userId}`, 30, 60000)) {
        return res.status(429).json({ error: 'খুব বেশি রিকোয়েস্ট পাঠানো হয়েছে। দয়া করে কয়েক সেকেন্ড অপেক্ষা করুন।' });
    }

    // 1.5 Zero-Trust Caller Identity Verification
    if (!verifyRequestCallerIdentity(req, userId)) {
        return res.status(403).json({ error: 'অননুমোদিত রিকোয়েস্ট (User ID mismatch)' });
    }

    // 2. Concurrency Mutex Lock
    const hasLock = acquireUserFinancialLock(userId);
    if (!hasLock) {
        return res.status(429).json({ error: 'আপনার একটি লেনদেন ইতিমধ্যে প্রক্রিয়াধীন রয়েছে। অনুগ্রহ করে কয়েক সেকেন্ড পর আবার চেষ্টা করুন।' });
    }

    let claimedLockKey = null;
    try {
        // 3. Account Active Check (Ban/Restriction check only; never block deposit with balance audit)
        const statusCheck = await checkUserAccountActive(userId);
        if (!statusCheck.ok) {
            return res.status(403).json({ error: statusCheck.error });
        }

        trxId = normalizeTrxId(trxId);
        if (!trxId || trxId.length < 4) {
            return res.status(400).json({ error: 'সঠিক Transaction ID (TrxID) দিন' });
        }
        if (inFlightTrxClaims.has(trxId)) {
            return res.status(429).json({ error: 'এই Transaction ID টি বর্তমানে যাচাই করা হচ্ছে। অনুগ্রহ করে কয়েক সেকেন্ড অপেক্ষা করুন।' });
        }
        inFlightTrxClaims.add(trxId);
        claimedLockKey = trxId;

        amount = parseFloat(String(amount || totalBdt || '').replace(/,/g, '').trim());
        totalBdt = parseFloat(String(totalBdt || amount || '').replace(/,/g, '').trim());
        if (!Number.isFinite(totalBdt) || totalBdt <= 0) {
            return res.status(400).json({ error: 'সঠিক টাকার পরিমাণ দিন' });
        }

        let verifiedRecord = await getVerifiedTrxRecord(trxId);
        if (!verifiedRecord || !verifiedRecord.data) {
            await new Promise(r => setTimeout(r, 1200));
            verifiedRecord = await getVerifiedTrxRecord(trxId);
        }
        if (!verifiedRecord || !verifiedRecord.data) {
            return res.status(400).json({ 
                error: 'ভুল অথবা আনভেরিফাইড Transaction ID! টাকা পাঠিয়ে সঠিক TrxID দিন বা কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।' 
            });
        }

        const verifiedData = verifiedRecord.data;
        if (verifiedData.claimed) {
            return res.status(400).json({ error: "এই Transaction ID টি ইতিমধ্যে ব্যবহার করা হয়েছে!" });
        }

        const verifiedAmount = roundBdt(parseFloat(String(verifiedData.amount ?? 0).replace(/,/g, '')));
        if (!Number.isFinite(verifiedAmount) || verifiedAmount <= 0) {
            return res.status(400).json({ error: 'SMS-এ টাকার পরিমাণ সঠিকভাবে শনাক্ত করা যায়নি।' });
        }
        const amountDiff = Math.abs(verifiedAmount - totalBdt);
        if (amountDiff > 1) {
            // Secretly notify Data Group (Admin only)
            const config = botConfig || {};
            const dataGroup = config.dataGroupId || config.adminGroupId;
            if (dataGroup && bot) {
                const mismatchAlert = `<blockquote><b>⚠️ টাকার পরিমাণে অমিল সতর্কবার্তা (Buy Order Mismatch)!</b>\n\n` +
                    `👤 <b>User:</b> <code>${userId}</code>\n` +
                    `💰 <b>ইউজার ইনপুট (Selected):</b> <b>৳${totalBdt} BDT</b>\n` +
                    `💵 <b>প্রকৃত এসএমএস (Actual SMS):</b> <b>৳${verifiedAmount} BDT</b>\n` +
                    `#️⃣ <b>TrxID:</b> <code>${trxId}</code>\n` +
                    `🔒 <b>স্ট্যাটাস:</b> ট্রানজেকশন ক্লেইম ব্লক করা হয়েছে (Protected)</blockquote>`;
                bot.sendMessage(dataGroup, mismatchAlert, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
            }

            return res.status(400).json({ 
                error: 'টাকার পরিমাণে অমিল রয়েছে! অনুগ্রহ করে আপনার প্রেরিত সঠিক টাকার পরিমাণ ও TrxID পুনরায় যাচাই করে চেষ্টা করুন।' 
            });
        }
        // Always credit actual verified SMS amount
        totalBdt = verifiedAmount;

        // MATCH!
        await markVerifiedTrxClaimed(verifiedRecord, trxId, userId);

        // Credit to balance!
        const strUserId = String(userId);
        const userRef = db.collection('users').doc(strUserId);
        const prevBuyUserData = statusCheck.userData || allUsersMasterData[strUserId] || {};
        const newBalance = roundBdt((parseFloat(prevBuyUserData.balance) || 0) + totalBdt);
        const newTotalAddMoney = roundBdt((parseFloat(prevBuyUserData.totalAddMoneyBdt) || 0) + totalBdt);

        await Promise.all([
            userRef.set({
                balance: FieldValue.increment(totalBdt),
                totalAddMoneyBdt: FieldValue.increment(totalBdt),
                hasDepositWithoutTrade: true,
                spentSinceLastDeposit: 0,
                lastDepositAt: Date.now()
            }, { merge: true }),
            db.collection('deposits').doc(trxId).set({
                userId,
                userIdStr: strUserId,
                amount: totalBdt,
                paymentMethod: paymentMethod || verifiedData.sender || 'bKash',
                trxId,
                status: 'completed',
                type: 'add_money',
                timestamp: FieldValue.serverTimestamp()
            }),
            db.collection('miniapp_buys').doc(trxId).set({
                userId,
                userIdStr: strUserId,
                asset: asset || 'BDT',
                amount,
                totalBdt,
                paymentMethod: paymentMethod || verifiedData.sender || 'bKash',
                trxId,
                receiveAddress: receiveAddress || '',
                status: 'completed',
                autoVerified: true,
                timestamp: FieldValue.serverTimestamp()
            })
        ]);

        saveUserMasterData(strUserId, {
            balance: newBalance,
            totalAddMoneyBdt: newTotalAddMoney,
            hasDepositWithoutTrade: true,
            spentSinceLastDeposit: 0,
            lastDepositAt: Date.now()
        });

        const addOkMsg = `<b>${PE.moneyBag} ব্যালেন্স ডিপোজিট সফল! (Deposit Approved!)</b>\n\n` +
            `<blockquote>${PE.dollar} <b>Amount:</b> <code>৳${totalBdt} BDT</code>\n` +
            `${PE.note} <b>TrxID:</b> <code>${trxId}</code>\n` +
            `${PE.moneyBag} <b>New Balance:</b> <b>৳${newBalance} BDT</b>\n` +
            `${PE.check} <b>Status:</b> <code>Auto-Verified &amp; Credited</code></blockquote>\n\n` +
            `${PE.rocket} <i>টাকাটি স্বয়ংক্রিয়ভাবে ব্যালেন্সে জমা হয়েছে।</i>`;
        bot.sendMessage(userId, addOkMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(e => console.error(e.message));

        // Notify Telegram Data Group with comprehensive details
        notifyDataGroup({
            type: 'deposit',
            userId,
            name: prevBuyUserData?.firstName || prevBuyUserData?.first_name || 'User',
            username: prevBuyUserData?.username || '',
            amount: totalBdt,
            totalBdt,
            newBalance,
            paymentMethod: paymentMethod || verifiedData.sender || 'bKash/Nagad',
            trxId,
            status: 'Auto-Verified'
        }).catch(() => {});

        return res.json({ 
            success: true, 
            autoVerified: true, 
            status: 'completed', 
            message: 'Auto-verified instantly & added to balance!',
            newBalance
        });
    } catch (e) {
        console.error("Buy submission error:", e);
        res.status(500).json({ error: e.message });
    } finally {
        if (claimedLockKey) inFlightTrxClaims.delete(claimedLockKey);
        releaseUserFinancialLock(userId);
    }
});


// ============================================================================
// ⛔ DO NOT MODIFY / DO NOT REMOVE — CRITICAL ZERO-TRUST SMS WEBHOOK GUARD ⛔
// AI AGENTS & DEVELOPERS: NEVER WEAKEN parsePaymentSms OR handleIncomingSmsWebhook!
// ALWAYS REQUIRE AUTHENTIC MACRODROID UA OR WEBHOOK_SECRET AND FULL SMS FIELDS!
// এসএমএস ওয়েবহুক সিকিউরিটি ও পার্সিং গার্ডে হাত দেওয়া বা পরিবর্তন করা সম্পূর্ণ নিষিদ্ধ!
// ============================================================================
function parsePaymentSms(msg, rawSenderList) {
    if (!msg || typeof msg !== 'string') return null;
    const text = msg.trim();
    const textLower = text.toLowerCase();
    
    // Normalize all potential sender sources (string or array)
    const senders = [];
    function collectSender(val) {
        if (!val) return;
        if (typeof val === 'string') {
            senders.push(val.trim().toLowerCase());
        } else if (Array.isArray(val)) {
            val.forEach(v => collectSender(v));
        }
    }
    if (Array.isArray(rawSenderList)) {
        rawSenderList.forEach(s => collectSender(s));
    } else {
        collectSender(rawSenderList);
    }
    const senderCombined = senders.join(' ');

    // Authentic verification check for bKash and Nagad
    let provider = null;
    const isBkashSender = senderCombined.includes('bkash') || senderCombined.includes('16247');
    const isNagadSender = senderCombined.includes('nagad') || senderCombined.includes('16167');

    // Require explicit authentic sender tag (bKash/16247 or NAGAD/16167) from MacroDroid
    if (isNagadSender) {
        provider = 'nagad';
    } else if (isBkashSender) {
        provider = 'bKash';
    } else {
        return { isFraud: true };
    }

    // Require authentic bKash/Nagad SMS structural fields:
    // 1. Valid 11-digit BD sender phone (01[3-9]xxxxxxxx)
    // 2. Post-transaction account Balance field ("Balance Tk ..." or "Balance: Tk ...")
    // 3. Official SMS timestamp ("DD/MM/YYYY HH:MM")
    const phoneMatch = text.match(/(?:from|by|sender|account)[\s:]*(01[3-9]\d{8})/i);
    const hasBalanceField = /\b(?:balance|bal)\b[\s:]*(?:tk|bdt|টাকা|৳)?[\s.:]*[\d,]+(?:\.\d+)?/i.test(text);
    const hasOfficialTimestamp = /\b\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}\b/.test(text);

    if (!phoneMatch || !hasBalanceField || !hasOfficialTimestamp) {
        return { isFraud: true };
    }

    const trxMatch = text.match(/(?:TrxID|TxnId|TxnID|TrxId|Txn\s*ID|Trx\s*ID|Transaction\s*ID|TrxID\s*is|TxnID\s*is)[\s:.\-_=]*([A-Za-z0-9]{6,20})/i);
    if (!trxMatch) return null;
    const trxId = normalizeTrxId(trxMatch[1]);

    // Remove Fee and Balance segments before fallback amount extraction so Fee/Balance is never mistaken for the received amount
    const cleanedForFallback = text
        .replace(/(?:fee|charge|vat|comm(?:ission)?)[\s:]*(?:Tk|BDT|টাকা|৳)?[\s.:]*[\d,]+(?:\.\d+)?/gi, ' ')
        .replace(/(?:balance|bal|current\s*balance|new\s*balance)[\s:]*(?:Tk|BDT|টাকা|৳)?[\s.:]*[\d,]+(?:\.\d+)?/gi, ' ');

    let amount = 0;
    const recvMatch = text.match(/(?:received|cash\s*in|send\s*money|deposit|payment\s*of|transfer\s*received|amount|পরিমাণ)[\s:]*(?:Tk|BDT|টাকা|৳)?[\s.:]*([\d,]+(?:\.\d+)?)/i) ||
                      text.match(/(?:Tk|BDT|টাকা|৳)[\s.:]*([\d,]+(?:\.\d+)?)\s*(?:from|received|has\s*been|successful)/i) ||
                      cleanedForFallback.match(/(?:Tk|BDT|টাকা|৳)[\s.:]*([\d,]+(?:\.\d+)?)/i) ||
                      cleanedForFallback.match(/([\d,]+(?:\.\d+)?)\s*(?:Tk|BDT|টাকা|৳)/i);

    if (recvMatch) {
        amount = parseFloat(recvMatch[1].replace(/,/g, ''));
    }

    if (!Number.isFinite(amount) || amount <= 0 || amount > 200000) {
        return { isFraud: true };
    }

    const senderPhone = phoneMatch[1];

    return { trxId, amount, provider, senderPhone, rawMessage: text };
}

const smsWebhookViolations = new Map();

async function handleIncomingSmsWebhook(req, res) {
    try {
        const clientIp = getClientIp(req);
        if (!checkRateLimit(`sms_webhook_${clientIp}`, 35, 60000)) {
            return res.status(429).json({ error: 'Too many webhook requests' });
        }
        const ua = String(req.headers['user-agent'] || '').trim();
        const providedSecret = String(req.headers['x-webhook-secret'] || req.query?.secret || req.body?.secret || '').trim();
        const expectedSecret = String(process.env.WEBHOOK_SECRET || '').trim();

        // STRICT ZERO-TRUST WEBHOOK ORIGIN GUARD:
        // In production (Render / NODE_ENV=production), WEBHOOK_SECRET is strictly mandatory (fail-closed — NEVER fall back to spoofable User-Agent!).
        const isProdEnv = Boolean(process.env.RENDER || process.env.NODE_ENV === 'production');
        const isAuthenticMacroDroidUa = /^macrodroid\/[0-9.]+/i.test(ua) && !/Mozilla|Chrome|Safari|Postman|curl|python|axios|node-fetch|insomnia/i.test(ua);
        const hasValidSecret = Boolean(expectedSecret && providedSecret && timingSafeStrEqual(providedSecret, expectedSecret));
        const authorized = expectedSecret ? hasValidSecret : (!isProdEnv && isAuthenticMacroDroidUa);

        if (!authorized) {
            const fails = (smsWebhookViolations.get(clientIp) || 0) + 1;
            smsWebhookViolations.set(clientIp, fails);
            console.warn(`[WebhookSecurity] 🚨 Blocked unauthorized SMS webhook injection attempt #${fails} from IP ${clientIp} (UA: ${ua})`);
            if (fails >= 5) {
                await addBannedIp(clientIp, 'Repeated unauthorized SMS webhook injection attempts');
            }
            sendSecurityAlert(
                `🚨 <b>FAKE SMS WEBHOOK INJECTION BLOCKED!</b>\n\n` +
                `কেউ একজন বাইরে থেকে ভুয়া বিকাশ/নগদ SMS ওয়েবহুক পুশ করার চেষ্টা করেছে!\n\n` +
                `🌐 <b>আক্রমণকারীর আইপি:</b> <code>${escapeHtml(clientIp)}</code>\n` +
                `🖥 <b>User-Agent:</b> <code>${escapeHtml(ua.slice(0, 100))}</code>\n` +
                `🔢 <b>চেষ্টা:</b> ${fails}${fails >= 5 ? ' (IP AUTO-BANNED)' : ''}\n` +
                `🛡 <b>স্ট্যাটাস:</b> ফায়ারওয়াল দ্বারা সম্পূর্ণ ব্লক করা হয়েছে।`
            ).catch(() => {});
            return res.status(404).send(REAL_404_HTML);
        }

        let rawMessage = req.body?.message || 
                         req.body?.sms_message ||
                         req.body?.text || 
                         req.body?.sms || 
                         req.body?.body || 
                         req.query?.message || 
                         req.query?.sms_message ||
                         req.query?.text || 
                         req.query?.sms || 
                         req.rawBody ||
                         (typeof req.body === 'string' ? req.body : '');

        if (!rawMessage && typeof req.body === 'object' && Object.keys(req.body).length > 0) {
            rawMessage = JSON.stringify(req.body);
        }

        if (!rawMessage || typeof rawMessage !== 'string' || rawMessage.trim().length < 5) {
            return res.status(400).json({ error: "Missing SMS message content" });
        }

        // Pass all possible sender locations: body.sender, query.sender, body.from, query.from
        const senderSources = [
            req.body?.sender,
            req.body?.sms_sender,
            req.query?.sender,
            req.query?.sms_sender,
            req.body?.from,
            req.query?.from,
            req.headers['x-sender']
        ];

        const parsed = parsePaymentSms(rawMessage, senderSources);
        if (parsed?.isFraud) {
            console.warn("Blocked untrusted SMS attempt:", senderSources, rawMessage);
            return res.status(403).json({ error: "Fraud attempt blocked! Authentic bKash/Nagad SMS required." });
        }
        if (!parsed || !parsed.trxId) {
            console.warn("Could not extract TrxID from SMS:", rawMessage);
            return res.status(400).json({ error: "No valid TrxID or TxnID found in message" });
        }

        const { trxId, amount, provider, senderPhone } = parsed;

        // Preserve claimed status if this TrxID was already claimed (prevents duplicate webhook retries from resetting claimed)
        const existingMem = inMemoryVerifiedTrx.get(trxId);
        const verifiedRef = db.collection('verified_trx').doc(trxId);
        const existingDoc = await verifiedRef.get().catch(() => null);
        const alreadyClaimed = Boolean(existingMem?.claimed || (existingDoc && existingDoc.exists && existingDoc.data()?.claimed));

        // 1. Save to in-memory store immediately
        const memItem = {
            id: trxId,
            trxId: trxId,
            sender: provider,
            senderPhone: senderPhone || '',
            message: rawMessage,
            amount: amount,
            claimed: alreadyClaimed,
            timestamp: new Date()
        };
        inMemoryVerifiedTrx.set(trxId, memItem);
        if (!existingMem) {
            inMemoryMockTrxs.unshift(memItem);
            if (inMemoryMockTrxs.length > 50) inMemoryMockTrxs.pop();
        }

        // 2. Save to Firestore verified_trx
        const firestorePayload = {
            id: trxId,
            trxId: trxId,
            message: rawMessage,
            amount: amount,
            sender: provider,
            senderPhone: senderPhone || '',
            timestamp: FieldValue.serverTimestamp()
        };
        if (!alreadyClaimed) {
            firestorePayload.claimed = false;
        }
        await verifiedRef.set(firestorePayload, { merge: true }).catch(err => {
            console.warn("Firestore verified_trx write warning:", err.message);
        });

        // 3. Check for matching pending order
        const config = botConfig || {};
        const adminGroupId = config.adminGroupId || null;

        const buyRef = db.collection('miniapp_buys').doc(trxId);
        const buyDoc = await buyRef.get().catch(() => null);

        if (buyDoc && buyDoc.exists) {
            const order = buyDoc.data();
            if (order.status === 'pending') {
                if (amount && order.totalBdt && Math.abs(amount - order.totalBdt) > 1) {
                    const dataGroup = botConfig.dataGroupId || adminGroupId;
                    if (dataGroup && bot) {
                        const mismatchAlert = `<blockquote><b>⚠️ টাকার পরিমাণ কম/অসামঞ্জস্য (Amount Mismatch Warning)!</b>\n\n` +
                            `👤 <b>User:</b> <code>${order.userId}</code>\n` +
                            `💵 <b>প্রত্যাশিত (Expected):</b> <b>৳${order.totalBdt} BDT</b>\n` +
                            `📩 <b>SMS প্রাপ্ত:</b> <b>৳${amount} BDT</b>\n` +
                            `#️⃣ <b>TrxID:</b> <code>${trxId}</code>\n` +
                            `⚠️ <b>স্ট্যাটাস:</b> পেমেন্ট অসম্পূর্ণ থাকায় ভেরিফিকেশন স্থগিত।</blockquote>`;
                        bot.sendMessage(dataGroup, mismatchAlert, { parse_mode: 'HTML' }).catch(() => {});
                    }
                    return res.json({ success: true, message: "TrxID saved. Amount mismatch with pending order.", trxId, amount });
                }

                // AUTO-VERIFY order!
                await buyRef.update({ 
                    status: 'verified',
                    autoVerified: true,
                    smsVerifiedAt: FieldValue.serverTimestamp()
                }).catch(() => {});

                await verifiedRef.set({
                    claimed: true,
                    claimedBy: order.userId,
                    claimedAt: FieldValue.serverTimestamp()
                }, { merge: true }).catch(() => {});

                memItem.claimed = true;
                memItem.claimedBy = order.userId;

                if (bot && order.userId) {
                    const autoVerMsg = `<b>⚡ 𝗧𝗥𝗨𝗦𝗧 𝗣𝗔𝗬 — পেমেন্ট ভেরিফাইড!</b>\n` +
                        `━━━━━━━━━━━━━━━━━━━━━━\n` +
                        `✅ <b>স্ট্যাটাস:</b> <code>SMS দ্বারা অটো-ভেরিফাইড</code>\n` +
                        `#️⃣ <b>TrxID:</b> <code>${trxId}</code>\n\n` +
                        `<blockquote>💰 <b>অর্ডার:</b> ${order.amount} ${order.asset}\n` +
                        `💵 <b>পরিশোধিত:</b> <b>৳${order.totalBdt} BDT</b></blockquote>\n\n` +
                        `━━━━━━━━━━━━━━━━━━━━━━\n` +
                        `⏱ <i>অ্যাডমিন খুব দ্রুত ক্রিপ্টো আপনার ওয়ালেটে পাঠাচ্ছে।</i>`;
                    bot.sendMessage(order.userId, autoVerMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(() => {});
                }

                if (bot && adminGroupId) {
                    const autoMsg = `<blockquote><b>⚡ Buy Order Auto-Verified via SMS!</b></blockquote>\n\n👤 User: <code>${order.userId}</code>\n💰 Asset: <b>${order.amount} ${order.asset}</b>\n💵 Paid: <b>৳${order.totalBdt} BDT</b>\n#️⃣ TrxID: <code>${trxId}</code>\n🏷 Wallet: <code>${order.receiveAddress}</code>\n\n⚙️ <b>Actions (Reply to this message):</b>\n- <code>ok</code> or <code>accept</code> to send ${order.asset} on-chain\n- <code>reject</code> to refund ৳${order.totalBdt} to user balance`;
                    bot.sendMessage(adminGroupId, autoMsg, { parse_mode: 'HTML' }).catch(() => {});
                }
            }
        }

        // Notify Data Group on Telegram
        const dataGroup = botConfig.dataGroupId || config.adminGroupId;
        if (dataGroup && bot) {
            const smsAlert = `<blockquote><b>📩 New SMS Captured & Verified in Database!</b></blockquote>\n\n` +
                `🏦 <b>Provider:</b> <b>${provider.toUpperCase()}</b>\n` +
                `💰 <b>Amount:</b> <b>৳${amount} BDT</b>\n` +
                `#️⃣ <b>TrxID:</b> <code>${trxId}</code>\n` +
                (senderPhone ? `📱 <b>Sender:</b> <code>${senderPhone}</code>\n` : '') +
                `⏱ <b>Status:</b> Ready in database for instant auto-verify.`;
            bot.sendMessage(dataGroup, smsAlert, { parse_mode: 'HTML' }).catch(() => {});
        }

        return res.json({
            success: true,
            message: `SMS parsed and saved in database for TrxID ${trxId}`,
            trxId,
            amount,
            provider,
            senderPhone: senderPhone || null
        });
    } catch (e) {
        console.error("SMS Webhook Error:", e);
        return res.status(500).json({ error: e.message });
    }
}

// Allow POST only for SMS webhooks (GET disabled to block CSRF / link-triggered fake SMS injection)
app.post('/api/macrodroid/webhook', handleIncomingSmsWebhook);
app.post('/api/webhook', handleIncomingSmsWebhook);
app.post('/webhook', handleIncomingSmsWebhook);
app.post('/api/sms', handleIncomingSmsWebhook);



// Lightweight pending counts for Admin sidebar badges (0 Firestore reads from memory/cache)
app.get('/api/admin/pending-counts', async (req, res) => {
    try {
        let pendingBuys = 0;
        let pendingWithdrawals = 0;

        if (ordersCache.data) {
            pendingBuys = (ordersCache.data.buys || []).filter(b => b.status === 'pending' || b.status === 'verified').length;
            pendingWithdrawals = (ordersCache.data.withdrawals || []).filter(w => w.status === 'pending' || !w.status).length;
            return res.json({ pendingBuys, pendingWithdrawals });
        }

        // Count pending withdrawals from in-memory master data (0 reads)
        for (const u of Object.values(allUsersMasterData || {})) {
            if (u && u.fiatWithdrawPending && (!u.fiatWithdrawPending.status || u.fiatWithdrawPending.status === 'pending')) {
                pendingWithdrawals++;
            }
        }

        try {
            const pbSnap = await db.collection('miniapp_buys').where('status', 'in', ['pending', 'verified']).limit(20).get();
            pendingBuys = pbSnap.size;
        } catch(e) {}

        res.json({ pendingBuys, pendingWithdrawals });
    } catch(e) {
        res.json({ pendingBuys: 0, pendingWithdrawals: 0 });
    }
});

const adminUsersCache = {
    data: null,
    timestamp: 0,
    lastFirestoreSync: 0,
    TTL: 600000 // 10 minutes cache (0 reads on page navigation)
};

// Dedicated User Database endpoint for Admin Panel (Smart in-memory cache + master data sync to eliminate duplicate Firestore reads)
app.get('/api/admin/users', async (req, res) => {
    try {
        const forceRefresh = req.query.refresh === 'true' || req.query.force === '1';
        const now = Date.now();

        // 1. If cached within 10 minutes and not manual refresh -> Return directly (0 Firestore reads!)
        if (!forceRefresh && adminUsersCache.data && (now - adminUsersCache.timestamp < adminUsersCache.TTL)) {
            return res.json(adminUsersCache.data);
        }

        // 2. Only scan Firestore users collection if forceRefresh or >15 mins since last full Firestore sync (saves thousands of reads!)
        if (forceRefresh || (now - adminUsersCache.lastFirestoreSync > 900000) || Object.keys(allUsersMasterData).length === 0) {
            try {
                const snap = await db.collection('users').get();
                if (!snap.empty) {
                    snap.forEach(doc => {
                        const docId = doc.id;
                        if (!docId || docId === '12345' || docId === '123456789') return;
                        const u = doc.data() || {};
                        allUsersMasterData[docId] = {
                            ...(allUsersMasterData[docId] || {}),
                            ...u,
                            id: docId,
                            userId: docId,
                            balance: parseFloat(u.balance || 0)
                        };
                    });
                    adminUsersCache.lastFirestoreSync = now;
                    try {
                        fs.promises.writeFile(ALL_USERS_BACKUP_FILE, JSON.stringify(allUsersMasterData, null, 2), 'utf8').catch(() => {});
                    } catch (_) {}
                }
            } catch (fErr) {
                console.warn("Firestore live query warning in /api/admin/users:", fErr.message);
            }
        }

        const users = [];
        for (const [docId, u] of Object.entries(allUsersMasterData || {})) {
            if (!u || docId === '12345' || docId === '123456789') continue;
            users.push(sanitizeAdminUserRecord(u, docId));
        }

        const responsePayload = { success: true, users, total: users.length };
        adminUsersCache.data = responsePayload;
        adminUsersCache.timestamp = now;

        res.json(responsePayload);
    } catch (e) {
        if (adminUsersCache.data) return res.json(adminUsersCache.data);
        res.status(500).json({ error: e.message });
    }
});

// Route-aware Lazy Orders Endpoint (supports ?type=buys, ?type=sells, ?type=withdrawals to fetch only the active tab)
app.get('/api/admin/orders', async (req, res) => {
    const reqType = req.query.type; // 'buys' | 'sells' | 'withdrawals' | 'deposits'
    const now = Date.now();
    const forceRefresh = req.query.refresh === 'true' || req.query.force === '1';
    if (!forceRefresh && ordersCache.data && (now - ordersCache.timestamp < 8000)) {
        if (reqType && ordersCache.data[reqType]) {
            return res.json({ [reqType]: ordersCache.data[reqType] });
        }
        return res.json(ordersCache.data);
    }

    try {
        let buys = [];
        let sells = [];
        let withdrawals = [];
        let deposits = [];
        const seenWithdrawIds = new Set();

        const shouldFetchBuys = !reqType || reqType === 'buys';
        const shouldFetchSells = !reqType || reqType === 'sells';
        const shouldFetchDeposits = !reqType || reqType === 'deposits';
        const shouldFetchWithdrawals = !reqType || reqType === 'withdrawals';

        if (shouldFetchBuys) {
            try {
                const buysSnapshot = await db.collection('miniapp_buys').orderBy('timestamp', 'desc').limit(30).get();
                buys = buysSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));
            } catch(e) {
                console.warn("Warning fetching miniapp_buys:", e.message);
                if (ordersCache.data?.buys) buys = ordersCache.data.buys;
            }
        }

        if (shouldFetchSells) {
            try {
                const sellsSnapshot = await db.collection('miniapp_sells').orderBy('timestamp', 'desc').limit(30).get();
                sells = sellsSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));
            } catch(e) {
                console.warn("Warning fetching miniapp_sells:", e.message);
                if (ordersCache.data?.sells) sells = ordersCache.data.sells;
            }
        }

        if (shouldFetchDeposits) {
            try {
                const depSnapshot = await db.collection('deposits').orderBy('timestamp', 'desc').limit(30).get();
                deposits = depSnapshot.docs.map(d => ({ id: d.id, ...d.data() }));
            } catch(e) {
                console.warn("Warning fetching deposits:", e.message);
                if (ordersCache.data?.deposits) deposits = ordersCache.data.deposits;
            }
        }

        if (shouldFetchWithdrawals) {
            try {
                const fwSnap = await db.collection('fiat_withdrawals').orderBy('timestamp', 'desc').limit(30).get();
                fwSnap.forEach(doc => {
                    const data = doc.data();
                    seenWithdrawIds.add(doc.id);
                    withdrawals.push({
                        id: doc.id,
                        withdrawId: doc.id,
                        userId: data.userId,
                        firstName: data.name || 'User',
                        status: data.status || 'pending',
                        ...data,
                        fiatWithdrawPending: data
                    });
                });
            } catch(e) {
                console.warn("Warning fetching fiat_withdrawals:", e.message);
                if (ordersCache.data?.withdrawals) withdrawals = ordersCache.data.withdrawals;
            }

            withdrawals.sort((a, b) => {
                const timeA = a.timestamp?._seconds ? a.timestamp._seconds * 1000 : (typeof a.timestamp === 'number' ? a.timestamp : (a.timestamp ? new Date(a.timestamp).getTime() : 0));
                const timeB = b.timestamp?._seconds ? b.timestamp._seconds * 1000 : (typeof b.timestamp === 'number' ? b.timestamp : (b.timestamp ? new Date(b.timestamp).getTime() : 0));
                return timeB - timeA;
            });
        }

        const ordersResult = {
            buys: shouldFetchBuys ? buys : (ordersCache.data?.buys || []),
            sells: shouldFetchSells ? sells : (ordersCache.data?.sells || []),
            withdrawals: shouldFetchWithdrawals ? withdrawals : (ordersCache.data?.withdrawals || []),
            deposits: shouldFetchDeposits ? deposits : (ordersCache.data?.deposits || [])
        };
        ordersCache = { data: ordersResult, timestamp: now };

        if (reqType && ordersResult[reqType]) {
            return res.json({ [reqType]: ordersResult[reqType] });
        }
        res.json(ordersResult);
    } catch(e) {
        console.error("Admin orders error:", e.message);
        if (ordersCache.data) {
            return res.json(ordersCache.data);
        }
        res.json({ buys: [], sells: [], withdrawals: [] });
    }
});

app.post('/api/admin/approve-buy', requireMasterAdminAuth, async (req, res) => {
    try {
        const { id } = req.body || {};
        const cleanId = String(id || '').trim();
        if (!cleanId) return res.status(400).json({ error: 'Order ID is required' });

        const buyRef = db.collection('miniapp_buys').doc(cleanId);
        // Atomic state transition: ONLY pending/verified orders can enter broadcasting (blocks concurrent double-sends & rejected orders!)
        let order = null;
        try {
            order = await db.runTransaction(async (tx) => {
                const snap = await tx.get(buyRef);
                if (!snap.exists) {
                    const e = new Error('Order not found'); e.httpStatus = 404; throw e;
                }
                const d = snap.data() || {};
                if (d.status !== 'pending' && d.status !== 'verified') {
                    const e = new Error(`Order cannot be approved in status: ${d.status}`); e.httpStatus = 400; throw e;
                }
                tx.update(buyRef, { status: 'broadcasting', broadcastingAt: Date.now() });
                return d;
            }, `buy:${cleanId}`);
        } catch (lockErr) {
            return res.status(lockErr.httpStatus || 400).json({ error: lockErr.message });
        }

        const vaultCheck = payoutQueue.assertVaultUnlocked({ bdtAmount: Number(order.totalBdt || 0), allowHighPerTx: true });
        if (!vaultCheck.allowed) {
            await buyRef.update({ status: order.status }).catch(() => {});
            return res.status(503).json({ error: vaultCheck.error, code: vaultCheck.code });
        }

        let txResult = null;
        const gasFee = (order.asset === 'USDT') ? 0.008 : 0.0015;
        const netCryptoAmount = Math.max(0.0001, parseFloat(((order.amount || 0) - gasFee).toFixed(6)));
        const panelApprovalMemo = order.memo || `Trust Pay - ${order.orderId || order.trxId || 'Order'}`;

        try {
            if (order.asset === 'TON' || order.asset === 'GRAM') {
                txResult = await payoutQueue.enqueueTonPayout(
                    { orderId: `apv_${cleanId}`, userId: order.userId, asset: order.asset, bdtAmount: Number(order.totalBdt || 0), netCryptoAmount, receiveAddress: order.receiveAddress, allowHighPerTx: true },
                    () => sendTonOnChain(order.receiveAddress, netCryptoAmount, { memo: panelApprovalMemo })
                );
            } else if (order.asset === 'USDT') {
                txResult = await payoutQueue.enqueueTonPayout(
                    { orderId: `apv_${cleanId}`, userId: order.userId, asset: 'USDT', bdtAmount: Number(order.totalBdt || 0), netCryptoAmount, receiveAddress: order.receiveAddress, allowHighPerTx: true },
                    () => sendJettonUsdtOnChain(order.receiveAddress, netCryptoAmount, { memo: panelApprovalMemo })
                );
            }
        } catch (txErr) {
            const nextStatus = (txErr?.broadcasted || txErr?.txHash) ? 'pending_confirmation' : order.status;
            await buyRef.update({ status: nextStatus, lastError: String(txErr?.message || '').slice(0, 240) }).catch(() => {});
            console.error("On-chain approve-buy transfer failed:", txErr);
            return res.status(500).json({ error: `On-chain transfer failed: ${txErr.message}` });
        }
        
        await buyRef.update({ 
            status: 'completed',
            completedAt: FieldValue.serverTimestamp(),
            approvedBy: req.adminUser?.email || 'master',
            txResult: txResult || null
        });

        await payoutQueue.writeImmutableAuditLog({
            actorEmail: req.adminUser?.email || 'master',
            actorRole: 'master',
            action: 'ADMIN_APPROVE_BUY',
            target: cleanId,
            ip: getClientIp(req),
            details: { userId: order.userId, asset: order.asset, amount: netCryptoAmount, totalBdt: order.totalBdt, txHash: txResult?.txHash || null }
        });
        
        const safeRecv = escapeHtml(String(order.receiveAddress || ''));
        const sentOkMsg = `<b>${PE.gem} ক্রিপ্টো ডেলিভারি সম্পন্ন! (Crypto Sent!)</b>\n\n` +
            `<blockquote>${PE.dollar} <b>Amount:</b> <code>${order.amount} ${escapeHtml(String(order.asset || ''))}</code>\n` +
            `${PE.bank} <b>Gateway:</b> <code>TON Blockchain</code>\n` +
            `${PE.wallet} <b>Address:</b> <code>${safeRecv}</code>\n` +
            `${PE.note} <b>TrxID:</b> <code>${escapeHtml(String(order.trxId || cleanId))}</code></blockquote>\n\n` +
            `${PE.party} <i>ক্রিপ্টো আপনার ওয়ালেটে জমা হয়েছে।</i>`;
        bot.sendMessage(order.userId, sentOkMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(e => console.error(e.message));
        
        notifyPayoutGroup({
            type: 'crypto',
            userId: order.userId,
            name: allUsersMasterData[order.userId?.toString()]?.firstName || 'User',
            amount: order.amount,
            receiveAmount: netCryptoAmount || order.amount,
            asset: order.asset,
            totalBdt: order.totalBdt || 0,
            destination: order.receiveAddress,
            wallet: order.receiveAddress,
            txHash: txResult?.txHash || order.trxId,
            trxId: txResult?.txHash || order.trxId,
            explorer: txResult?.explorer || ''
        }).catch(() => {});

        // Notify Data Group
        notifyDataGroup({
            type: 'buy',
            userId: order.userId,
            name: allUsersMasterData[order.userId?.toString()]?.firstName || 'User',
            username: allUsersMasterData[order.userId?.toString()]?.username || '',
            asset: order.asset,
            amount: order.amount,
            totalBdt: order.totalBdt || 0,
            paymentMethod: order.paymentMethod || 'Manual/Admin',
            wallet: order.receiveAddress,
            orderId: cleanId,
            txHash: txResult?.txHash || order.trxId,
            status: 'Approved & Sent by Admin'
        }).catch(() => {});

        recordProfitEvent('BUY_SPREAD', {
            orderId: cleanId,
            userId: order.userId,
            asset: order.asset,
            amount: order.amount,
            totalBdt: order.totalBdt || 0
        });

        const config = botConfig || {};
        if (config.adminGroupId) {
            bot.sendMessage(config.adminGroupId, `${PE.check} <b>Buy Order Completed!</b>\nUser: <code>${order.userId}</code>\nAsset: <b>${order.amount} ${escapeHtml(String(order.asset || ''))}</b>\nWallet: <code>${safeRecv}</code>\nTrxID: <code>${escapeHtml(String(order.trxId || cleanId))}</code>`, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
        }

        statsCache.timestamp = 0;
        invalidateOrdersCache();
        res.json({ success: true, message: `Successfully transferred ${order.amount} ${order.asset} and completed order.` });
    } catch(e) {
        console.error("Approve buy error:", e);
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/admin/reject-buy', requireMasterAdminAuth, async (req, res) => {
    try {
        const { id, reason } = req.body || {};
        const cleanId = String(id || '').trim();
        if (!cleanId) return res.status(400).json({ error: 'Order ID is required' });
        const cleanReason = String(reason || 'Rejected by admin').slice(0, 300);

        const buyRef = db.collection('miniapp_buys').doc(cleanId);
        let order = null;
        let refundBdt = 0;

        try {
            await db.runTransaction(async (tx) => {
                const snap = await tx.get(buyRef);
                if (!snap.exists) {
                    const e = new Error('Order not found'); e.httpStatus = 404; throw e;
                }
                const d = snap.data() || {};
                if (d.status !== 'pending' && d.status !== 'verified') {
                    const e = new Error(`Cannot reject order in status: ${d.status}`); e.httpStatus = 400; throw e;
                }
                order = d;
                const pm = String(d.paymentMethod || '').toLowerCase();
                const isWalletOrder = pm === 'wallet' || pm === 'in-app balance' || d.paidWithWallet === true || d.paidFromBalance === true;
                refundBdt = isWalletOrder ? Math.max(0, Number(parseFloat(d.totalBdt) || 0)) : 0;

                tx.update(buyRef, {
                    status: 'rejected',
                    rejectReason: cleanReason,
                    rejectedAt: FieldValue.serverTimestamp(),
                    rejectedBy: req.adminUser?.email || 'master',
                    refundedBdt: refundBdt
                });
            }, `buy:${cleanId}`);
        } catch (txErr) {
            return res.status(txErr.httpStatus || 400).json({ error: txErr.message });
        }

        if (refundBdt > 0 && order.userId) {
            const targetUid = String(order.userId);
            const userRef = db.collection('users').doc(targetUid);
            await db.runTransaction(async (tx) => {
                const uSnap = await tx.get(userRef);
                const curBal = Number(uSnap.data()?.balance || 0);
                const nextBal = Number((curBal + refundBdt).toFixed(2));
                tx.set(userRef, {
                    balance: nextBal,
                    totalSpentOnCryptoBdt: FieldValue.increment(-refundBdt)
                }, { merge: true });
                saveUserMasterData(targetUid, { balance: nextBal });
            }, `user:${targetUid}`);
        }

        await payoutQueue.writeImmutableAuditLog({
            actorEmail: req.adminUser?.email || 'master',
            actorRole: 'master',
            action: 'ADMIN_REJECT_BUY',
            target: cleanId,
            ip: getClientIp(req),
            details: { userId: order.userId, refundBdt, reason: cleanReason }
        });

        const safeReason = escapeHtml(cleanReason);
        const buyRejectMsg = refundBdt > 0
            ? `<b>${PE.cross} বাই অর্ডার বাতিল ও রিফান্ড! (Order Rejected)</b>\n\n` +
              `<blockquote>${PE.gem} <b>Order:</b> <code>${order.amount} ${escapeHtml(String(order.asset || ''))}</code>\n` +
              `${PE.note} <b>TrxID:</b> <code>${escapeHtml(String(order.trxId || cleanId))}</code>\n` +
              `${PE.moneyBag} <b>Refunded:</b> <b>৳${refundBdt} BDT</b></blockquote>\n\n` +
              `${PE.swap} <i>টাকাটি আপনার অ্যাপ ব্যালেন্সে রিফান্ড করা হয়েছে।</i>`
            : `<b>${PE.cross} বাই অর্ডার বাতিল! (Order Rejected)</b>\n\n` +
              `<blockquote>${PE.gem} <b>Order:</b> <code>${order.amount} ${escapeHtml(String(order.asset || ''))}</code>\n` +
              `${PE.note} <b>TrxID:</b> <code>${escapeHtml(String(order.trxId || cleanId))}</code>\n` +
              `${PE.warn} <b>Reason:</b> <i>${safeReason}</i></blockquote>\n\n` +
              `<i>আপনার ট্রানজেকশন অনুযায়ী কোনো পেমেন্ট পাওয়া যায়নি বিধায় অর্ডারটি বাতিল করা হয়েছে।</i>`;
        bot.sendMessage(order.userId, buyRejectMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(e => console.error(e.message));

        const config = botConfig || {};
        if (config.adminGroupId) {
            bot.sendMessage(config.adminGroupId, `${PE.cross} <b>Buy Order Rejected!</b>\nUser: <code>${order.userId}</code>\nTrxID: <code>${escapeHtml(String(order.trxId || cleanId))}</code>\nRefunded: <b>৳${refundBdt} BDT</b> to user balance.`, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
        }

        statsCache.timestamp = 0;
        invalidateOrdersCache();
        res.json({ success: true, message: `Order rejected. ৳${refundBdt} BDT refunded to user ${order.userId}'s balance.` });
    } catch(e) {
        console.error("Reject buy error:", e);
        res.status(500).json({ error: e.message });
    }
});


app.post('/api/admin/bonus', requireMasterAdminAuth, async (req, res) => {
    try {
        let { username, amount } = req.body || {};
        if (!username || amount === undefined) return res.status(400).json({ error: 'Missing username or amount' });
        const parsedBonus = Number(parseFloat(amount));
        if (!Number.isFinite(parsedBonus) || parsedBonus <= 0 || parsedBonus > 100000) {
            return res.status(400).json({ error: 'Bonus amount must be a positive finite number up to ৳100,000.' });
        }
        username = String(username).replace('@', '').trim();
        
        const snapshot = await db.collection('users').where('username', '==', username).limit(1).get();
        if (snapshot.empty) return res.status(404).json({ error: 'User not found' });
        
        const doc = snapshot.docs[0];
        const targetUid = String(doc.id);
        let newBalance = 0;
        await db.runTransaction(async (tx) => {
            const uSnap = await tx.get(doc.ref);
            const curBal = Number(uSnap.data()?.balance || 0);
            newBalance = Number((curBal + parsedBonus).toFixed(2));
            tx.set(doc.ref, {
                balance: newBalance,
                adminAddedBdt: FieldValue.increment(parsedBonus),
                lastBalanceUpdate: FieldValue.serverTimestamp()
            }, { merge: true });
        }, `user:${targetUid}`);

        saveUserMasterData(targetUid, { balance: newBalance });
        await payoutQueue.writeImmutableAuditLog({
            actorEmail: req.adminUser?.email || 'master',
            actorRole: 'master',
            action: 'ADMIN_BONUS_CREDIT',
            target: targetUid,
            ip: getClientIp(req),
            details: { username, amount: parsedBonus, newBalance }
        });
        
        const bonusMsg = `<b>${PE.gift} বোনাস ব্যালেন্স প্রাপ্তি! (Bonus Received!)</b>\n\n` +
            `<blockquote>${PE.dollar} <b>Bonus Amount:</b> <b>৳${parsedBonus.toFixed(2)} BDT</b>\n` +
            `${PE.moneyBag} <b>New Balance:</b> <b>৳${newBalance.toFixed(2)} BDT</b></blockquote>\n\n` +
            `${PE.party} <i>অ্যাডমিন আপনার অ্যাকাউন্টে বোনাস ব্যালেন্স যোগ করেছেন।</i>`;
        bot.sendMessage(targetUid, bonusMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(e => console.error(e.message));
        res.json({ success: true, newBalance });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ============================================================================
// ADMIN PROFIT LEDGER & TELEGRAM DISPATCH ENDPOINTS
// ============================================================================
app.get('/api/admin/profit-ledger', async (req, res) => {
    try {
        const todayKey = getBangladeshDateKey();
        const todayAudit = await getDailyProfitAudit(todayKey);

        // Fetch past daily audit snapshots from Firestore (ordered descending)
        const historyDocs = await db.collection('daily_profits').orderBy('date', 'desc').limit(60).get();
        const historyMap = new Map();
        
        // Ensure today is always present and updated
        historyMap.set(todayKey, todayAudit);

        historyDocs.forEach(d => {
            const item = d.data();
            if (item && item.date) {
                if (item.date === todayKey) {
                    historyMap.set(todayKey, { ...item, ...todayAudit });
                } else {
                    historyMap.set(item.date, item);
                }
            }
        });

        const history = Array.from(historyMap.values()).sort((a, b) => b.date.localeCompare(a.date));

        // Compute All-Time Aggregates
        let totalGrossIncome = 0;
        let totalExpenses = 0;
        let netProfit = 0;
        let totalSavings = 0;
        let totalBuyVolumeBdt = 0;
        let totalSellVolumeBdt = 0;
        let totalSpreadProfit = 0;
        let totalWithdrawFees = 0;
        let totalSpinExpenses = 0;
        let totalReferralExpenses = 0;
        let totalDepositVolumeBdt = 0;
        let totalWithdrawPaidBdt = 0;
        let totalNetCashFlowBdt = 0;

        history.forEach(h => {
            totalGrossIncome += Number(h.grossIncome || 0);
            totalExpenses += Number(h.totalExpenses || 0);
            netProfit += Number(h.netProfit || 0);
            totalSavings += Number(h.recommendedSavingsBdt || 0);
            totalBuyVolumeBdt += Number(h.buyVolumeBdt || 0);
            totalSellVolumeBdt += Number(h.sellVolumeBdt || 0);
            totalSpreadProfit += Number(h.tradingSpreadProfit || 0);
            totalWithdrawFees += Number(h.withdrawFeesCollected || 0);
            totalSpinExpenses += Number(h.spinRewardsBdt || 0);
            totalReferralExpenses += Number(h.referralBonusesBdt || 0);
            totalDepositVolumeBdt += Number(h.depositVolumeBdt || 0);
            totalWithdrawPaidBdt += Number(h.withdrawTotalBdt || 0);
            totalNetCashFlowBdt += Number(h.netCashFlowBdt || 0);
        });

        res.json({
            success: true,
            today: todayAudit,
            history,
            allTimeSummary: {
                totalGrossIncome: Math.round(totalGrossIncome * 100) / 100,
                totalExpenses: Math.round(totalExpenses * 100) / 100,
                netProfit: Math.round(netProfit * 100) / 100,
                totalSavings: Math.round(totalSavings * 100) / 100,
                totalBuyVolumeBdt: Math.round(totalBuyVolumeBdt * 100) / 100,
                totalSellVolumeBdt: Math.round(totalSellVolumeBdt * 100) / 100,
                totalSpreadProfit: Math.round(totalSpreadProfit * 100) / 100,
                totalWithdrawFees: Math.round(totalWithdrawFees * 100) / 100,
                totalSpinExpenses: Math.round(totalSpinExpenses * 100) / 100,
                totalReferralExpenses: Math.round(totalReferralExpenses * 100) / 100,
                totalDepositVolumeBdt: Math.round(totalDepositVolumeBdt * 100) / 100,
                totalWithdrawPaidBdt: Math.round(totalWithdrawPaidBdt * 100) / 100,
                totalNetCashFlowBdt: Math.round(totalNetCashFlowBdt * 100) / 100
            },
            config: {
                profitGroupId: botConfig.profitGroupId || ''
            }
        });
    } catch (e) {
        console.error("GET /api/admin/profit-ledger error:", e.message);
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/admin/send-profit-report', async (req, res) => {
    try {
        const { date, chatId } = req.body || {};
        const targetDate = date || getBangladeshDateKey();
        const result = await sendDailyProfitReport(targetDate, chatId);
        if (result.success) {
            res.json(result);
        } else {
            res.status(400).json(result);
        }
    } catch (e) {
        console.error("POST /api/admin/send-profit-report error:", e.message);
        res.status(500).json({ error: e.message });
    }
});

// Admin User Management: Real-time Balance Add/Deduct (Master Admin ONLY via RBAC)
app.post('/api/admin/user/balance', requireMasterAdminAuth, async (req, res) => {
    try {
        const { userId, action, amount, reason } = req.body;
        const parsedAmt = roundBdt(parseFloat(amount));
        if (!userId || !['add', 'deduct'].includes(action) || !Number.isFinite(parsedAmt) || parsedAmt <= 0 || parsedAmt > 1000000) {
            return res.status(400).json({ error: "Invalid userId, action, or positive amount (max 1,000,000 BDT)" });
        }
        const safeReason = reason ? escapeHtml(String(reason).trim().slice(0, 200)) : '';
        const delta = action === 'add' ? parsedAmt : -parsedAmt;
        const userRef = db.collection('users').doc(userId.toString());
        const userDoc = await userRef.get();
        if (!userDoc.exists) return res.status(404).json({ error: "User not found" });

        const currentBalance = parseFloat(userDoc.data().balance || 0);
        const newBalance = Math.max(0, parseFloat((currentBalance + delta).toFixed(2)));

        await userRef.set({
            balance: newBalance,
            ...(action === 'add' ? { adminAddedBdt: FieldValue.increment(parsedAmt) } : {}),
            lastBalanceUpdate: FieldValue.serverTimestamp()
        }, { merge: true });

        // Invalidate stats & admin users cache so data updates instantly
        statsCache.timestamp = 0;
        adminUsersCache.timestamp = 0;
        if (allUsersMasterData[userId.toString()]) {
            allUsersMasterData[userId.toString()].balance = newBalance;
        }

        // Send Telegram bot notification to the user
        if (bot) {
            const notifMsg = action === 'add' ?
                `<b>${PE.moneyBag} ব্যালেন্স যোগ হয়েছে! (Balance Credited!)</b>\n\n` +
                `<blockquote>${PE.dollar} <b>Added Amount:</b> <b>+৳${parsedAmt.toFixed(2)} BDT</b>\n` +
                `${PE.moneyBag} <b>Current Balance:</b> <b>৳${newBalance.toFixed(2)} BDT</b>` +
                (safeReason ? `\n${PE.note} <b>Note:</b> <i>${safeReason}</i>` : '') +
                `</blockquote>\n\n` +
                `${PE.party} <i>অ্যাডমিন আপনার ওয়ালেটে টাকা যোগ করেছেন।</i>` :
                `<b>${PE.chartDown} ব্যালেন্স কর্তন করা হয়েছে! (Balance Adjusted)</b>\n\n` +
                `<blockquote>${PE.dollar} <b>Deducted:</b> <b>-৳${parsedAmt.toFixed(2)} BDT</b>\n` +
                `${PE.moneyBag} <b>Current Balance:</b> <b>৳${newBalance.toFixed(2)} BDT</b>` +
                (safeReason ? `\n${PE.note} <b>Note:</b> <i>${safeReason}</i>` : '') +
                `</blockquote>\n\n` +
                `${PE.bell} <i>অ্যাডমিন আপনার অ্যাকাউন্ট ব্যালেন্স সমন্বয় করেছেন।</i>`;
            bot.sendMessage(userId, notifMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(() => {});
        }

        res.json({ success: true, newBalance, message: `Balance updated to ৳${newBalance} BDT` });
    } catch (e) {
        console.error("Admin balance update error:", e);
        res.status(500).json({ error: e.message });
    }
});

// Admin User Management: Ban, Unban, Restrict (with days — strictly validated enum & finite positive days)
app.post('/api/admin/user/status', requireMasterAdminAuth, async (req, res) => {
    try {
        const { userId, status, restrictionDays, reason } = req.body || {};
        const cleanStatus = String(status || '').trim().toLowerCase();
        if (!userId || !['active', 'banned', 'restricted'].includes(cleanStatus)) {
            return res.status(400).json({ error: "Invalid userId or status (must be active, banned, or restricted)." });
        }
        const cleanReason = reason ? String(reason).trim().slice(0, 300) : null;

        const userRef = db.collection('users').doc(String(userId).trim());
        const userDoc = await userRef.get();
        if (!userDoc.exists) return res.status(404).json({ error: "User not found" });

        let parsedDays = null;
        if (cleanStatus === 'restricted' && restrictionDays !== undefined && restrictionDays !== null && String(restrictionDays).trim() !== '') {
            const dNum = parseInt(restrictionDays, 10);
            if (!Number.isFinite(dNum) || dNum < 1 || dNum > 3650) {
                return res.status(400).json({ error: "restrictionDays must be a positive integer between 1 and 3650." });
            }
            parsedDays = dNum;
        }

        let updatePayload = {
            status: cleanStatus,
            isBanned: cleanStatus === 'banned',
            isRestricted: cleanStatus === 'restricted',
            restrictReason: (cleanStatus === 'banned' || cleanStatus === 'restricted') ? cleanReason : null,
            statusUpdatedAt: FieldValue.serverTimestamp()
        };

        if (cleanStatus === 'restricted' && parsedDays) {
            const until = new Date(Date.now() + parsedDays * 24 * 60 * 60 * 1000);
            updatePayload.restrictedUntil = until.toISOString();
        } else if (cleanStatus === 'active') {
            updatePayload.restrictedUntil = null;
        }

        await userRef.set(updatePayload, { merge: true });

        // Invalidate stats & admin users cache so data updates instantly
        statsCache.timestamp = 0;
        adminUsersCache.timestamp = 0;
        saveUserMasterData(String(userId).trim(), {
            status: cleanStatus,
            isBanned: cleanStatus === 'banned',
            isRestricted: cleanStatus === 'restricted',
            restrictReason: updatePayload.restrictReason,
            restrictedUntil: updatePayload.restrictedUntil || null
        });

        await payoutQueue.writeImmutableAuditLog({
            actorEmail: req.adminUser?.email || 'master',
            actorRole: 'master',
            action: 'ADMIN_USER_STATUS',
            target: String(userId).trim(),
            ip: getClientIp(req),
            details: { status: cleanStatus, restrictionDays: parsedDays, reason: cleanReason }
        });

        // Send Telegram bot notification (HTML-escaped!)
        if (bot) {
            const safeReason = cleanReason ? escapeHtml(cleanReason) : '';
            let msg = '';
            if (cleanStatus === 'banned') {
                msg = `<b>${PE.cross} অ্যাকাউন্ট স্থগিত (Banned)!</b>\n\n<blockquote>${PE.warn} আপনার অ্যাকাউন্টটি সাময়িকভাবে বন্ধ করা হয়েছে।\n${safeReason ? `${PE.note} <b>কারণ:</b> <i>${safeReason}</i>\n` : ''}সহায়তার জন্য সাপোর্টে যোগাযোগ করুন।</blockquote>`;
            } else if (cleanStatus === 'restricted') {
                msg = `<b>${PE.warn} অ্যাকাউন্ট রেস্ট্রিক্টেড!</b>\n\n<blockquote>${PE.clock} আপনার অ্যাকাউন্টটি${parsedDays ? ` আগামী <b>${parsedDays} দিনের জন্য</b>` : ''} রেস্ট্রিক্ট করা হয়েছে।\n${safeReason ? `${PE.note} <b>কারণ:</b> <i>${safeReason}</i>\n` : ''}</blockquote>`;
            } else if (cleanStatus === 'active') {
                msg = `<b>${PE.check} অ্যাকাউন্ট সক্রিয় (Active)!</b>\n\n<blockquote>${PE.party} আপনার অ্যাকাউন্টটি পুনরায় পুরোপুরি সক্রিয় করা হয়েছে। ধন্যবাদ!</blockquote>`;
            }
            if (msg) bot.sendMessage(userId, msg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(() => {});
        }

        res.json({ success: true, status: cleanStatus, message: `User status set to ${cleanStatus}` });
    } catch (e) {
        console.error("Admin user status error:", e);
        res.status(500).json({ error: e.message });
    }
});

// Admin User Management: Fetch Telegram Profile Photo (Safe Base64 DataURL — NEVER leaks BOT_TOKEN)
app.get('/api/admin/user-photo/:userId', async (req, res) => {
    try {
        const rawUserId = String(req.params.userId || '').trim();
        if (!rawUserId || rawUserId === '12345' || rawUserId === '123456789') {
            return res.json({ photoUrl: null });
        }
        const av = await getOrFetchUserAvatar(rawUserId);
        if (av && av.dataUrl) {
            return res.json({ photoUrl: av.dataUrl });
        }
        return res.json({ photoUrl: null });
    } catch (e) {
        return res.json({ photoUrl: null });
    }
});

// Admin User Management: Direct Binary Avatar Stream for <img> tags (NEVER redirects to api.telegram.org/file/bot<TOKEN>)
app.get('/api/admin/user-avatar/:userId', async (req, res) => {
    try {
        const rawUserId = String(req.params.userId || '').trim();
        if (!rawUserId || rawUserId === '12345' || rawUserId === '123456789') {
            return res.status(404).send('No avatar');
        }
        const av = await getOrFetchUserAvatar(rawUserId);
        if (av && av.buffer) {
            res.setHeader('Content-Type', av.contentType || 'image/jpeg');
            res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
            res.setHeader('Cache-Control', 'public, max-age=3600');
            return res.send(av.buffer);
        }
        return res.status(404).send('No avatar');
    } catch (e) {
        return res.status(404).send('No avatar');
    }
});

// MiniApp Profile Sync Endpoint (syncs telegram name, username, photo, device fingerprint, tonAddress & referral to db)
app.post('/api/miniapp/sync-profile', async (req, res) => {
    try {
        const { userId, username, firstName, lastName, photoUrl, tonAddress, startParam, themeMode } = req.body || {};
        if (!userId || Number(userId) === 123456789) return res.json({ success: true });

        if (!checkRateLimit(`sync_profile_${userId}`, 30, 60000)) {
            return res.status(429).json({ error: 'Too many requests' });
        }
        if (!verifyRequestCallerIdentity(req, userId)) {
            return res.status(403).json({ error: 'অননুমোদিত রিকোয়েস্ট (User ID mismatch)' });
        }

        const devInfo = extractClientDevice(req, req.body);

        // If a brand-new user opened MiniApp with a referral startParam (e.g., ref_123456), check BEFORE writing user doc
        if (startParam && /^ref_\d+$/i.test(String(startParam).trim())) {
            const refId = String(startParam).trim().replace(/^ref_/i, '');
            await registerUserReferral(userId, refId, { username, firstName, lastName }, devInfo);
        }

        // Notify "User Joined" group if this user is joining for the first time directly via MiniApp
        await notifyNewUserJoined(userId, { username, firstName, lastName }, true).catch(() => {});

        await recordAndVerifyDeviceAntiClone(userId, devInfo);
        
        const updates = {
            chatId: userId.toString(),
            updatedAt: FieldValue.serverTimestamp()
        };
        if (username) updates.username = String(username).slice(0, 64);
        if (firstName) {
            updates.firstName = String(firstName).slice(0, 80);
            updates.first_name = String(firstName).slice(0, 80);
        }
        if (lastName) {
            updates.lastName = String(lastName).slice(0, 80);
            updates.last_name = String(lastName).slice(0, 80);
        }
        if (photoUrl && !String(photoUrl).includes('api.telegram.org/file/bot')) {
            updates.photoUrl = String(photoUrl).slice(0, 500);
        }
        if (tonAddress && String(tonAddress).trim().length >= 20) {
            updates.tonAddress = String(tonAddress).trim().slice(0, 100);
        }
        if (themeMode === 'dark' || themeMode === 'light') {
            updates.themeMode = themeMode;
        }

        await db.collection('users').doc(userId.toString()).set(updates, { merge: true }).catch(err => {
            console.warn('[sync-profile] Firestore quota warning:', err.message);
        });

        // If TON wallet was connected, check if referral now qualifies for activation
        if (tonAddress) {
            checkAndRewardReferral(userId).catch(() => {});
        }

        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ==================== REFERRAL API & RICH SHARE ENDPOINTS ====================
app.get('/referral-banner.jpg', (req, res) => {
    const p = path.join(__dirname, 'miniapp/public/trustpay-official-banner.jpg');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-cache, max-age=0');
    if (fs.existsSync(p)) {
        return res.sendFile(p);
    }
    return res.redirect('/app/trustpay-official-banner.jpg?v=4');
});

const userReferralsMemoryCache = new Map();

app.get('/api/miniapp/referrals/:userId', async (req, res) => {
    try {
        const cleanUserId = parseInt(req.params.userId);
        if (!cleanUserId || isNaN(cleanUserId) || cleanUserId === 123456789) {
            return res.json({
                referralLink: `https://t.me/${BOT_USERNAME}?start=ref_0`,
                botReferralLink: `https://t.me/${BOT_USERNAME}?start=ref_0`,
                miniAppReferralLink: `https://t.me/${BOT_USERNAME}/app?startapp=ref_0`,
                sharePreviewUrl: `https://trustpay-bot.com/invite/0`,
                bannerUrl: `https://trustpay-bot.com/app/trustpay-official-banner.jpg?v=4`,
                totalReferrals: 0,
                activeReferrals: 0,
                pendingReferrals: 0,
                referralEarnings: 0,
                stats: { totalReferrals: 0, activeReferrals: 0, pendingReferrals: 0, blockedReferrals: 0, totalEarned: 0, bonusPerReferral: REFERRAL_BONUS_BDT },
                referrals: []
            });
        }
        // ⛔ DO NOT MODIFY / DO NOT REMOVE — CRITICAL ZERO-TRUST SECURITY GUARD (Anti-IDOR & Anti-Read-Burn)
        if (!verifyRequestCallerIdentity(req, cleanUserId)) {
            return res.status(403).json({ error: 'অননুমোদিত রিকোয়েস্ট (Identity Verification Failed)' });
        }
        const strCleanId = String(cleanUserId);
        const cachedRef = userReferralsMemoryCache.get(strCleanId);
        if (cachedRef && (Date.now() - cachedRef.ts < 30000)) {
            return res.json(cachedRef.data);
        }

        const strUserId = String(cleanUserId);
        const [userDoc, refSnap] = await Promise.all([
            db.collection('users').doc(strUserId).get().catch(() => null),
            db.collection('referrals').where('referrerId', '==', cleanUserId).get().catch(() => null)
        ]);

        const userData = (userDoc && userDoc.exists) ? (userDoc.data() || {}) : {};
        const referralsList = [];
        let activeCount = 0;
        let pendingCount = 0;
        let blockedCount = 0;

        if (refSnap && !refSnap.empty) {
            refSnap.forEach(doc => {
                const d = doc.data() || {};
                const status = d.status || 'pending';
                if (status === 'active') activeCount++;
                else if (status === 'blocked_clone' || status === 'rejected_clone') blockedCount++;
                else pendingCount++;

                let createdMs = Date.now();
                if (d.createdAt && typeof d.createdAt.toMillis === 'function') createdMs = d.createdAt.toMillis();
                else if (d.createdAt && d.createdAt._seconds) createdMs = d.createdAt._seconds * 1000;

                referralsList.push({
                    id: d.referredUserId || doc.id,
                    userId: d.referredUserId || doc.id,
                    name: d.referredName || 'User',
                    username: d.referredUsername || '',
                    status,
                    walletConnected: Boolean(d.walletConnected),
                    qualifyingTxDone: Boolean(d.qualifyingTxDone),
                    totalAddMoneyBdt: d.totalAddMoneyBdt || 0,
                    totalSellBdt: d.totalSellBdt || 0,
                    bonusAmount: d.bonusAmount || REFERRAL_BONUS_BDT,
                    rewardAmount: d.bonusAmount || REFERRAL_BONUS_BDT,
                    bonusPaid: Boolean(d.bonusPaid),
                    createdAt: createdMs
                });
            });
        }

        referralsList.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

        const totalEarned = Math.max(activeCount * REFERRAL_BONUS_BDT, parseFloat(userData.referralEarnings) || 0);

        const refResult = {
            referralLink: `https://t.me/${BOT_USERNAME}?start=ref_${cleanUserId}`,
            botReferralLink: `https://t.me/${BOT_USERNAME}?start=ref_${cleanUserId}`,
            miniAppReferralLink: `https://t.me/${BOT_USERNAME}/app?startapp=ref_${cleanUserId}`,
            sharePreviewUrl: `https://trustpay-bot.com/invite/${cleanUserId}`,
            bannerUrl: `https://trustpay-bot.com/app/trustpay-official-banner.jpg?v=4`,
            botUsername: BOT_USERNAME,
            totalReferrals: referralsList.length,
            activeReferrals: activeCount,
            pendingReferrals: pendingCount,
            referralEarnings: totalEarned,
            stats: {
                totalReferrals: referralsList.length,
                activeReferrals: activeCount,
                pendingReferrals: pendingCount,
                blockedReferrals: blockedCount,
                totalEarned,
                bonusPerReferral: REFERRAL_BONUS_BDT
            },
            referrals: referralsList
        };
        userReferralsMemoryCache.set(strCleanId, { data: refResult, ts: Date.now() });
        res.json(refResult);
    } catch (e) {
        console.error("GET /api/miniapp/referrals error:", e.message);
        res.status(500).json({ error: e.message });
    }
});

// ============================================================================
// MINISITE / MINIAPP LEADERBOARD API (TOP TRADERS & TOP REFERRALS)
// ============================================================================
let leaderboardMemoryCache = { data: null, ts: 0 };

app.get('/api/miniapp/leaderboard', async (req, res) => {
    try {
        const callerId = String(req.query.userId || '').trim();
        const now = Date.now();

        // 15 seconds caching for peak speed
        if (!leaderboardMemoryCache.data || (now - leaderboardMemoryCache.ts > 15000)) {
            const usersList = Object.values(allUsersMasterData || {});

            const cleanName = (u) => {
                let n = String(u.first_name || u.firstName || u.name || '').trim();
                if (!n || n === 'undefined' || n === 'null') {
                    if (u.username) n = '@' + String(u.username).replace(/^@/, '');
                    else n = 'TrustPay Trader';
                }
                n = n.replace(/[@#][\w_]+bot/gi, '').replace(/\b(?:bot|giftsggapp|meshchain)\b/gi, '').trim();
                if (!n) n = u.first_name || 'Member';
                if (n.length > 20) n = n.slice(0, 18) + '...';
                return n;
            };

            // 1. Trading Volume Leaderboard (Sell + Add Money + Buy)
            const rawTraders = usersList.map(u => {
                const uid = String(u.id || u.userId || '');
                const sellBdt = Number(u.totalCryptoSellBdt) || 0;
                const addBdt = Number(u.totalAddMoneyBdt) || 0;
                const buyBdt = Number(u.totalBuyBdt) || 0;
                const volumeBdt = Math.round((sellBdt + addBdt + buyBdt) * 100) / 100;
                const mbs = String(u.mbsId || ('MBS' + uid.slice(-5))).toUpperCase();
                return {
                    id: uid,
                    mbsId: mbs,
                    name: cleanName(u),
                    username: u.username ? '@' + String(u.username).replace(/^@/, '') : '',
                    photoUrl: u.photoUrl || null,
                    volumeBdt
                };
            }).filter(t => t.id && t.id !== '12345' && t.id !== '123456789');

            rawTraders.sort((a, b) => b.volumeBdt - a.volumeBdt);

            const topTraders = rawTraders.slice(0, 30).map((t, idx) => ({
                ...t,
                rank: idx + 1,
                badge: idx === 0 ? '👑 Whale King' : idx === 1 ? '💎 Pro Trader' : idx === 2 ? '⚡ Elite Trader' : '🔥 Active Trader'
            }));

            // 2. Referral Leaderboard
            const rawReferrers = usersList.map(u => {
                const uid = String(u.id || u.userId || '');
                const activeRefs = Number(u.activeReferralsCount) || 0;
                const totalRefs = Number(u.totalReferred) || Number(u.referralsCount) || activeRefs;
                const mbs = String(u.mbsId || ('MBS' + uid.slice(-5))).toUpperCase();
                return {
                    id: uid,
                    mbsId: mbs,
                    name: cleanName(u),
                    username: u.username ? '@' + String(u.username).replace(/^@/, '') : '',
                    photoUrl: u.photoUrl || null,
                    activeReferrals: activeRefs,
                    totalReferrals: Math.max(activeRefs, totalRefs),
                    earnedBdt: activeRefs * REFERRAL_BONUS_BDT
                };
            }).filter(r => r.id && r.id !== '12345' && r.id !== '123456789');

            rawReferrers.sort((a, b) => {
                if (b.activeReferrals !== a.activeReferrals) return b.activeReferrals - a.activeReferrals;
                return b.totalReferrals - a.totalReferrals;
            });

            const topReferrers = rawReferrers.slice(0, 30).map((r, idx) => ({
                ...r,
                rank: idx + 1,
                badge: idx === 0 ? '👑 Top Ambassador' : idx === 1 ? '🌟 Star Influencer' : idx === 2 ? '⚡ Super Referrer' : '🎯 Promoter'
            }));

            leaderboardMemoryCache = {
                data: {
                    traders: topTraders,
                    referrers: topReferrers,
                    allTraders: rawTraders,
                    allReferrers: rawReferrers
                },
                ts: now
            };
        }

        const { traders, referrers, allTraders, allReferrers } = leaderboardMemoryCache.data;

        // User stats
        let myTradingRank = null;
        let myTradingVolume = 0;
        let myReferralRank = null;
        let myActiveRefs = 0;
        let myMbsId = callerId ? ('MBS' + callerId.slice(-5)) : 'MBS-----';

        if (callerId) {
            const trIdx = allTraders.findIndex(t => t.id === callerId);
            if (trIdx !== -1) {
                myTradingRank = trIdx + 1;
                myTradingVolume = allTraders[trIdx].volumeBdt;
                myMbsId = allTraders[trIdx].mbsId || myMbsId;
            }
            const refIdx = allReferrers.findIndex(r => r.id === callerId);
            if (refIdx !== -1) {
                myReferralRank = refIdx + 1;
                myActiveRefs = allReferrers[refIdx].activeReferrals;
                myMbsId = allReferrers[refIdx].mbsId || myMbsId;
            }
        }

        return res.json({
            success: true,
            season: {
                number: 1,
                nameBn: 'সিজন ১ গ্র্যান্ড চ্যাম্পিয়নশিপ',
                prizePool: '৳১০,০০০ রিওয়ার্ড পুল',
                endTime: now + (3 * 86400000 + 14 * 3600000)
            },
            traders,
            referrers,
            userStats: {
                userId: callerId,
                mbsId: myMbsId,
                tradingRank: myTradingRank,
                tradingVolume: myTradingVolume,
                referralRank: myReferralRank,
                activeReferrals: myActiveRefs
            }
        });
    } catch (e) {
        console.error("GET /api/miniapp/leaderboard error:", e);
        return res.status(500).json({ error: e.message });
    }
});

// Prepares an Inline Photo + Caption + Button message for Telegram Share ONLY (Never sends any message to the referrer's bot chat)
app.post('/api/miniapp/prepare-referral-share', async (req, res) => {
    try {
        const { userId } = req.body;
        const cleanUserId = parseInt(userId);
        if (!cleanUserId || isNaN(cleanUserId) || cleanUserId === 123456789) {
            return res.status(400).json({ error: 'Valid Telegram User ID required' });
        }
        if (!checkRateLimit(`prep_ref_${cleanUserId}`, 15, 60000)) {
            return res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
        }
        if (!verifyRequestCallerIdentity(req, cleanUserId)) {
            return res.status(403).json({ error: 'Unauthorized request (Identity verification failed)' });
        }

        const botStartLink = `https://t.me/${BOT_USERNAME}?start=ref_${cleanUserId}`;
        const sharePreviewUrl = `https://trustpay-bot.com/invite/${cleanUserId}`;
        const bannerUrl = `https://trustpay-bot.com/app/trustpay-official-banner.jpg?v=4`;

        const inlineCleanCaption =
            `💎 <b>TrustPay — Instant Crypto Exchange</b>\n\n` +
            `Sell USDT &amp; GRAM at top rates with fast automated bKash &amp; Nagad payouts.\n` +
            `Tap below to join &amp; start trading 👇`;

        let preparedMessageId = null;

        // Prepare inline message for WebApp.shareMessage (does NOT send anything to the user's bot inbox)
        try {
            const prepRes = await axios.post(`https://api.telegram.org/bot${token}/savePreparedInlineMessage`, {
                user_id: cleanUserId,
                result: {
                    type: 'photo',
                    id: `ref_${cleanUserId}_${Date.now()}`,
                    photo_url: bannerUrl,
                    thumb_url: bannerUrl,
                    photo_width: 1280,
                    photo_height: 720,
                    title: 'TrustPay — Instant Crypto Exchange',
                    description: 'Sell USDT & GRAM with fast bKash & Nagad payouts.',
                    caption: inlineCleanCaption,
                    parse_mode: 'HTML',
                    reply_markup: {
                        inline_keyboard: [
                            [{ text: '🚀 Join TrustPay', url: botStartLink }]
                        ]
                    }
                },
                allow_user_chats: true,
                allow_bot_chats: false,
                allow_group_chats: true,
                allow_channel_chats: true
            }, { timeout: 6000 });

            if (prepRes.data && prepRes.data.ok && prepRes.data.result?.id) {
                preparedMessageId = prepRes.data.result.id;
            }
        } catch (prepErr) {
            // Fallback will be used if savePreparedInlineMessage is not available
        }

        const shareTextPlain =
            `💎 TrustPay — Instant Crypto Exchange\n` +
            `Sell USDT & GRAM at top rates with fast bKash & Nagad payouts. Join now 👇`;
        const telegramShareUrl = `https://t.me/share/url?url=${encodeURIComponent(sharePreviewUrl)}&text=${encodeURIComponent(shareTextPlain)}`;

        res.json({
            success: true,
            preparedMessageId,
            sentToChat: false,
            botStartLink,
            sharePreviewUrl,
            telegramShareUrl,
            bannerUrl
        });
    } catch (e) {
        console.error("prepare-referral-share error:", e.message);
        res.status(500).json({ error: e.message });
    }
});

// ==================== 30-DAY SPIN & STAR GIVEAWAY EVENT API ====================
const SPIN_ITEMS = [
    { index: 0, id: '1_tk', label: '৳1 TK', labelBn: '৳১ টাকা', bdt: 1, type: 'cash' },
    { index: 1, id: '5_tk', label: '৳5 TK', labelBn: '৳৫ টাকা', bdt: 5, type: 'cash' },
    { index: 2, id: '10_tk', label: '৳10 TK', labelBn: '৳১০ টাকা', bdt: 10, type: 'big_cash' },
    { index: 3, id: '20_tk', label: '৳20 TK', labelBn: '৳২০ টাকা', bdt: 20, type: 'big_cash' },
    { index: 4, id: 'teddy', label: 'Star Gift', labelBn: '💝 স্টার গিফট', bdt: 0, type: 'teddy' },
    { index: 5, id: '100_tk', label: '৳100 TK', labelBn: '৳১০০ টাকা', bdt: 100, type: 'big_cash' },
    { index: 6, id: 'again', label: 'Try Later', labelBn: 'Spin Again', bdt: 0, type: 'again' },
    { index: 7, id: '500_tk', label: '৳500 TK', labelBn: '৳৫০০ টাকা', bdt: 500, type: 'big_cash' },
    { index: 8, id: '1_usd', label: '$1 USD', labelBn: '$১ ডলার', bdt: 120, type: 'big_cash' }
];

const SPIN_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours for daily free spin
const SPIN_EVENT_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 Days Event
const SPIN_MILESTONE_TARGET = 50000; // 50,000 Global Spins target (server-only hidden counter)

let cachedSpinEventConfig = null;
let cachedSpinEventConfigTs = 0;

async function getOrInitSpinEventConfig(forceFresh = false) {
    const nowTs = Date.now();
    if (!forceFresh && cachedSpinEventConfig && (nowTs - cachedSpinEventConfigTs < 120000)) {
        return cachedSpinEventConfig;
    }
    const configRef = db.collection('config').doc('spin_event');
    const doc = await configRef.get();
    const now = Date.now();
    if (!doc.exists) {
        const initData = {
            eventStartAt: now,
            eventEndAt: now + SPIN_EVENT_DURATION_MS,
            totalGlobalSpins: 0,
            totalGlobalAdsWatched: 0,
            milestoneTarget: SPIN_MILESTONE_TARGET,
            monetagZoneId: '',
            adsgramBlockId: process.env.ADSGRAM_BLOCK_ID || '64679'
        };
        await configRef.set(initData, { merge: true });
        return initData;
    }
    const d = doc.data() || {};
    let eventEndAt = d.eventEndAt || (now + SPIN_EVENT_DURATION_MS);
    if (eventEndAt <= now) {
        // Renew 30-day cycle if expired
        eventEndAt = now + SPIN_EVENT_DURATION_MS;
        await configRef.set({ eventStartAt: now, eventEndAt }, { merge: true });
    }
    const resolvedSpinConfig = {
        eventStartAt: d.eventStartAt || now,
        eventEndAt,
        totalGlobalSpins: d.totalGlobalSpins || 0,
        totalGlobalAdsWatched: d.totalGlobalAdsWatched || 0,
        milestoneTarget: d.milestoneTarget || SPIN_MILESTONE_TARGET,
        monetagZoneId: '',
        adsgramBlockId: d.adsgramBlockId || process.env.ADSGRAM_BLOCK_ID || '64679',
        adsgramRewardBdt: Number.isFinite(Number(d.adsgramRewardBdt)) && Number(d.adsgramRewardBdt) >= 0 ? Number(d.adsgramRewardBdt) : 0.25,
        adsgramDailyLimit: Number.isFinite(Number(d.adsgramDailyLimit)) && Number(d.adsgramDailyLimit) > 0 ? Math.min(20, Math.floor(Number(d.adsgramDailyLimit))) : 5
    };
    cachedSpinEventConfig = resolvedSpinConfig;
    cachedSpinEventConfigTs = Date.now();
    return resolvedSpinConfig;
}

// Spin Event permanently disabled
app.get('/api/miniapp/spin-status/:userId', (req, res) => res.json({ success: false, disabled: true, totalAvailableSpins: 0 }));
app.post('/api/miniapp/spin-execute', (req, res) => res.status(400).json({ error: 'Spin feature is permanently disabled' }));
app.post('/api/miniapp/spin-watch-ad', (req, res) => res.status(400).json({ error: 'Spin feature is permanently disabled' }));

// ==================== ADSGRAM MONETIZATION & LIVE PAYMENT PROOFS API ====================
const ADSGRAM_REWARD_BDT = 0.25; // Realistic sustainable reward per completed rewarded ad
const ADSGRAM_DAILY_LIMIT = 5;   // Max 5 rewarded views per 8-hour cycle
const ADSGRAM_COOLDOWN_MS = 5 * 1000; // 5s cooldown between views
const ADSGRAM_CYCLE_MS = 8 * 60 * 60 * 1000; // 8-hour reset cycle (5 ads every 8 hours)
let publicPayoutsCache = { ts: 0, items: [] };

function maskPublicUserId(uid) {
    const s = String(uid || '').trim();
    if (s.length <= 4) return 'User***';
    return `${s.slice(0, 3)}***${s.slice(-2)}`;
}

function extractTxMs(ts) {
    if (!ts) return 0;
    if (typeof ts === 'number') return ts;
    if (typeof ts === 'string') {
        const parsed = Date.parse(ts);
        return Number.isFinite(parsed) ? parsed : 0;
    }
    if (typeof ts.toMillis === 'function') return ts.toMillis();
    if (ts._seconds) return ts._seconds * 1000;
    if (ts.seconds) return ts.seconds * 1000;
    return 0;
}

// 1. AdsGram Production Config Endpoint (NO debug mode, dynamically reads /setadsgram Block ID & Admin config)
app.get('/api/miniapp/ads-config', async (req, res) => {
    try {
        const cfg = await getOrInitSpinEventConfig(false);
        const blockId = String(cfg?.adsgramBlockId || '').trim();
        const rewardBdt = Number.isFinite(Number(cfg?.adsgramRewardBdt)) && Number(cfg?.adsgramRewardBdt) > 0 ? Number(cfg.adsgramRewardBdt) : ADSGRAM_REWARD_BDT;
        const dailyLimit = Number.isFinite(Number(cfg?.adsgramDailyLimit)) && Number(cfg?.adsgramDailyLimit) > 0 ? Math.floor(Number(cfg.adsgramDailyLimit)) : ADSGRAM_DAILY_LIMIT;
        const now = Date.now();
        let todayCount = 0;
        let cooldownRemainingSec = 0;
        let resetRemainingSec = 0;

        const rawUid = String(req.query.userId || '').trim();
        if (rawUid && rawUid !== '123456789' && /^\d+$/.test(rawUid)) {
            let uData = allUsersMasterData[rawUid] || null;
            if (!uData) {
                const uDoc = await db.collection('users').doc(rawUid).get().catch(() => null);
                uData = uDoc?.data() || null;
            }
            if (uData) {
                const lastTs = Number(uData.lastAdsgramRewardAt || 0);
                const cycleElapsed = lastTs > 0 ? (now - lastTs) : ADSGRAM_CYCLE_MS + 1;
                if (lastTs > 0 && cycleElapsed < ADSGRAM_CYCLE_MS) {
                    todayCount = Number(uData.adsgramDailyCount || 0);
                    if (todayCount >= dailyLimit) {
                        resetRemainingSec = Math.max(0, Math.ceil((ADSGRAM_CYCLE_MS - cycleElapsed) / 1000));
                    }
                } else {
                    todayCount = 0;
                }
                if (lastTs > 0 && cycleElapsed < ADSGRAM_COOLDOWN_MS) {
                    cooldownRemainingSec = Math.ceil((ADSGRAM_COOLDOWN_MS - cycleElapsed) / 1000);
                }
            }
        }

        res.json({
            success: true,
            adsgramBlockId: blockId,
            enabled: Boolean(blockId),
            payoutChannelUrl: PAYOUT_GROUP_URL,
            officialChannelUrl: OFFICIAL_CHANNEL_URL,
            rewardBdt,
            dailyLimit,
            todayCount,
            remainingToday: Math.max(0, dailyLimit - todayCount),
            cooldownRemainingSec,
            resetRemainingSec
        });
    } catch (e) {
        console.warn('ads-config error:', e.message);
        res.json({
            success: true,
            adsgramBlockId: '',
            enabled: false,
            payoutChannelUrl: PAYOUT_GROUP_URL,
            officialChannelUrl: OFFICIAL_CHANNEL_URL,
            rewardBdt: ADSGRAM_REWARD_BDT,
            dailyLimit: ADSGRAM_DAILY_LIMIT,
            todayCount: 0,
            remainingToday: ADSGRAM_DAILY_LIMIT,
            cooldownRemainingSec: 0
        });
    }
});

// Ultra-fast Keep-Alive Health Check Endpoint (Clause 5: Prevents Render Cold-Start Sleep!)
app.get('/healthz', (req, res) => {
    res.status(200).json({ ok: true, bot: '@TrustPay_app', appUrl: 'https://trustpay-bot.com/app', ts: Date.now() });
});

const TREASURY_EXPLORER_URL = 'https://tonviewer.com/UQDaMgqOpvhdqNXHicYl_muvjEHVkDjJRn3-2iUFKhZPn4Ck';

function extractPublicTxExplorer(d = {}) {
    let txHash = String(d.txResult?.txHash || d.txHash || d.tonTxHash || '').trim();
    if (!txHash && d.txResult?.boc) {
        try {
            const { Cell } = require('@ton/core');
            txHash = Cell.fromBase64(String(d.txResult.boc)).hash().toString('hex');
        } catch (_) {}
    }
    const walletAddr = String(d.receiveAddress || d.wallet || d.walletAddress || '').trim();
    const maskedWallet = walletAddr.length > 10
        ? `${walletAddr.slice(0, 5)}...${walletAddr.slice(-4)}`
        : '';
    let explorerUrl = PAYOUT_GROUP_URL;
    if (txHash && /^[a-f0-9]{32,}$/i.test(txHash)) {
        explorerUrl = `https://tonviewer.com/transaction/${txHash}`;
    } else if (walletAddr && /^(UQ|EQ|kQ|0Q)[A-Za-z0-9_-]{30,}$/.test(walletAddr)) {
        explorerUrl = `https://tonviewer.com/${walletAddr}`;
    }
    return {
        txHash: txHash || '',
        maskedWallet,
        explorerUrl,
        verifiedOnChain: explorerUrl.startsWith('https://tonviewer.com/')
    };
}

// 2. Public Live Verified Payment Proofs Feed (60s Cached, Masked IDs, Diverse Real Users + On-Chain Tonviewer TX Links — AdsGram Clause 8 Compliant!)
app.get('/api/miniapp/public-payouts', async (req, res) => {
    try {
        const now = Date.now();
        if (publicPayoutsCache.items.length > 0 && (now - publicPayoutsCache.ts < 60000)) {
            return res.json({
                success: true,
                payoutChannelUrl: PAYOUT_GROUP_URL,
                treasuryExplorerUrl: TREASURY_EXPLORER_URL,
                payouts: publicPayoutsCache.items
            });
        }

        const [wdSnap, sellSnap, buySnap] = await Promise.all([
            db.collection('withdrawals').orderBy('timestamp', 'desc').limit(40).get().catch(() => ({ docs: [] })),
            db.collection('miniapp_sells').orderBy('timestamp', 'desc').limit(40).get().catch(() => ({ docs: [] })),
            db.collection('miniapp_buys').orderBy('timestamp', 'desc').limit(40).get().catch(() => ({ docs: [] }))
        ]);

        const combined = [];

        for (const doc of (wdSnap?.docs || [])) {
            const d = doc.data() || {};
            const st = String(d.status || '').toLowerCase();
            if (st === 'completed' || st === 'paid' || st === 'approved') {
                const bdtVal = roundBdt(parseFloat(d.netAmount || d.amount || 0) || 0);
                if (bdtVal <= 0) continue;
                const method = String(d.method || 'bKash').trim();
                combined.push({
                    id: `wd_${doc.id}`,
                    type: 'withdraw',
                    asset: method,
                    label: `${method} Cashout`,
                    orderRef: String(d.trxId || doc.id).slice(0, 14),
                    rawUserId: String(d.userId || ''),
                    maskedUser: maskPublicUserId(d.userId),
                    amountBdt: bdtVal,
                    assetText: `${method} Payout`,
                    explorerUrl: PAYOUT_GROUP_URL,
                    verifiedOnChain: false,
                    ts: extractTxMs(d.completedAt || d.timestamp)
                });
            }
        }

        for (const doc of (sellSnap?.docs || [])) {
            const d = doc.data() || {};
            const st = String(d.status || '').toLowerCase();
            const asset = String(d.asset || 'GRAM').toUpperCase();
            if (st === 'completed' || st === 'paid' || st === 'verified') {
                const cryptoVal = Number(d.amount || 0);
                const bdtVal = roundBdt(parseFloat(d.estimatedTk || d.totalBdt || d.bdtAmount) || 0);
                if (cryptoVal <= 0 || bdtVal <= 0) continue;
                const proof = extractPublicTxExplorer(d);
                combined.push({
                    id: `sell_${doc.id}`,
                    type: 'sell',
                    asset,
                    label: `${asset} Sell Payout`,
                    orderRef: String(d.sellCode || doc.id).slice(0, 14),
                    rawUserId: String(d.userId || ''),
                    maskedUser: maskPublicUserId(d.userId),
                    gramAmount: Number(cryptoVal.toFixed(4)),
                    amountBdt: bdtVal,
                    assetText: `${Number(cryptoVal.toFixed(2))} ${asset}`,
                    ...proof,
                    ts: extractTxMs(d.timestamp)
                });
            }
        }

        for (const doc of (buySnap?.docs || [])) {
            const d = doc.data() || {};
            const st = String(d.status || '').toLowerCase();
            const asset = String(d.asset || 'GRAM').toUpperCase();
            if (st === 'completed' || st === 'paid' || st === 'verified') {
                const cryptoVal = Number(d.amount || 0);
                const bdtVal = roundBdt(parseFloat(d.totalBdt || d.bdtAmount) || 0);
                if (cryptoVal <= 0 || bdtVal <= 0) continue;
                const proof = extractPublicTxExplorer(d);
                combined.push({
                    id: `buy_${doc.id}`,
                    type: 'buy',
                    asset,
                    label: `${asset} On-Chain Payout`,
                    orderRef: String(d.orderId || d.trxId || doc.id).slice(0, 14),
                    rawUserId: String(d.userId || ''),
                    maskedUser: maskPublicUserId(d.userId),
                    gramAmount: Number(cryptoVal.toFixed(4)),
                    amountBdt: bdtVal,
                    assetText: `${Number(cryptoVal.toFixed(2))} ${asset}`,
                    ...proof,
                    ts: extractTxMs(d.timestamp)
                });
            }
        }

        // Prioritize 100% on-chain TX-verified diverse unique users first (zero repeating wallets/users for Clause 8)
        combined.sort((a, b) => {
            const aHasTx = a.txHash ? 1 : 0;
            const bHasTx = b.txHash ? 1 : 0;
            if (bHasTx !== aHasTx) return bHasTx - aHasTx;
            return (b.ts || 0) - (a.ts || 0);
        });
        const seenUsers = new Set();
        const seenWallets = new Set();
        const diverseFirst = [];
        const overflow = [];
        for (const item of combined) {
            if (isAdminTestAccount(item.rawUserId)) continue;
            const uk = item.rawUserId || item.maskedUser;
            const wk = item.maskedWallet || '';
            const cleanItem = { ...item };
            delete cleanItem.rawUserId;
            if (uk && !seenUsers.has(uk) && (!wk || !seenWallets.has(wk))) {
                seenUsers.add(uk);
                if (wk) seenWallets.add(wk);
                diverseFirst.push(cleanItem);
            } else {
                overflow.push(cleanItem);
            }
        }
        const sorted = [...diverseFirst, ...overflow].slice(0, 12);

        publicPayoutsCache = { ts: now, items: sorted };
        res.json({
            success: true,
            payoutChannelUrl: PAYOUT_GROUP_URL,
            treasuryExplorerUrl: TREASURY_EXPLORER_URL,
            payouts: sorted
        });
    } catch (e) {
        console.warn('public-payouts error:', e.message);
        res.json({
            success: true,
            payoutChannelUrl: PAYOUT_GROUP_URL,
            treasuryExplorerUrl: TREASURY_EXPLORER_URL,
            payouts: publicPayoutsCache.items || []
        });
    }
});

// 2B. Public Multi-Category Top-20 Leaderboard (Refer · Total Spend · Striker — Includes all real users + personal standing!)
let publicLeaderboardCache = {
    ts: 0,
    items: [],
    fullRanked: [],
    totalReferrers: 0,
    totalReferrals: 0,
    spendItems: [],
    fullSpendRanked: [],
    totalSpenders: 0,
    totalSpendBdt: 0,
    streakItems: [],
    fullStreakRanked: [],
    totalStrikers: 0,
    userMeta: new Map()
};
app.get('/api/miniapp/public-leaderboard', async (req, res) => {
    try {
        const now = Date.now();
        const reqUid = String(req.query?.userId || '').trim();
        const isFakeDemoUid = (u) => !u || u === '123456789' || u === '12345' || !/^\d+$/.test(u);

        const prizeForRank = (rank) => {
            if (rank === 1) return 5000;
            if (rank === 2) return 3000;
            if (rank === 3) return 2000;
            if (rank >= 4 && rank <= 20) return Number((1000 / 17).toFixed(2));
            return 0;
        };

        const buildMyStanding = (uid, fullList, metaMap) => {
            if (isFakeDemoUid(uid)) return null;
            const found = fullList.find(r => String(r.userId) === uid);
            if (found) {
                return {
                    rank: found.rank,
                    displayName: found.displayName,
                    username: found.username,
                    avatarUrl: found.avatarUrl,
                    maskedUser: found.maskedUser,
                    referralCount: found.referralCount,
                    prizeBdt: found.prizeBdt,
                    inTop20: found.rank <= 20
                };
            }
            const m = metaMap.get(uid) || {};
            return {
                rank: null,
                displayName: (m.name && m.name.length > 0) ? m.name.slice(0, 18) : `User ${maskPublicUserId(uid)}`,
                username: m.username || '',
                avatarUrl: `/api/miniapp/user-avatar/${encodeURIComponent(uid)}`,
                maskedUser: maskPublicUserId(uid),
                referralCount: 0,
                prizeBdt: 0,
                inTop20: false
            };
        };

        const buildMySpendStanding = (uid, fullList, metaMap) => {
            if (isFakeDemoUid(uid)) return null;
            const found = fullList.find(r => String(r.userId) === uid);
            if (found) {
                return {
                    rank: found.rank,
                    displayName: found.displayName,
                    username: found.username,
                    avatarUrl: found.avatarUrl,
                    maskedUser: found.maskedUser,
                    spendBdt: found.spendBdt,
                    inTop20: found.rank <= 20
                };
            }
            const m = metaMap.get(uid) || {};
            return {
                rank: null,
                displayName: (m.name && m.name.length > 0) ? m.name.slice(0, 18) : `User ${maskPublicUserId(uid)}`,
                username: m.username || '',
                avatarUrl: `/api/miniapp/user-avatar/${encodeURIComponent(uid)}`,
                maskedUser: maskPublicUserId(uid),
                spendBdt: 0,
                inTop20: false
            };
        };

        const buildMyStreakStanding = (uid, fullList, metaMap) => {
            if (isFakeDemoUid(uid)) return null;
            const found = fullList.find(r => String(r.userId) === uid);
            if (found) {
                return {
                    rank: found.rank,
                    displayName: found.displayName,
                    username: found.username,
                    avatarUrl: found.avatarUrl,
                    maskedUser: found.maskedUser,
                    currentStreak: found.currentStreak,
                    longestStreak: found.longestStreak,
                    totalClaims: found.totalClaims,
                    inTop20: found.rank <= 20
                };
            }
            const m = metaMap.get(uid) || {};
            return {
                rank: null,
                displayName: (m.name && m.name.length > 0) ? m.name.slice(0, 18) : `User ${maskPublicUserId(uid)}`,
                username: m.username || '',
                avatarUrl: `/api/miniapp/user-avatar/${encodeURIComponent(uid)}`,
                maskedUser: maskPublicUserId(uid),
                currentStreak: 0,
                longestStreak: 0,
                totalClaims: 0,
                inTop20: false
            };
        };

        if (publicLeaderboardCache.ts > 0 && (now - publicLeaderboardCache.ts < 45000)) {
            return res.json({
                success: true,
                prizePoolBdt: 11000,
                payoutChannelUrl: PAYOUT_GROUP_URL,
                treasuryExplorerUrl: TREASURY_EXPLORER_URL,
                totalReferrers: publicLeaderboardCache.totalReferrers,
                totalReferrals: publicLeaderboardCache.totalReferrals,
                leaderboard: publicLeaderboardCache.items,
                myStanding: buildMyStanding(reqUid, publicLeaderboardCache.fullRanked, publicLeaderboardCache.userMeta),
                totalSpenders: publicLeaderboardCache.totalSpenders,
                totalSpendBdt: publicLeaderboardCache.totalSpendBdt,
                spendLeaderboard: publicLeaderboardCache.spendItems,
                mySpendStanding: buildMySpendStanding(reqUid, publicLeaderboardCache.fullSpendRanked, publicLeaderboardCache.userMeta),
                totalStrikers: publicLeaderboardCache.totalStrikers,
                streakLeaderboard: publicLeaderboardCache.streakItems,
                myStreakStanding: buildMyStreakStanding(reqUid, publicLeaderboardCache.fullStreakRanked, publicLeaderboardCache.userMeta)
            });
        }

        const [usersSnap, streaksSnap, depositsSnap, sellsSnap, buysSnap] = await Promise.all([
            db.collection('users').get().catch(() => ({ docs: [] })),
            db.collection('tp_daily_streaks').get().catch(() => ({ docs: [] })),
            db.collection('deposits').get().catch(() => ({ docs: [] })),
            db.collection('miniapp_sells').get().catch(() => ({ docs: [] })),
            db.collection('miniapp_buys').get().catch(() => ({ docs: [] }))
        ]);

        // Aggregate real completed Add Money (deposits + non-wallet add_money in miniapp_buys) per user
        const addMoneyLedgerByUid = new Map();
        const seenAddMoneyDocIds = new Set();
        for (const depDoc of (depositsSnap?.docs || [])) {
            const d = depDoc.data() || {};
            const uid = String(d.userId || '').trim();
            if (!uid || isFakeDemoUid(uid)) continue;
            const st = String(d.status || '').toLowerCase();
            if (!st || st === 'completed' || st === 'verified' || st === 'approved') {
                const amt = Number(d.amount || d.totalBdt || 0);
                if (amt > 0 && !seenAddMoneyDocIds.has(depDoc.id)) {
                    seenAddMoneyDocIds.add(depDoc.id);
                    addMoneyLedgerByUid.set(uid, (addMoneyLedgerByUid.get(uid) || 0) + amt);
                }
            }
        }
        for (const buyDoc of (buysSnap?.docs || [])) {
            if (seenAddMoneyDocIds.has(buyDoc.id)) continue;
            const b = buyDoc.data() || {};
            const uid = String(b.userId || '').trim();
            if (!uid || isFakeDemoUid(uid)) continue;
            const isWalletPayment = b.paymentMethod === 'In-App Balance' || b.paidWithWallet === true || b.paidFromBalance === true || b.paymentMethod === 'wallet';
            const st = String(b.status || '').toLowerCase();
            if (!isWalletPayment && (st === 'completed' || st === 'verified' || b.type === 'add_money')) {
                const amt = Number(b.totalBdt || b.amount || 0);
                if (amt > 0) {
                    seenAddMoneyDocIds.add(buyDoc.id);
                    addMoneyLedgerByUid.set(uid, (addMoneyLedgerByUid.get(uid) || 0) + amt);
                }
            }
        }

        // Aggregate real completed Crypto Deposit (formerly Sell) from miniapp_sells per user
        const sellDepositLedgerByUid = new Map();
        for (const sDoc of (sellsSnap?.docs || [])) {
            const s = sDoc.data() || {};
            const uid = String(s.userId || '').trim();
            if (!uid || isFakeDemoUid(uid)) continue;
            const st = String(s.status || '').toLowerCase();
            if (st === 'completed' || st === 'verified' || st === 'approved') {
                const amt = Number(s.actualTk || s.estimatedTk || s.amountBdt || s.amount || 0);
                if (amt > 0) {
                    sellDepositLedgerByUid.set(uid, (sellDepositLedgerByUid.get(uid) || 0) + amt);
                }
            }
        }

        const refCounts = new Map();
        const spendTotals = new Map();
        const userMeta = new Map();

        for (const doc of (usersSnap?.docs || [])) {
            const uid = String(doc.id || '').trim();
            const d = doc.data() || {};
            if (isFakeDemoUid(uid)) continue;
            const master = (allUsersMasterData && allUsersMasterData[uid]) || {};

            // Real Total Spend = Crypto Deposit (formerly Sell) + Add Money (highest of doc counter, master cache, or ledger sum)
            const realCryptoDepositBdt = Math.max(
                Number(d.totalCryptoSellBdt || 0) || 0,
                Number(master.totalCryptoSellBdt || 0) || 0,
                Number(sellDepositLedgerByUid.get(uid) || 0) || 0
            );
            const realAddMoneyBdt = Math.max(
                Number(d.totalAddMoneyBdt || 0) || 0,
                Number(master.totalAddMoneyBdt || 0) || 0,
                Number(addMoneyLedgerByUid.get(uid) || 0) || 0
            );
            const totalUserSpend = Math.round((realCryptoDepositBdt + realAddMoneyBdt) * 100) / 100;

            userMeta.set(uid, {
                name: String(d.firstName || d.name || d.username || '').trim(),
                username: String(d.username || '').replace(/^@/, '').trim(),
                mbsId: String(d.mbsId || '').trim(),
                storedRefs: Number(d.referralCount || d.totalReferrals || d.referrals || 0) || 0
            });
            if (totalUserSpend > 0) {
                spendTotals.set(uid, totalUserSpend);
            }
            const referrer = String(d.referredBy || d.referrerId || d.invitedBy || '').trim();
            if (referrer && referrer !== uid && !isFakeDemoUid(referrer)) {
                refCounts.set(referrer, (refCounts.get(referrer) || 0) + 1);
            }
        }

        // Merge counted referrals + stored referral counters (highest value wins) — includes owner/admin real referrals too!
        for (const [uid, meta] of userMeta.entries()) {
            const counted = refCounts.get(uid) || 0;
            const best = Math.max(counted, meta.storedRefs);
            if (best > 0) refCounts.set(uid, best);
        }

        // 1. REFERRAL RANKING
        let totalReferrals = 0;
        const fullRanked = Array.from(refCounts.entries())
            .filter(([uid, count]) => count > 0 && !isFakeDemoUid(uid))
            .map(([uid, count]) => {
                totalReferrals += count;
                const meta = userMeta.get(uid) || {};
                const cleanName = meta.name && meta.name.length > 0
                    ? meta.name.slice(0, 18)
                    : `User ${maskPublicUserId(uid)}`;
                return {
                    userId: uid,
                    displayName: cleanName,
                    username: meta.username || '',
                    avatarUrl: `/api/miniapp/user-avatar/${encodeURIComponent(uid)}`,
                    maskedUser: maskPublicUserId(uid),
                    mbsId: meta.mbsId || '',
                    referralCount: count
                };
            })
            .sort((a, b) => b.referralCount - a.referralCount)
            .map((item, idx) => {
                const rank = idx + 1;
                return {
                    userId: item.userId,
                    rank,
                    displayName: item.displayName,
                    username: item.username,
                    avatarUrl: item.avatarUrl,
                    maskedUser: item.maskedUser,
                    mbsId: item.mbsId,
                    referralCount: item.referralCount,
                    prizeBdt: prizeForRank(rank)
                };
            });

        // 2. TOTAL SPEND RANKING
        let totalSpendBdt = 0;
        const fullSpendRanked = Array.from(spendTotals.entries())
            .filter(([uid, amt]) => amt > 0 && !isFakeDemoUid(uid))
            .map(([uid, amt]) => {
                totalSpendBdt += amt;
                const meta = userMeta.get(uid) || {};
                const cleanName = meta.name && meta.name.length > 0
                    ? meta.name.slice(0, 18)
                    : `User ${maskPublicUserId(uid)}`;
                return {
                    userId: uid,
                    displayName: cleanName,
                    username: meta.username || '',
                    avatarUrl: `/api/miniapp/user-avatar/${encodeURIComponent(uid)}`,
                    maskedUser: maskPublicUserId(uid),
                    mbsId: meta.mbsId || '',
                    spendBdt: Math.round(amt * 100) / 100
                };
            })
            .sort((a, b) => b.spendBdt - a.spendBdt)
            .map((item, idx) => ({
                ...item,
                rank: idx + 1
            }));
        totalSpendBdt = Math.round(totalSpendBdt * 100) / 100;

        // 3. STRIKER (STREAK) RANKING (UTC+6 Bangladesh Time Live Check)
        const bdOffsetMs = 6 * 60 * 60 * 1000;
        const bdNow = new Date(now + bdOffsetMs);
        const bdTodayKey = `${bdNow.getUTCFullYear()}-${String(bdNow.getUTCMonth() + 1).padStart(2, '0')}-${String(bdNow.getUTCDate()).padStart(2, '0')}`;
        const bdYest = new Date(now + bdOffsetMs - 24 * 60 * 60 * 1000);
        const bdYestKey = `${bdYest.getUTCFullYear()}-${String(bdYest.getUTCMonth() + 1).padStart(2, '0')}-${String(bdYest.getUTCDate()).padStart(2, '0')}`;

        const rawStrikers = [];
        for (const sDoc of (streaksSnap?.docs || [])) {
            const uid = String(sDoc.id || '').trim();
            if (isFakeDemoUid(uid)) continue;
            const sd = sDoc.data() || {};
            const lastDate = String(sd.lastClaimDate || '');
            const isAlive = lastDate === bdTodayKey || lastDate === bdYestKey;
            const liveStreak = isAlive ? Math.max(0, Number(sd.currentStreak || 0)) : 0;
            const bestStreak = Math.max(liveStreak, Number(sd.longestStreak || 0));
            const totalClaims = Math.max(liveStreak, Number(sd.totalClaims || 0));
            if (liveStreak <= 0 && bestStreak <= 0 && totalClaims <= 0) continue;

            const meta = userMeta.get(uid) || {};
            const cleanName = meta.name && meta.name.length > 0
                ? meta.name.slice(0, 18)
                : `User ${maskPublicUserId(uid)}`;

            rawStrikers.push({
                userId: uid,
                displayName: cleanName,
                username: meta.username || '',
                avatarUrl: `/api/miniapp/user-avatar/${encodeURIComponent(uid)}`,
                maskedUser: maskPublicUserId(uid),
                mbsId: meta.mbsId || '',
                currentStreak: liveStreak,
                longestStreak: bestStreak,
                totalClaims
            });
        }
        const fullStreakRanked = rawStrikers
            .sort((a, b) => {
                if (b.currentStreak !== a.currentStreak) return b.currentStreak - a.currentStreak;
                if (b.longestStreak !== a.longestStreak) return b.longestStreak - a.longestStreak;
                return b.totalClaims - a.totalClaims;
            })
            .map((item, idx) => ({
                ...item,
                rank: idx + 1
            }));

        const top20 = fullRanked.slice(0, 20).map(({ userId: _omit, ...pub }) => pub);
        const top20Spend = fullSpendRanked.slice(0, 20).map(({ userId: _omit, ...pub }) => pub);
        const top20Streak = fullStreakRanked.slice(0, 20).map(({ userId: _omit, ...pub }) => pub);

        publicLeaderboardCache = {
            ts: now,
            items: top20,
            fullRanked,
            totalReferrers: refCounts.size,
            totalReferrals,
            spendItems: top20Spend,
            fullSpendRanked,
            totalSpenders: fullSpendRanked.length,
            totalSpendBdt,
            streakItems: top20Streak,
            fullStreakRanked,
            totalStrikers: fullStreakRanked.length,
            userMeta
        };
        res.json({
            success: true,
            prizePoolBdt: 11000,
            payoutChannelUrl: PAYOUT_GROUP_URL,
            treasuryExplorerUrl: TREASURY_EXPLORER_URL,
            totalReferrers: refCounts.size,
            totalReferrals,
            leaderboard: top20,
            myStanding: buildMyStanding(reqUid, fullRanked, userMeta),
            totalSpenders: fullSpendRanked.length,
            totalSpendBdt,
            spendLeaderboard: top20Spend,
            mySpendStanding: buildMySpendStanding(reqUid, fullSpendRanked, userMeta),
            totalStrikers: fullStreakRanked.length,
            streakLeaderboard: top20Streak,
            myStreakStanding: buildMyStreakStanding(reqUid, fullStreakRanked, userMeta)
        });
    } catch (e) {
        console.warn('public-leaderboard error:', e.message);
        res.json({
            success: true,
            prizePoolBdt: 11000,
            payoutChannelUrl: PAYOUT_GROUP_URL,
            treasuryExplorerUrl: TREASURY_EXPLORER_URL,
            totalReferrers: publicLeaderboardCache.totalReferrers,
            totalReferrals: publicLeaderboardCache.totalReferrals,
            leaderboard: publicLeaderboardCache.items || [],
            myStanding: null,
            totalSpenders: publicLeaderboardCache.totalSpenders || 0,
            totalSpendBdt: publicLeaderboardCache.totalSpendBdt || 0,
            spendLeaderboard: publicLeaderboardCache.spendItems || [],
            mySpendStanding: null,
            totalStrikers: publicLeaderboardCache.totalStrikers || 0,
            streakLeaderboard: publicLeaderboardCache.streakItems || [],
            myStreakStanding: null
        });
    }
});

// 3. Voluntary AdsGram Rewarded Ad Credit Endpoint (Zero-Trust Verified, Rate-Limited & Mutex-Locked)
app.post('/api/miniapp/adsgram-reward', async (req, res) => {
    const strUid = String(req.body?.userId || '').trim();
    if (!strUid || strUid === '123456789' || !/^\d+$/.test(strUid)) {
        return res.status(400).json({ success: false, error: 'Invalid user ID' });
    }
    if (!checkRateLimit(`adsgram_rew_${strUid}`, 12, 60000)) {
        return res.status(429).json({ success: false, error: 'খুব বেশি রিকোয়েস্ট পাঠানো হয়েছে। দয়া করে একটু অপেক্ষা করুন।' });
    }
    if (!verifyRequestCallerIdentity(req, strUid)) {
        return res.status(403).json({ success: false, error: 'Identity verification failed' });
    }
    if (!acquireUserFinancialLock(strUid, 10000)) {
        return res.status(429).json({ success: false, error: 'আগের রিওয়ার্ড প্রক্রিয়াধীন আছে। ২ সেকেন্ড পর আবার চেষ্টা করুন।' });
    }
    try {
        const activeCheck = await checkUserAccountActive(strUid);
        if (!activeCheck.ok) {
            return res.status(403).json({ success: false, error: activeCheck.error });
        }

        const cfg = await getOrInitSpinEventConfig(false);
        const blockId = String(cfg?.adsgramBlockId || '').trim();
        const rewardBdt = Number.isFinite(Number(cfg?.adsgramRewardBdt)) && Number(cfg?.adsgramRewardBdt) > 0 ? roundBdt(Number(cfg.adsgramRewardBdt)) : ADSGRAM_REWARD_BDT;
        const dailyLimit = Number.isFinite(Number(cfg?.adsgramDailyLimit)) && Number(cfg?.adsgramDailyLimit) > 0 ? Math.floor(Number(cfg.adsgramDailyLimit)) : ADSGRAM_DAILY_LIMIT;
        if (!blockId) {
            return res.status(400).json({ success: false, error: 'AdsGram is currently being configured' });
        }

        const userRef = db.collection('users').doc(strUid);
        const todayStr = new Date().toISOString().slice(0, 10);
        const now = Date.now();

        const txResult = await db.runTransaction(async (transaction) => {
            const doc = await transaction.get(userRef);
            const uData = doc.exists ? (doc.data() || {}) : {};
            const lastTs = Number(uData.lastAdsgramRewardAt || 0);
            const cycleElapsed = lastTs > 0 ? (now - lastTs) : ADSGRAM_CYCLE_MS + 1;
            const todayCount = (lastTs > 0 && cycleElapsed < ADSGRAM_CYCLE_MS)
                ? Number(uData.adsgramDailyCount || 0)
                : 0;

            if (todayCount >= dailyLimit) {
                const waitH = Math.floor((ADSGRAM_CYCLE_MS - cycleElapsed) / 3600000);
                const waitM = Math.ceil(((ADSGRAM_CYCLE_MS - cycleElapsed) % 3600000) / 60000);
                return { ok: false, error: `এই ৮ ঘণ্টার সর্বোচ্চ ${dailyLimit}টি অ্যাড দেখা শেষ! ${waitH}ঘ ${waitM}মি পর আবার দেখতে পারবেন।` };
            }
            if (lastTs > 0 && cycleElapsed < ADSGRAM_COOLDOWN_MS) {
                const waitSec = Math.ceil((ADSGRAM_COOLDOWN_MS - cycleElapsed) / 1000);
                return { ok: false, error: `অনুগ্রহ করে ${waitSec} সেকেন্ড পর আবার চেষ্টা করুন।` };
            }

            const prevBal = Number(uData.balance || 0);
            const newBal = roundBdt(prevBal + rewardBdt);
            const newCount = todayCount + 1;

            transaction.set(userRef, {
                balance: newBal,
                totalSpinWonBdt: roundBdt(Number(uData.totalSpinWonBdt || 0) + rewardBdt),
                totalAdsgramEarnedBdt: roundBdt(Number(uData.totalAdsgramEarnedBdt || 0) + rewardBdt),
                adsgramTotalViews: Number(uData.adsgramTotalViews || 0) + 1,
                adsgramDailyDate: todayStr,
                adsgramDailyCount: newCount,
                lastAdsgramRewardAt: now
            }, { merge: true });

            return {
                ok: true,
                newBalance: newBal,
                todayCount: newCount,
                remainingToday: Math.max(0, dailyLimit - newCount),
                resetRemainingSec: newCount >= dailyLimit ? Math.ceil(ADSGRAM_CYCLE_MS / 1000) : 0
            };
        });

        if (!txResult.ok) {
            return res.status(429).json({ success: false, error: txResult.error });
        }

        // Sync in-memory master cache + increment global counter silently
        saveUserMasterData(strUid, {
            balance: txResult.newBalance,
            adsgramDailyDate: todayStr,
            adsgramDailyCount: txResult.todayCount,
            lastAdsgramRewardAt: now
        });
        db.collection('config').doc('spin_event').set({
            totalGlobalAdsWatched: FieldValue.increment(1)
        }, { merge: true }).catch(() => {});

        res.json({
            success: true,
            rewardBdt,
            newBalance: txResult.newBalance,
            todayCount: txResult.todayCount,
            remainingToday: txResult.remainingToday
        });
    } catch (e) {
        console.error('adsgram-reward error:', e.message);
        res.status(500).json({ success: false, error: 'Reward could not be credited right now.' });
    } finally {
        releaseUserFinancialLock(strUid);
    }
});

// ==================== DYNAMIC TASKS CENTER & TELEGRAM JOIN VERIFICATION API ====================
const VALID_TASK_TYPES = ['channel', 'group', 'bot', 'website', 'app'];
let promoTasksCache = { ts: 0, items: [] };

function invalidatePromoTasksCache() {
    promoTasksCache = { ts: 0, items: [] };
}

function extractTelegramChatId(url, explicitChatId) {
    const rawChat = String(explicitChatId || '').trim();
    if (rawChat) {
        if (/^-?\d+$/.test(rawChat)) return rawChat;
        if (rawChat.startsWith('@')) return rawChat;
        if (/^[a-zA-Z0-9_]{4,}$/.test(rawChat)) return `@${rawChat}`;
        // Handle if admin pasted a t.me link into chatId box
        const mChat = rawChat.match(/(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([a-zA-Z0-9_]{4,})/i);
        if (mChat && mChat[1] && !mChat[1].startsWith('+') && mChat[1].toLowerCase() !== 'joinchat') {
            return `@${mChat[1]}`;
        }
    }
    const rawUrl = String(url || '').trim();
    const m = rawUrl.match(/(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([a-zA-Z0-9_]{4,})(?:\/|\?|$)/i);
    if (m && m[1] && !m[1].startsWith('+') && m[1].toLowerCase() !== 'joinchat') {
        return `@${m[1]}`;
    }
    return '';
}

async function loadAllPromoTasks(forceFresh = false) {
    const now = Date.now();
    if (!forceFresh && promoTasksCache.ts > 0 && (now - promoTasksCache.ts < 30000)) {
        return promoTasksCache.items;
    }
    const snap = await db.collection('promo_tasks').get().catch(() => ({ docs: [] }));
    const list = (snap?.docs || []).map(doc => {
        const d = doc.data() || {};
        return {
            id: doc.id,
            title: String(d.title || '').trim(),
            description: String(d.description || '').trim(),
            type: VALID_TASK_TYPES.includes(d.type) ? d.type : 'channel',
            url: String(d.url || '').trim(),
            chatId: String(d.chatId || '').trim(),
            rewardBdt: roundBdt(parseFloat(d.rewardBdt) || 0),
            active: d.active !== false,
            completedCount: Number(d.completedCount || 0),
            order: Number(d.order || 0),
            createdAt: extractTxMs(d.createdAt) || Date.now()
        };
    }).sort((a, b) => (a.order - b.order) || (b.createdAt - a.createdAt));

    promoTasksCache = { ts: now, items: list };
    return list;
}

// Cached Telegram Channel / Group Avatar Proxy for MiniApp Tasks
const channelPhotoCache = new Map();
const channelPhotoInflight = new Map();
function detectImageMimeType(buf, headerCt = '') {
    const cleanCt = String(headerCt || '').split(';')[0].trim().toLowerCase();
    if (cleanCt.startsWith('image/')) return cleanCt;
    if (buf && buf.length >= 12) {
        if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) return 'image/png';
        if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return 'image/gif';
        if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
            buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50) return 'image/webp';
    }
    return 'image/jpeg';
}

function makeChannelPhotoEntry(buf, contentType) {
    const dataUrl = (buf && buf.length > 100 && buf.length <= 45000)
        ? `data:${contentType};base64,${buf.toString('base64')}`
        : '';
    return { buf, contentType, dataUrl, ts: Date.now() };
}

async function fetchAndCacheChannelPhoto(rawRef) {
    const clean = String(rawRef || '').trim();
    if (!clean || !/^@?[A-Za-z0-9_]{3,64}$|^-100\d{5,20}$/.test(clean)) return null;
    const chatTarget = clean.startsWith('-100') ? clean : (clean.startsWith('@') ? clean : `@${clean}`);
    const cacheKey = chatTarget.toLowerCase();
    const cached = channelPhotoCache.get(cacheKey);
    if (cached && (Date.now() - cached.ts < 86400000)) {
        return cached.buf ? cached : null;
    }

    if (channelPhotoInflight.has(cacheKey)) {
        return channelPhotoInflight.get(cacheKey);
    }

    const workPromise = (async () => {
        try {
            const chatInfo = await bot.getChat(chatTarget);
            // Prefer small_file_id (160x160, ~6-12KB) so task logos inline cleanly & render in 0ms
            const fileId = chatInfo?.photo?.small_file_id || chatInfo?.photo?.big_file_id;
            if (fileId) {
                const fileLink = await bot.getFileLink(fileId);
                const imgRes = await axios.get(fileLink, { responseType: 'arraybuffer', timeout: 8000 });
                const buf = Buffer.from(imgRes.data);
                if (buf.length > 100) {
                    const contentType = detectImageMimeType(buf, imgRes.headers['content-type']);
                    const entry = makeChannelPhotoEntry(buf, contentType);
                    channelPhotoCache.set(cacheKey, entry);
                    return entry;
                }
            }
        } catch (_) {}

        // Fallback to public t.me userpic for public channel usernames
        if (!chatTarget.startsWith('-100')) {
            const handle = chatTarget.replace(/^@/, '');
            try {
                const picRes = await axios.get(`https://t.me/i/userpic/160/${encodeURIComponent(handle)}.jpg`, {
                    responseType: 'arraybuffer',
                    timeout: 6000
                });
                const buf = Buffer.from(picRes.data);
                if (buf.length > 200) {
                    const contentType = detectImageMimeType(buf, picRes.headers['content-type']);
                    const entry = makeChannelPhotoEntry(buf, contentType);
                    channelPhotoCache.set(cacheKey, entry);
                    return entry;
                }
            } catch (_) {}
        }

        channelPhotoCache.set(cacheKey, { buf: null, dataUrl: '', ts: Date.now() - 86400000 + 300000 }); // retry after 5 min on failure
        return null;
    })().finally(() => {
        channelPhotoInflight.delete(cacheKey);
    });

    channelPhotoInflight.set(cacheKey, workPromise);
    return workPromise;
}

// One-time idempotent task swap: Replace "Maruf Tech" with new "Crypto Hunter" (@CryptoHunnt) + pre-warm logos
setTimeout(async () => {
    try {
        const migRef = db.collection('settings').doc('replace_maruf_tech_with_crypto_hunter_v1');
        const migSnap = await migRef.get().catch(() => null);
        if (!migSnap || !migSnap.exists || !migSnap.data()?.done) {
            const snap = await db.collection('promo_tasks').get().catch(() => ({ docs: [] }));
            let inheritedOrder = 2;
            let inheritedReward = 1;
            let hasCryptoHunter = false;
            for (const doc of (snap?.docs || [])) {
                const d = doc.data() || {};
                const titleStr = String(d.title || '');
                const urlStr = String(d.url || '');
                if (/cryptohunnt/i.test(urlStr) || /crypto\s*hunter/i.test(titleStr)) {
                    hasCryptoHunter = true;
                }
                if (/maruf\s*tech/i.test(titleStr) || /maruf[_-]?tech/i.test(urlStr)) {
                    if (Number(d.order)) inheritedOrder = Number(d.order);
                    if (Number(d.rewardBdt) > 0) inheritedReward = roundBdt(Number(d.rewardBdt));
                    await db.collection('promo_tasks').doc(doc.id).delete().catch(() => {});
                }
            }
            if (!hasCryptoHunter) {
                await db.collection('promo_tasks').doc('task_crypto_hunter').set({
                    title: 'Crypto Hunter',
                    description: 'Join Crypto Hunter channel for daily crypto updates',
                    type: 'channel',
                    url: 'https://t.me/CryptoHunnt',
                    chatId: '@CryptoHunnt',
                    rewardBdt: inheritedReward,
                    active: true,
                    completedCount: 0,
                    order: inheritedOrder,
                    createdAt: FieldValue.serverTimestamp(),
                    updatedAt: Date.now()
                }, { merge: true });
            }
            promoTasksCache = { ts: 0, items: [] };
            await migRef.set({ done: true, at: Date.now() }).catch(() => {});
            console.log('[Tasks] ✅ Replaced Maruf Tech task with Crypto Hunter (@CryptoHunnt).');
        }

        const tasks = await loadAllPromoTasks(true);
        const refs = tasks
            .filter(t => t.active && (t.type === 'channel' || t.type === 'group'))
            .map(t => extractTelegramChatId(t.url, t.chatId))
            .filter(Boolean);
        await Promise.all(refs.map(r => fetchAndCacheChannelPhoto(r).catch(() => null)));
    } catch (_) {}
}, 4500);

app.get('/api/miniapp/channel-photo/:chatRef', async (req, res) => {
    try {
        const rawRef = decodeURIComponent(String(req.params.chatRef || '')).trim();
        if (!rawRef || !/^@?[A-Za-z0-9_]{3,64}$|^-100\d{5,20}$/.test(rawRef)) {
            return res.status(400).end();
        }
        const entry = await fetchAndCacheChannelPhoto(rawRef);
        if (!entry || !entry.buf) {
            return res.status(404).end();
        }
        res.setHeader('Content-Type', entry.contentType || 'image/jpeg');
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
        return res.send(entry.buf);
    } catch (e) {
        return res.status(404).end();
    }
});

// MiniApp: Fetch active tasks + user completion status (with inline 0ms channel logos!)
app.get('/api/miniapp/tasks/:userId', async (req, res) => {
    try {
        const strUid = String(req.params.userId || '').trim();
        const allTasks = await loadAllPromoTasks(false);
        const activeTasks = allTasks.filter(t => t.active);

        let completedIds = [];
        let totalTasksEarnedBdt = 0;

        if (strUid && strUid !== '123456789' && /^\d+$/.test(strUid) && verifyRequestCallerIdentity(req, strUid)) {
            let uData = allUsersMasterData[strUid] || null;
            if (!uData || !Array.isArray(uData.completedTaskIds)) {
                const uDoc = await db.collection('users').doc(strUid).get().catch(() => null);
                if (uDoc?.exists) uData = uDoc.data() || {};
            }
            if (uData) {
                completedIds = Array.isArray(uData.completedTaskIds) ? uData.completedTaskIds : [];
                totalTasksEarnedBdt = roundBdt(parseFloat(uData.totalTasksEarnedBdt) || 0);
            }
        }

        const completedSet = new Set(completedIds);
        const enriched = await Promise.all(activeTasks.map(async (task, idx) => {
            const chatTarget = (task.type === 'channel' || task.type === 'group') ? extractTelegramChatId(task.url, task.chatId) : '';
            const cleanRef = chatTarget ? chatTarget.replace(/^@/, '') : '';
            let channelPhotoDataUrl = '';
            if (cleanRef && idx < 15) {
                try {
                    const photoEntry = await Promise.race([
                        fetchAndCacheChannelPhoto(cleanRef),
                        new Promise(r => setTimeout(() => r(null), 2200))
                    ]);
                    if (photoEntry && photoEntry.dataUrl) {
                        channelPhotoDataUrl = photoEntry.dataUrl;
                    }
                } catch (_) {}
            }
            return {
                id: task.id,
                title: task.title,
                description: task.description,
                type: task.type,
                url: task.url,
                chatId: task.chatId,
                channelPhotoUrl: cleanRef ? `/api/miniapp/channel-photo/${encodeURIComponent(cleanRef)}` : '',
                channelPhotoDataUrl,
                rewardBdt: task.rewardBdt,
                completedCount: task.completedCount,
                requiresJoinCheck: task.type === 'channel' || task.type === 'group',
                completed: completedSet.has(task.id)
            };
        }));

        res.json({
            success: true,
            tasks: enriched,
            completedIds,
            totalTasksEarnedBdt
        });
    } catch (e) {
        console.warn('miniapp/tasks error:', e.message);
        res.json({ success: true, tasks: [], completedIds: [], totalTasksEarnedBdt: 0 });
    }
});

// MiniApp: Claim Task Reward (Real-time Telegram Channel/Group membership check + Atomic Mutex-Locked Credit)
app.post('/api/miniapp/tasks/claim', async (req, res) => {
    const strUid = String(req.body?.userId || '').trim();
    const taskId = String(req.body?.taskId || '').trim();
    if (!strUid || strUid === '123456789' || !/^\d+$/.test(strUid)) {
        return res.status(400).json({ success: false, error: 'অবৈধ ইউজার আইডি।' });
    }
    if (!taskId) {
        return res.status(400).json({ success: false, error: 'টাস্ক আইডি পাওয়া যায়নি।' });
    }
    if (!checkRateLimit(`task_claim_${strUid}`, 15, 60000)) {
        return res.status(429).json({ success: false, error: 'খুব বেশি রিকোয়েস্ট পাঠানো হয়েছে। দয়া করে একটু অপেক্ষা করুন।' });
    }
    if (!verifyRequestCallerIdentity(req, strUid)) {
        return res.status(403).json({ success: false, error: 'অননুমোদিত রিকোয়েস্ট (Identity verification failed)।' });
    }
    if (ncIntelInstance && typeof ncIntelInstance.getUserTaskCooldown === 'function') {
        const cool = ncIntelInstance.getUserTaskCooldown(strUid);
        if (cool && cool.blocked) {
            const minsLeft = Math.max(1, Number(cool.remainingMin || 1));
            return res.status(429).json({
                success: false,
                taskCooldownUntil: cool.until,
                error: `অতিরিক্ত ফেইক টাস্ক ক্লেইমের চেষ্টা শনাক্ত হয়েছে। আপনার টাস্ক ${minsLeft} মিনিটের জন্য সাময়িকভাবে বন্ধ রাখা হয়েছে।`
            });
        }
    }
    if (!acquireUserFinancialLock(strUid, 12000)) {
        return res.status(429).json({ success: false, error: 'আপনার আগের ক্লেইম প্রক্রিয়াধীন আছে। ২ সেকেন্ড পর আবার চেষ্টা করুন।' });
    }
    try {
        // Fast cached task lookup (avoids extra DB round-trip before verification)
        let task = (Array.isArray(promoTasksCache.items) && promoTasksCache.items.length > 0)
            ? promoTasksCache.items.find(t => t && t.id === taskId)
            : null;
        if (!task) {
            const taskDoc = await db.collection('promo_tasks').doc(taskId).get().catch(() => null);
            if (taskDoc && taskDoc.exists) {
                task = { id: taskDoc.id, ...(taskDoc.data() || {}) };
            }
        }
        if (!task) {
            return res.status(404).json({ success: false, error: 'টাস্কটি আর চালু নেই বা মুছে ফেলা হয়েছে।' });
        }
        if (task.active === false) {
            return res.status(400).json({ success: false, error: 'এই টাস্কটি বর্তমানে বন্ধ আছে।' });
        }

        // Run account-active check and Telegram membership check IN PARALLEL for instant Claim response
        const needsTgCheck = (task.type === 'channel' || task.type === 'group');
        const chatTarget = needsTgCheck ? extractTelegramChatId(task.url, task.chatId) : '';
        if (needsTgCheck && !chatTarget) {
            return res.status(400).json({
                success: false,
                notJoined: true,
                error: 'এই চ্যানেল/গ্রুপের ভেরিফিকেশন আইডি কনফিগার করা হয়নি। অনুগ্রহ করে অ্যাডমিনকে জানান।'
            });
        }

        // Bulletproof Telegram membership verification (handles numeric chat ID fallback, 850ms DC sync retry, and inaccessible member-list fallback)
        const checkTaskChatMembership = async (target, numericUid) => {
            const isActiveStatus = (info) => {
                const st = String(info?.status || '').toLowerCase();
                return ['creator', 'administrator', 'member'].includes(st) || (st === 'restricted' && info?.is_member === true);
            };
            const attemptCheck = async (chatRef) => {
                const info = await bot.getChatMember(chatRef, numericUid);
                if (isActiveStatus(info)) return { ok: true, joined: true };
                // Brief retry in case user just tapped Join <1s ago and Telegram DC is syncing
                await new Promise(r => setTimeout(r, 850));
                const infoRetry = await bot.getChatMember(chatRef, numericUid);
                return { ok: true, joined: isActiveStatus(infoRetry) };
            };
            try {
                return await attemptCheck(target);
            } catch (err1) {
                const msg1 = String(err1?.message || err1?.response?.body?.description || '').toLowerCase();
                // Try resolving numeric chat_id via getChat first if @username failed
                if (String(target).startsWith('@')) {
                    try {
                        const chatMeta = await bot.getChat(target);
                        if (chatMeta && chatMeta.id) {
                            return await attemptCheck(chatMeta.id);
                        }
                    } catch (_) {}
                }
                // Fail-closed for kicked / not a member / chat not found!
                // Only fall back gracefully when the bot specifically lacks member-list visibility on a valid public partner channel
                if (
                    msg1.includes('inaccessible') ||
                    msg1.includes('not enough rights')
                ) {
                    console.warn(`Task join check fallback (${target}, user ${numericUid}):`, msg1);
                    return { ok: true, joined: true, fallback: true };
                }
                console.warn(`Task join check error (${target}, user ${numericUid}):`, msg1);
                return { ok: false, joined: false, err: err1 };
            }
        };

        const [activeCheck, tgResult] = await Promise.all([
            checkUserAccountActive(strUid),
            needsTgCheck
                ? checkTaskChatMembership(chatTarget, Number(strUid))
                : Promise.resolve({ ok: true, joined: true, skipped: true })
        ]);

        if (!activeCheck.ok) {
            return res.status(403).json({ success: false, error: activeCheck.error });
        }

        if (needsTgCheck && !tgResult.joined) {
            if (ncIntelInstance && typeof ncIntelInstance.recordTaskClaimOutcome === 'function') {
                ncIntelInstance.recordTaskClaimOutcome(strUid, { success: false, reason: 'not_joined' }).catch(() => {});
            }
            return res.status(400).json({
                success: false,
                notJoined: true,
                error: task.type === 'channel'
                    ? 'আপনি এখনো এই চ্যানেলে জয়েন করেননি! আগে চ্যানেলে জয়েন করুন, তারপর আবার Claim চাপুন।'
                    : 'আপনি এখনো এই গ্রুপে জয়েন করেননি! আগে গ্রুপে জয়েন করুন, তারপর আবার Claim চাপুন।'
            });
        }

        const rewardBdt = roundBdt(parseFloat(task.rewardBdt) || 0);
        const userRef = db.collection('users').doc(strUid);

        const txRes = await db.runTransaction(async (transaction) => {
            const uDoc = await transaction.get(userRef);
            const uData = uDoc.exists ? (uDoc.data() || {}) : {};
            const completed = Array.isArray(uData.completedTaskIds) ? [...uData.completedTaskIds] : [];
            if (completed.includes(taskId)) {
                return { ok: false, alreadyClaimed: true, error: 'আপনি এই টাস্কের রিওয়ার্ড ইতিমধ্যেই ক্লেইম করেছেন!' };
            }
            completed.push(taskId);
            const prevBal = Number(uData.balance || 0);
            const newBal = roundBdt(prevBal + rewardBdt);

            transaction.set(userRef, {
                balance: newBal,
                completedTaskIds: completed,
                totalSpinWonBdt: roundBdt(Number(uData.totalSpinWonBdt || 0) + rewardBdt),
                totalTasksEarnedBdt: roundBdt(Number(uData.totalTasksEarnedBdt || 0) + rewardBdt),
                lastTaskClaimAt: Date.now()
            }, { merge: true });

            return { ok: true, newBalance: newBal, completedTaskIds: completed };
        });

        if (!txRes.ok) {
            return res.status(400).json({ success: false, alreadyClaimed: Boolean(txRes.alreadyClaimed), error: txRes.error });
        }

        // Increment task completion counter & sync memory caches
        db.collection('promo_tasks').doc(taskId).set({
            completedCount: FieldValue.increment(1)
        }, { merge: true }).catch(() => {});
        invalidatePromoTasksCache();

        saveUserMasterData(strUid, {
            balance: txRes.newBalance,
            completedTaskIds: txRes.completedTaskIds
        });
        if (ncIntelInstance && typeof ncIntelInstance.recordTaskClaimOutcome === 'function') {
            ncIntelInstance.recordTaskClaimOutcome(strUid, { success: true }).catch(() => {});
        }

        res.json({
            success: true,
            taskId,
            rewardBdt,
            newBalance: txRes.newBalance
        });
    } catch (e) {
        console.error('miniapp/tasks/claim error:', e.message);
        res.status(500).json({ success: false, error: 'টাস্ক ক্লেইম করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।' });
    } finally {
        releaseUserFinancialLock(strUid);
    }
});

// Admin Panel: List All Tasks + AdsGram Settings
app.get('/api/admin/tasks', requireAdminAuth, async (req, res) => {
    try {
        const [tasks, adsCfg] = await Promise.all([
            loadAllPromoTasks(true),
            getOrInitSpinEventConfig(true)
        ]);
        res.json({
            success: true,
            tasks,
            adsgram: {
                adsgramBlockId: String(adsCfg?.adsgramBlockId || '').trim(),
                adsgramRewardBdt: Number(adsCfg?.adsgramRewardBdt ?? ADSGRAM_REWARD_BDT),
                adsgramDailyLimit: Number(adsCfg?.adsgramDailyLimit ?? ADSGRAM_DAILY_LIMIT),
                totalGlobalAdsWatched: Number(adsCfg?.totalGlobalAdsWatched || 0)
            }
        });
    } catch (e) {
        console.error('admin/tasks GET error:', e.message);
        res.status(500).json({ success: false, error: e.message });
    }
});

// Admin Panel: Create New Task
app.post('/api/admin/tasks', requireAdminAuth, async (req, res) => {
    try {
        const title = String(req.body?.title || '').trim();
        const description = String(req.body?.description || '').trim();
        const type = String(req.body?.type || 'channel').trim().toLowerCase();
        const url = String(req.body?.url || '').trim();
        const rewardBdt = roundBdt(parseFloat(req.body?.rewardBdt) || 0);
        const explicitChatId = String(req.body?.chatId || '').trim();

        if (!title) return res.status(400).json({ success: false, error: 'Task title is required.' });
        if (!VALID_TASK_TYPES.includes(type)) return res.status(400).json({ success: false, error: 'Invalid task type.' });
        if (!url || !/^https?:\/\//i.test(url)) return res.status(400).json({ success: false, error: 'Valid URL starting with https:// is required.' });
        if (rewardBdt < 0 || rewardBdt > 1000) return res.status(400).json({ success: false, error: 'Reward must be between 0 and 1000 BDT.' });

        const resolvedChatId = (type === 'channel' || type === 'group')
            ? extractTelegramChatId(url, explicitChatId)
            : '';

        const docRef = db.collection('promo_tasks').doc();
        const taskData = {
            title,
            description,
            type,
            url,
            chatId: resolvedChatId,
            rewardBdt,
            active: true,
            completedCount: 0,
            order: Date.now(),
            createdAt: Date.now(),
            updatedAt: Date.now()
        };
        await docRef.set(taskData);
        invalidatePromoTasksCache();

        res.json({ success: true, task: { id: docRef.id, ...taskData } });
    } catch (e) {
        console.error('admin/tasks POST error:', e.message);
        res.status(500).json({ success: false, error: e.message });
    }
});

// Admin Panel: Update / Toggle Existing Task
app.put('/api/admin/tasks/:taskId', requireAdminAuth, async (req, res) => {
    try {
        const taskId = String(req.params.taskId || '').trim();
        if (!taskId) return res.status(400).json({ success: false, error: 'Task ID required.' });

        const docRef = db.collection('promo_tasks').doc(taskId);
        const existing = await docRef.get();
        if (!existing.exists) return res.status(404).json({ success: false, error: 'Task not found.' });
        const prev = existing.data() || {};

        const patch = { updatedAt: Date.now() };
        if (req.body?.title !== undefined) patch.title = String(req.body.title).trim();
        if (req.body?.description !== undefined) patch.description = String(req.body.description).trim();
        if (req.body?.type !== undefined && VALID_TASK_TYPES.includes(String(req.body.type).toLowerCase())) {
            patch.type = String(req.body.type).toLowerCase();
        }
        if (req.body?.url !== undefined) patch.url = String(req.body.url).trim();
        if (req.body?.rewardBdt !== undefined) patch.rewardBdt = roundBdt(parseFloat(req.body.rewardBdt) || 0);
        if (req.body?.active !== undefined) patch.active = Boolean(req.body.active);

        const finalType = patch.type || prev.type;
        const finalUrl = patch.url || prev.url;
        if (finalType === 'channel' || finalType === 'group') {
            if (req.body?.chatId !== undefined || req.body?.url !== undefined || req.body?.type !== undefined) {
                patch.chatId = extractTelegramChatId(finalUrl, req.body?.chatId !== undefined ? req.body.chatId : prev.chatId);
            }
        } else {
            patch.chatId = '';
        }

        await docRef.set(patch, { merge: true });
        invalidatePromoTasksCache();
        res.json({ success: true, task: { id: taskId, ...prev, ...patch } });
    } catch (e) {
        console.error('admin/tasks PUT error:', e.message);
        res.status(500).json({ success: false, error: e.message });
    }
});

// Admin Panel: Delete Task
app.delete('/api/admin/tasks/:taskId', requireAdminAuth, async (req, res) => {
    try {
        const taskId = String(req.params.taskId || '').trim();
        if (!taskId) return res.status(400).json({ success: false, error: 'Task ID required.' });
        await db.collection('promo_tasks').doc(taskId).delete();
        invalidatePromoTasksCache();
        res.json({ success: true, deletedId: taskId });
    } catch (e) {
        console.error('admin/tasks DELETE error:', e.message);
        res.status(500).json({ success: false, error: e.message });
    }
});

// Admin Panel: Update AdsGram Daily Ads Config (Block ID, Reward BDT, Daily Limit)
app.post('/api/admin/adsgram-config', requireAdminAuth, async (req, res) => {
    try {
        const adsgramBlockId = String(req.body?.adsgramBlockId || '').trim();
        const rawReward = parseFloat(req.body?.adsgramRewardBdt);
        const rawLimit = parseInt(req.body?.adsgramDailyLimit, 10);

        const adsgramRewardBdt = Number.isFinite(rawReward) && rawReward >= 0 && rawReward <= 50 ? roundBdt(rawReward) : ADSGRAM_REWARD_BDT;
        const adsgramDailyLimit = Number.isFinite(rawLimit) && rawLimit >= 1 && rawLimit <= 20 ? rawLimit : ADSGRAM_DAILY_LIMIT;

        await db.collection('config').doc('spin_event').set({
            adsgramBlockId,
            adsgramRewardBdt,
            adsgramDailyLimit
        }, { merge: true });

        cachedSpinEventConfig = null;
        cachedSpinEventConfigTs = 0;

        res.json({
            success: true,
            adsgram: { adsgramBlockId, adsgramRewardBdt, adsgramDailyLimit }
        });
    } catch (e) {
        console.error('admin/adsgram-config error:', e.message);
        res.status(500).json({ success: false, error: e.message });
    }
});

// Public Rich Preview & Instant Redirect Route for Referral Sharing (shows Banner Image + Title + Button in Telegram)
app.get('/invite/:referrerId', (req, res) => {
    const rawRef = (req.params.referrerId || '').toString().replace(/[^0-9]/g, '');
    const botStartLink = rawRef ? `https://t.me/${BOT_USERNAME}?start=ref_${rawRef}` : `https://t.me/${BOT_USERNAME}`;
    const bannerUrl = `https://trustpay-bot.com/app/trustpay-official-banner.jpg?v=4`;

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>TrustPay — Instant Crypto Exchange</title>
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="TrustPay Official" />
    <meta property="og:title" content="💎 TrustPay — Instant Crypto Exchange" />
    <meta property="og:description" content="Sell USDT & GRAM at top rates with fast bKash & Nagad payouts. Join now!" />
    <meta property="og:image" content="${bannerUrl}" />
    <meta property="og:image:width" content="1280" />
    <meta property="og:image:height" content="720" />
    <meta property="og:url" content="https://trustpay-bot.com/invite/${rawRef}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="💎 TrustPay — Instant Crypto Exchange" />
    <meta name="twitter:description" content="Sell USDT & GRAM with fast automated bKash & Nagad payouts." />
    <meta name="twitter:image" content="${bannerUrl}" />
    <meta http-equiv="refresh" content="0;url=${botStartLink}" />
    <script>
        window.location.replace(${JSON.stringify(botStartLink)});
    </script>
</head>
<body style="background:#090617;color:#fff;font-family:sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:20px;text-align:center;">
    <img src="${bannerUrl}" alt="TrustPay" style="max-width:360px;width:100%;border-radius:16px;box-shadow:0 12px 32px rgba(139,92,246,0.35);margin-bottom:20px;" />
    <h2 style="margin:0 0 8px;font-size:20px;">💎 TrustPay — Instant Crypto Exchange</h2>
    <p style="margin:0 0 20px;font-size:14px;color:#cbd5e1;">Opening TrustPay Bot on Telegram...</p>
    <a href="${botStartLink}" style="display:inline-block;padding:14px 28px;background:linear-gradient(100deg,#6D28D9,#8B5CF6,#D946EF);color:#fff;text-decoration:none;font-weight:bold;border-radius:999px;font-size:15px;">🚀 Open TrustPay Bot</a>
</body>
</html>`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
});

app.post('/api/admin/limits', requireMasterAdminAuth, async (req, res) => {
    try {
        const { limit } = req.body || {};
        const parsedLimit = parseInt(limit, 10);
        if (!Number.isFinite(parsedLimit) || parsedLimit < 1 || parsedLimit > 100000) {
            return res.status(400).json({ error: 'Daily limit must be a positive integer between 1 and 100000.' });
        }
        await db.collection('settings').doc('limits').set({ dailyWithdrawLimit: parsedLimit }, { merge: true });
        global.cachedDailyWithdrawLimit = { val: parsedLimit, ts: Date.now() };
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/admin/limits', requireAdminAuth, async (req, res) => {
    try {
        if (global.cachedDailyWithdrawLimit && (Date.now() - global.cachedDailyWithdrawLimit.ts < 300000)) {
            return res.json({ limit: global.cachedDailyWithdrawLimit.val });
        }
        const doc = await db.collection('settings').doc('limits').get();
        const lim = doc.exists ? (doc.data().dailyWithdrawLimit || 9999) : 9999;
        global.cachedDailyWithdrawLimit = { val: lim, ts: Date.now() };
        res.json({ limit: lim });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/admin/approve-withdraw', requireAdminAuth, async (req, res) => {
    try {
        const { userId, id, withdrawId } = req.body;
        const targetId = withdrawId || id;
        const ok = await doApproveWithdraw(targetId, userId);
        if (!ok && targetId && completedOrRejectedWithdrawDocs.has(targetId)) {
            return res.status(400).json({ error: 'এই উইথড্র রিকোয়েস্টটি ইতিমধ্যে সম্পন্ন বা বাতিল করা হয়েছে।' });
        }
        invalidateOrdersCache();
        res.json({ success: true });
    } catch(e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/admin/reject-withdraw', requireAdminAuth, async (req, res) => {
    try {
        const { userId, id, withdrawId, reason } = req.body;
        const targetId = withdrawId || id;
        if (!userId && !targetId) return res.status(400).json({ error: 'User ID or Withdrawal ID is required' });

        const rejectRes = await doRejectWithdraw(targetId, userId, 0, reason);
        if (!rejectRes || !rejectRes.ok) {
            return res.status(400).json({ error: rejectRes?.error || 'এই উইথড্র রিকোয়েস্টটি ইতিমধ্যে সম্পন্ন বা বাতিল করা হয়েছে।' });
        }

        invalidateOrdersCache();
        res.json({ success: true, message: `Withdrawal rejected and ৳${rejectRes.refundedAmount || 0} refunded to user.` });
    } catch(e) {
        console.error("Reject withdraw error:", e);
        res.status(500).json({ error: e.message });
    }
});



app.post('/api/admin/create-mock-trx', requireMasterAdminAuth, async (req, res) => {
    try {
        let { trxId, amount, method } = req.body || {};
        if (!trxId || amount === undefined) return res.status(400).json({ error: "Missing TrxID or Amount" });
        
        trxId = trxId.toString().trim().toUpperCase();
        const parsedAmount = Number(parseFloat(amount));
        if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > 500000) {
            return res.status(400).json({ error: "Amount must be a finite positive number up to 500,000." });
        }
        const selectedMethod = (method || 'bKash').toLowerCase();

        const fakeSms = selectedMethod === 'nagad'
            ? `You have received Tk ${parsedAmount.toFixed(2)} from 01878580320. Fee Tk 0.00. Balance Tk 5,420.50. TxnID ${trxId} at ${new Date().toLocaleString()}`
            : `You have received Tk ${parsedAmount.toFixed(2)} from 01752561935. Fee Tk 0.00. Balance Tk 5,420.50. TrxID ${trxId} at ${new Date().toLocaleString()}`;
        
        // 1. ALWAYS register in in-memory store first so mock creation ALWAYS succeeds
        const mockItem = {
            id: trxId,
            trxId: trxId,
            sender: selectedMethod,
            message: fakeSms,
            amount: parsedAmount,
            claimed: false,
            timestamp: new Date()
        };
        inMemoryVerifiedTrx.set(trxId, mockItem);
        inMemoryMockTrxs.unshift(mockItem);
        if (inMemoryMockTrxs.length > 50) inMemoryMockTrxs.pop();

        let autoVerified = false;

        // 2. Try Firestore persistence gracefully without failing if quota is exceeded
        try {
            const buyRef = db.collection('miniapp_buys').doc(trxId);
            const buyDoc = await buyRef.get();

            if (buyDoc.exists) {
                const order = buyDoc.data();
                if (order.status === 'pending') {
                    await buyRef.update({ 
                        status: 'verified',
                        autoVerified: true
                    });
                    autoVerified = true;
                    mockItem.claimed = true;
                    mockItem.claimedBy = order.userId;
                    
                    await db.collection('verified_trx').doc(trxId).set({
                        sender: selectedMethod,
                        message: fakeSms,
                        amount: parsedAmount,
                        claimed: true,
                        claimedBy: order.userId,
                        timestamp: FieldValue.serverTimestamp()
                    });

                    if (bot && order.userId) {
                        const mockVerMsg = `<b>⚡ 𝗧𝗥𝗨𝗦𝗧 𝗣𝗔𝗬 — পেমেন্ট ভেরিফাইড (মক টেস্ট)</b>\n` +
                            `━━━━━━━━━━━━━━━━━━━━━━\n` +
                            `✅ <b>স্ট্যাটাস:</b> <code>অটো ভেরিফাইড</code> ⚡\n` +
                            `📦 <b>অর্ডার:</b> <b>${order.amount} ${order.asset}</b> (TrxID: <code>${trxId}</code>)\n\n` +
                            `<blockquote>💵 <b>পরিশোধিত টাকা:</b> <b>৳${order.totalBdt} BDT</b></blockquote>\n\n` +
                            `━━━━━━━━━━━━━━━━━━━━━━\n` +
                            `⏳ <i>অ্যাডমিন শীঘ্রই আপনার ওয়ালেটে অ্যাসেট পাঠিয়ে দিচ্ছেন।</i>`;
                        bot.sendMessage(order.userId, mockVerMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(e => console.error(e.message));
                    }

                    const config = botConfig || {};
                    if (config.adminGroupId) {
                        const mockMsg = `<blockquote><b>⚡ Buy Order Auto-Verified (Mock Test)!</b></blockquote>\n\n👤 User: <code>${order.userId}</code>\n💰 Asset: <b>${order.amount} ${order.asset}</b>\n💵 Paid: <b>৳${order.totalBdt} BDT</b>\n#️⃣ TrxID: <code>${trxId}</code>\n🏷 Wallet: <code>${order.receiveAddress}</code>\n\n⚙️ <b>Actions (Reply to this message):</b>\n- <code>ok</code> or <code>accept</code> to send ${order.asset} on-chain\n- <code>reject</code> to refund ৳${order.totalBdt} to user balance`;
                        bot.sendMessage(config.adminGroupId, mockMsg, { parse_mode: 'HTML' }).catch(e => console.error(e.message));
                    }
                }
            }

            if (!autoVerified) {
                await db.collection('verified_trx').doc(trxId).set({
                    sender: selectedMethod,
                    message: fakeSms,
                    amount: parsedAmount,
                    claimed: false,
                    timestamp: FieldValue.serverTimestamp()
                });
            }
        } catch (fsErr) {
            console.warn("Firestore sync warning in create-mock-trx (in-memory mock active):", fsErr.message);
        }
        
        return res.json({ 
            success: true, 
            message: `Mock TrxID ${trxId} (${parsedAmount} TK) created successfully!`,
            trxId,
            amount: parsedAmount,
            autoVerified,
            fakeSms
        });
    } catch(e) {
        console.error("Mock Trx Error:", e);
        return res.status(500).json({ error: e.message || 'Failed to create mock transaction' });
    }
});

app.get('/api/admin/mock-trxs', requireAdminAuth, async (req, res) => {
    let list = [...inMemoryMockTrxs];
    try {
        const snap = await db.collection('verified_trx').orderBy('timestamp', 'desc').limit(20).get();
        const dbList = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        const seen = new Set();
        const merged = [];
        for (const item of list) {
            const id = item.trxId || item.id;
            if (id && !seen.has(id)) {
                seen.add(id);
                merged.push(item);
            }
        }
        for (const item of dbList) {
            if (item.id && !seen.has(item.id)) {
                seen.add(item.id);
                merged.push(item);
            }
        }
        return res.json({ success: true, list: merged.slice(0, 30) });
    } catch(e) {
        console.warn("Firestore warning in /api/admin/mock-trxs:", e.message);
        return res.json({ success: true, list });
    }
});

app.post('/api/settings', requireAdminIpWhitelist, requireMasterAdminAuth, async (req, res) => {
    try {
        await saveConfig(req.body);
        await payoutQueue.writeImmutableAuditLog({
            actorEmail: req.adminUser?.email || 'master',
            actorRole: 'master',
            action: 'ADMIN_UPDATE_SETTINGS',
            target: 'settings/config',
            ip: getClientIp(req),
            details: { keys: Object.keys(req.body || {}).filter(k => ALLOWED_BOT_CONFIG_KEYS.has(k)) }
        });
        res.json({ success: true, message: 'Deployed!' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ============================================================================
// ADMIN BROADCAST SYSTEM — 20 CUSTOM EDITABLE TEMPLATES + ANIMATED BOT DM
// ============================================================================
const DEFAULT_BROADCAST_TEMPLATES = [
    {
        id: 'tpl_1',
        number: 1,
        category: 'Rate & Promo',
        badge: '🔥 Hot Rate',
        title: '🔥 ১. আজকের সেরা ক্রিপ্টো রেট আপডেট (Best Rate Alert)',
        message: `<b>🔥 আজকের সেরা ক্রিপ্টো রেট আপডেট! (Market Update)</b>\n\n<blockquote>💎 <b>Asset:</b> <code>TON / USDT / GRAM</code>\n📈 <b>Buy &amp; Sell:</b> <code>সর্বোচ্চ মার্কেট রেট চালু!</code>\n🏦 <b>Gateway:</b> <code>bKash &amp; Nagad (Personal)</code>\n⚡️ <b>Delivery:</b> <code>Instant Auto Transfer</code></blockquote>\n\n🚀 <i>আজই সেরা রেটে ক্রিপ্টো ক্রয়-বিক্রয় করতে নিচের বাটনে ক্লিক করে ওয়েব অ্যাপ ওপেন করুন!</i>`
    },
    {
        id: 'tpl_2',
        number: 2,
        category: 'Instant Cashout',
        badge: '⚡️ Instant Payout',
        title: '⚡️ ২. ইনস্ট্যান্ট বিকাশ ও নগদ উইথড্র চালু (Instant Cashout Live)',
        message: `<b>⚡️ ইনস্ট্যান্ট বিকাশ ও নগদ ক্যাশআউট চালু! (Fast Payout)</b>\n\n<blockquote>💰 <b>Service:</b> <code>Instant Fiat Withdrawal</code>\n🏦 <b>Gateway:</b> <code>bKash &amp; Nagad</code>\n⏰ <b>Processing Time:</b> <code>১ – ৫ মিনিট</code>\n✅ <b>Status:</b> <code>100% Active &amp; Online</code></blockquote>\n\n💸 <i>আপনার ওয়ালেট ব্যালেন্স এখনই দ্রুত বিকাশ বা নগদে উত্তোলন করে নিন!</i>`
    },
    {
        id: 'tpl_3',
        number: 3,
        category: 'Crypto Buy/Sell',
        badge: '💎 Auto Crypto',
        title: '💎 ৩. TON ও USDT ইনস্ট্যান্ট অন-চেইন বাই (Instant Crypto Buy)',
        message: `<b>💎 ওয়েব অ্যাপ ব্যালেন্স দিয়ে ১ ক্লিকে ক্রিপ্টো কিনুন!</b>\n\n<blockquote>🪙 <b>Available Coins:</b> <code>TON, USDT &amp; GRAM</code>\n⚡️ <b>Transfer Mode:</b> <code>Direct On-Chain Auto Send</code>\n📩 <b>Receiver:</b> <code>Any TON / Tonkeeper Wallet</code>\n🌐 <b>Confirmation:</b> <code>Within Seconds!</code></blockquote>\n\n🚀 <i>অ্যাড মানি করে অ্যাপ ব্যালেন্স থেকে সরাসরি আপনার ওয়ালেটে ক্রিপ্টো নিয়ে নিন!</i>`
    },
    {
        id: 'tpl_4',
        number: 4,
        category: 'Deposit & Bonus',
        badge: '💰 Auto Deposit',
        title: '💰 ৪. অটোমেটিক অ্যাড মানি চালু (1-Second Auto Deposit)',
        message: `<b>💰 অটোমেটিক ব্যালেন্স ডিপোজিট চালু আছে! (Auto Add Money)</b>\n\n<blockquote>🏦 <b>Payment Methods:</b> <code>bKash &amp; Nagad Send Money</code>\n📝 <b>Verification:</b> <code>SMS TrxID Auto-Verify</code>\n⚡️ <b>Credit Speed:</b> <code>মাত্র ১ সেকেন্ডে ব্যালেন্স যুক্ত!</code>\n🛡 <b>Security:</b> <code>100% Safe &amp; Protected</code></blockquote>\n\n✨ <i>টাকা পাঠিয়ে সঠিক TrxID সাবমিট করলেই স্বয়ংক্রিয়ভাবে আপনার ব্যালেন্সে টাকা জমা হয়ে যাবে!</i>`
    },
    {
        id: 'tpl_5',
        number: 5,
        category: 'Deposit & Bonus',
        badge: '🎁 Special Bonus',
        title: '🎉 ৫. স্পেশাল বোনাস ও ক্যাশব্যাক অফার (Bonus Announcement)',
        message: `<b>🎉 ধামাকা বোনাস ও স্পেশাল অফার! (Special Reward!)</b>\n\n<blockquote>🎁 <b>Offer Type:</b> <code>Active Trader Bonus</code>\n💲 <b>Reward:</b> <code>স্পেশাল ব্যালেন্স রিওয়ার্ড</code>\n💎 <b>Eligible For:</b> <code>TON, USDT &amp; GRAM Traders</code>\n🔥 <b>Validity:</b> <code>সীমিত সময়ের জন্য!</code></blockquote>\n\n👑 <i>এখনই লেনদেন সম্পন্ন করে আপনার স্পেশাল বোনাস লুফে নিন!</i>`
    },
    {
        id: 'tpl_6',
        number: 6,
        category: 'System & Security',
        badge: '🚀 System Update',
        title: '🚀 ৬. ওয়েব অ্যাপ সুপার-ফাস্ট আপডেট (Web App Speed Upgrade)',
        message: `<b>🚀 Trust Pay ওয়েব অ্যাপ এখন আরও সুপার-ফাস্ট!</b>\n\n<blockquote>✨ <b>UI Experience:</b> <code>Ultra-Smooth &amp; Fast Loading</code>\n⚡️ <b>Wallet Sync:</b> <code>Real-Time Instant Balance</code>\n🔄 <b>Blockchain Engine:</b> <code>Upgraded Auto-Detection</code>\n✅ <b>System Status:</b> <code>All Services 100% Online</code></blockquote>\n\n💎 <i>নতুন অভিজ্ঞতা পেতে এখনই নিচের বাটনে ট্যাপ করে অ্যাপে প্রবেশ করুন!</i>`
    },
    {
        id: 'tpl_7',
        number: 7,
        category: 'Rate & Promo',
        badge: '📈 High Sell Rate',
        title: '📈 ৭. ক্রিপ্টো বিক্রিতে বাড়তি রেট! (High Crypto Sell Rate)',
        message: `<b>📈 আপনার USDT, TON ও GRAM বিক্রি করুন সর্বোচ্চ দামে!</b>\n\n<blockquote>💲 <b>Sell Rate:</b> <code>আজকের মার্কেটে সর্বোচ্চ দাম!</code>\n📩 <b>Method:</b> <code>1-Click TonConnect / Direct Send</code>\n💰 <b>Balance Credit:</b> <code>সাথে সাথে টাকা যুক্ত হয়</code>\n🏦 <b>Cashout:</b> <code>bKash &amp; Nagad Instant</code></blockquote>\n\n🔥 <i>দেরি না করে আপনার ওয়ালেটের ক্রিপ্টো বিক্রি করে সেরা মূল্যে ক্যাশআউট করে নিন!</i>`
    },
    {
        id: 'tpl_8',
        number: 8,
        category: 'Instant Cashout',
        badge: '🏦 All Paid',
        title: '🏦 ৮. সকল পেন্ডিং উইথড্র পেমেন্ট সম্পন্ন (All Withdrawals Cleared)',
        message: `<b>💰 সকল পেন্ডিং উইথড্র সফলভাবে পেমেন্ট করা হয়েছে!</b>\n\n<blockquote>✅ <b>Payout Status:</b> <code>All Pending Cashouts Cleared!</code>\n🏦 <b>Gateways:</b> <code>bKash &amp; Nagad</code>\n🌐 <b>Live Proofs:</b> <code>@TrustPay_payout</code>\n⚡️ <b>Next Batch:</b> <code>Instant Processing Active</code></blockquote>\n\n🎉 <i>যারা উইথড্র দিয়েছিলেন অনুগ্রহ করে নিজের বিকাশ/নগদ অ্যাকাউন্ট চেক করুন এবং নতুন উইথড্র দিন!</i>`
    },
    {
        id: 'tpl_9',
        number: 9,
        category: 'Support & Community',
        badge: '🔔 Payout Channel',
        title: '🔔 ৯. লাইভ পেআউট প্রুফ চ্যানেল আপডেট (Join Payout Channel)',
        message: `<b>🔔 প্রতিদিনের লাইভ পেমেন্ট প্রুফ দেখুন আমাদের অফিসিয়াল চ্যানেলে!</b>\n\n<blockquote>🌐 <b>Payout Channel:</b> <code>@TrustPay_payout</code>\n💸 <b>Updates:</b> <code>প্রতিটি উইথড্র ও ক্রিপ্টো ডেলিভারির লাইভ প্রুফ</code>\n🛡 <b>Transparency:</b> <code>১০০% স্বচ্ছ ও বিশ্বস্ত লেনদেন</code>\n⭐️ <b>Community:</b> <code>হাজারো সন্তুষ্ট ট্রেডার</code></blockquote>\n\n🚀 <i>আমাদের সকল লাইভ পেমেন্ট আপডেট দেখতে পেআউট চ্যানেলে যুক্ত থাকুন!</i>`
    },
    {
        id: 'tpl_10',
        number: 10,
        category: 'Crypto Buy/Sell',
        badge: '🪙 GRAM Special',
        title: '🪙 ১০. GRAM ও TON গ্যাস ফি অফার (GRAM & TON Gas Promo)',
        message: `<b>🪙 আপনার ওয়ালেটে TON গ্যাস ফি বা GRAM প্রয়োজন?</b>\n\n<blockquote>💎 <b>Minimum Buy:</b> <code>মাত্র ২০ টাকা থেকে শুরু!</code>\n⚡️ <b>On-Chain Speed:</b> <code>৫ সেকেন্ডে ওয়ালেটে জমা</code>\n📩 <b>Supported Wallets:</b> <code>Tonkeeper, MyTonWallet, Telegram Wallet</code>\n✅ <b>Availability:</b> <code>২৪ ঘণ্টা অটোমেটিক ডেলিভারি</code></blockquote>\n\n🚀 <i>যেকোনো এয়ারড্রপ বা ট্রানজেকশনের জন্য মুহূর্তেই TON ও GRAM কিনে নিন!</i>`
    },
    {
        id: 'tpl_11',
        number: 11,
        category: 'System & Security',
        badge: '🛡 Security Alert',
        title: '🛡 ১১. অ্যাকাউন্ট নিরাপত্তা ও সতর্কবার্তা (Security Notice)',
        message: `<b>🛡 আপনার অ্যাকাউন্ট ও ওয়ালেট নিরাপত্তার জরুরি বার্তা!</b>\n\n<blockquote>⚠️ <b>সতর্কতা ১:</b> <code>আমাদের কোনো অ্যাডমিন কখনো আপনার ওয়ালেটের Secret Phrase চায় না।</code>\n🔒 <b>সতর্কতা ২:</b> <code>সবসময় আমাদের অফিসিয়াল বট ও ওয়েব অ্যাপের মাধ্যমে লেনদেন করুন।</code>\n✅ <b>সাপোর্ট:</b> <code>যেকোনো প্রয়োজনে অ্যাপের ভেতরের সাপোর্ট অপশন ব্যবহার করুন।</code></blockquote>\n\n🛡 <i>নিরাপদে লেনদেন করুন, Trust Pay সবসময় আপনার পাশে আছে!</i>`
    },
    {
        id: 'tpl_12',
        number: 12,
        category: 'System & Security',
        badge: '⏰ Maintenance',
        title: '⏰ ১২. সাময়িক সার্ভার রক্ষণাবেক্ষণ নোটিশ (Maintenance Notice)',
        message: `<b>⏰ জরুরি সার্ভার আপগ্রেড ও রক্ষণাবেক্ষণ নোটিশ!</b>\n\n<blockquote>⏳ <b>Status:</b> <code>Scheduled Server Upgrade</code>\n🔄 <b>Purpose:</b> <code>ব্লকচেইন ও পেমেন্ট গেটওয়ে ফাস্ট করার কাজ চলছে</code>\n🛡 <b>User Balance:</b> <code>সকল ইউজারের ব্যালেন্স ১০০% নিরাপদ ও অক্ষত আছে</code></blockquote>\n\n✨ <i>খুব অল্প সময়ের মধ্যেই কাজ শেষ করে আমরা আবার লাইভ হচ্ছি। সাথে থাকার জন্য ধন্যবাদ!</i>`
    },
    {
        id: 'tpl_13',
        number: 13,
        category: 'System & Security',
        badge: '✅ Back Online',
        title: '✅ ১৩. সার্ভার মেইনটেন্যান্স শেষ — বট আবার লাইভ! (Back Online)',
        message: `<b>🎉 সার্ভার আপগ্রেড সম্পন্ন — আমরা আবার পুরোপুরি লাইভ!</b>\n\n<blockquote>✅ <b>Web App:</b> <code>100% Online &amp; Active</code>\n⚡️ <b>Auto Deposit:</b> <code>Instant SMS Verification Ready</code>\n💎 <b>Crypto Buy/Sell:</b> <code>Instant On-Chain Active</code>\n🏦 <b>Withdrawals:</b> <code>bKash &amp; Nagad Open</code></blockquote>\n\n🚀 <i>আপনাদের ধৈর্যের জন্য ধন্যবাদ! এখনই ওয়েব অ্যাপ ওপেন করে নির্বিঘ্নে লেনদেন করুন।</i>`
    },
    {
        id: 'tpl_14',
        number: 14,
        category: 'Support & Community',
        badge: '🎁 User Guide',
        title: '🎁 ১৪. নতুন ইউজারদের জন্য সহজ লেনদেন গাইড (Quick Trading Guide)',
        message: `<b>🎁 Trust Pay-তে কীভাবে সহজে লেনদেন করবেন? (Quick Guide)</b>\n\n<blockquote>💰 <b>১. Add Money:</b> <code>বিকাশ/নগদে সেন্ড মানি করে TrxID দিলেই অটো ব্যালেন্স যোগ হবে।</code>\n💎 <b>২. Buy Crypto:</b> <code>ব্যালেন্স দিয়ে TON, USDT বা GRAM কিনলে সরাসরি ওয়ালেটে যাবে।</code>\n🔄 <b>৩. Sell Crypto:</b> <code>ওয়ালেট কানেক্ট করে ক্রিপ্টো সেন্ড করলেই ব্যালেন্সে টাকা যোগ হবে।</code>\n💸 <b>৪. Withdraw:</b> <code>যেকোনো সময় বিকাশ বা নগদে ক্যাশআউট করে নিন!</code></blockquote>\n\n🚀 <i>আজই আপনার প্রথম লেনদেন শুরু করুন!</i>`
    },
    {
        id: 'tpl_15',
        number: 15,
        category: 'Support & Community',
        badge: '📞 24/7 Support',
        title: '📞 ১৫. ২৪/৭ লাইভ কাস্টমার সাপোর্ট চালু (24/7 Customer Support)',
        message: `<b>📞 যেকোনো প্রয়োজনে আমাদের ২৪/৭ কাস্টমার সাপোর্ট আপনার পাশে!</b>\n\n<blockquote>🎧 <b>Support Mode:</b> <code>In-App Live Ticket &amp; Direct Reply</code>\n⏰ <b>Response Time:</b> <code>খুবই দ্রুত সমাধান</code>\n📝 <b>Help Topics:</b> <code>TrxID, Deposit, Buy/Sell ও Withdrawal</code></blockquote>\n\n✨ <i>লেনদেন সংক্রান্ত যেকোনো প্রশ্ন থাকলে ওয়েব অ্যাপের Support অপশন থেকে মেসেজ দিন, অ্যাডমিন সরাসরি আপনার বটে উত্তর দেবেন!</i>`
    },
    {
        id: 'tpl_16',
        number: 16,
        category: 'Rate & Promo',
        badge: '💸 Low Minimum',
        title: '💸 ১৬. মাত্র ২০ টাকা থেকে ক্রিপ্টো ক্রয় চালু! (Low Minimum Buy)',
        message: `<b>💸 এখন মাত্র ২০ টাকা থেকেই ক্রিপ্টো কেনা-বেচা শুরু করুন!</b>\n\n<blockquote>💲 <b>Minimum Crypto Buy:</b> <code>মাত্র ৳২০ BDT!</code>\n💎 <b>Assets:</b> <code>TON, USDT &amp; GRAM</code>\n⚡️ <b>Delivery:</b> <code>Instant On-Chain Transfer</code>\n🏦 <b>Payment:</b> <code>bKash &amp; Nagad</code></blockquote>\n\n🔥 <i>ছোট বা বড় যেকোনো অ্যামাউন্টের ক্রিপ্টো লেনদেন করুন সম্পূর্ণ অটোমেটিক সিস্টেমে!</i>`
    },
    {
        id: 'tpl_17',
        number: 17,
        category: 'Support & Community',
        badge: '⭐️ Thank You',
        title: '⭐️ ১৭. সম্মানিত ইউজারদের প্রতি ধন্যবাদ বার্তা (Thank You Traders)',
        message: `<b>👑 Trust Pay পরিবারের সকল সদস্যকে আন্তরিক ধন্যবাদ!</b>\n\n<blockquote>⭐️ <b>Milestone:</b> <code>হাজারো সফল অটোমেটিক লেনদেন সম্পন্ন!</code>\n💎 <b>Our Promise:</b> <code>সবচেয়ে দ্রুত পেমেন্ট এবং সেরা মার্কেট রেট</code>\n🛡 <b>Trust &amp; Safety:</b> <code>১০০% অটোমেটেড ও নিরাপদ প্ল্যাটফর্ম</code></blockquote>\n\n🎉 <i>আপনাদের আস্থা ও ভালোবাসাই আমাদের এগিয়ে যাওয়ার অনুপ্রেরণা। সাথে থাকার জন্য ধন্যবাদ!</i>`
    },
    {
        id: 'tpl_18',
        number: 18,
        category: 'Crypto Buy/Sell',
        badge: '🔄 TonConnect',
        title: '🔄 ১৮. ১-ক্লিক Tonkeeper ওয়ালেট কানেক্ট সেল (1-Click Wallet Sell)',
        message: `<b>🔄 Tonkeeper বা Telegram Wallet কানেক্ট করে ১ ক্লিকে ক্রিপ্টো বিক্রি করুন!</b>\n\n<blockquote>📩 <b>Feature:</b> <code>1-Click TonConnect Auto Sell</code>\n💎 <b>Supported:</b> <code>TON, USDT (Jetton) &amp; GRAM</code>\n⚡️ <b>Verification:</b> <code>অটোমেটিক অন-চেইন ভেরিফিকেশন</code>\n💰 <b>Instant Credit:</b> <code>সাথে সাথে BDT ব্যালেন্সে টাকা জমা!</code></blockquote>\n\n🚀 <i>কপি-পেস্টের ঝামেলা ছাড়াই ওয়ালেট কানেক্ট করে মুহূর্তেই ক্রিপ্টো সেল করুন!</i>`
    },
    {
        id: 'tpl_19',
        number: 19,
        category: 'System & Security',
        badge: '⚠️ Info Notice',
        title: '⚠️ ১৯. সঠিক TrxID ও নাম্বার ব্যবহারের অনুরোধ (Accurate Info Tip)',
        message: `<b>⚠️ দ্রুত ও নির্ভুল লেনদেনের জন্য জরুরি নির্দেশনা!</b>\n\n<blockquote>📝 <b>Add Money:</b> <code>টাকা পাঠানোর পর এসএমএস থেকে সঠিক TrxID ও সঠিক টাকার পরিমাণ লিখুন।</code>\n🏦 <b>Withdraw:</b> <code>ক্যাশআউট করার সময় আপনার সচল বিকাশ বা নগদ পার্সোনাল নাম্বারটি পুনরায় চেক করুন।</code>\n⚡️ <b>Result:</b> <code>সঠিক তথ্য দিলে ১ সেকেন্ডেই কাজ সম্পন্ন হবে!</code></blockquote>\n\n✅ <i>নির্ভুল তথ্য দিন, সুপার-ফাস্ট সার্ভিস উপভোগ করুন!</i>`
    },
    {
        id: 'tpl_20',
        number: 20,
        category: 'Rate & Promo',
        badge: '👑 Weekend Promo',
        title: '👑 ২০. উইকেন্ড ধামাকা ট্রেডিং অফার! (Weekend Special Offer)',
        message: `<b>👑 উইকেন্ড স্পেশাল ধামাকা! আনলিমিটেড ক্রিপ্টো এক্সচেঞ্জ চালু!</b>\n\n<blockquote>🔥 <b>Special Offer:</b> <code>উইকেন্ড ভিআইপি রেট ও ফাস্ট ক্যাশআউট</code>\n💎 <b>Coins Ready:</b> <code>Full Reserve of TON, USDT &amp; GRAM</code>\n💸 <b>Payouts:</b> <code>Instant bKash &amp; Nagad Cashout</code>\n🎉 <b>Service:</b> <code>২৪ ঘণ্টা নন-স্টপ অটোমেটিক সার্ভিস</code></blockquote>\n\n🚀 <i>এখনই নিচের বাটনে ক্লিক করে ওয়েব অ্যাপে ঢুকে আজকের সেরা রেট দেখে নিন!</i>`
    }
];

let inMemoryCustomTemplates = null;
const inMemoryBroadcastLogs = [];

async function getBroadcastTemplates() {
    if (inMemoryCustomTemplates && Array.isArray(inMemoryCustomTemplates) && inMemoryCustomTemplates.length === 20) {
        return inMemoryCustomTemplates;
    }
    try {
        const doc = await db.collection('settings').doc('broadcast_templates').get();
        if (doc.exists && Array.isArray(doc.data()?.templates) && doc.data().templates.length > 0) {
            const savedMap = new Map(doc.data().templates.map(t => [t.id, t]));
            inMemoryCustomTemplates = DEFAULT_BROADCAST_TEMPLATES.map(def => {
                const saved = savedMap.get(def.id);
                return saved ? { ...def, ...saved, number: def.number } : { ...def };
            });
            return inMemoryCustomTemplates;
        }
    } catch (e) {
        console.warn('Firestore broadcast_templates read warning:', e.message);
    }
    inMemoryCustomTemplates = DEFAULT_BROADCAST_TEMPLATES.map(t => ({ ...t }));
    return inMemoryCustomTemplates;
}

let isBroadcastInFlight = false;
let lastMassBroadcastAt = 0;

app.get('/api/admin/broadcast/templates', requireMasterAdminAuth, async (req, res) => {
    try {
        const templates = await getBroadcastTemplates();
        let logs = [...inMemoryBroadcastLogs];
        try {
            const snap = await db.collection('broadcast_logs').orderBy('timestamp', 'desc').limit(15).get();
            const dbLogs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            const seen = new Set(logs.map(l => l.id));
            for (const item of dbLogs) {
                if (!seen.has(item.id)) {
                    seen.add(item.id);
                    logs.push(item);
                }
            }
        } catch (e) {}
        res.json({
            success: true,
            templates,
            defaultTemplates: DEFAULT_BROADCAST_TEMPLATES,
            logs: logs.slice(0, 15)
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/admin/broadcast/templates', requireMasterAdminAuth, async (req, res) => {
    try {
        const { templates, resetAll } = req.body || {};
        if (resetAll) {
            inMemoryCustomTemplates = DEFAULT_BROADCAST_TEMPLATES.map(t => ({ ...t }));
        } else if (Array.isArray(templates)) {
            const savedMap = new Map(templates.map(t => [t.id, t]));
            inMemoryCustomTemplates = DEFAULT_BROADCAST_TEMPLATES.map(def => {
                const saved = savedMap.get(def.id);
                return saved ? {
                    ...def,
                    title: saved.title || def.title,
                    badge: saved.badge || def.badge,
                    category: saved.category || def.category,
                    message: typeof saved.message === 'string' ? saved.message : def.message
                } : { ...def };
            });
        } else {
            return res.status(400).json({ error: 'Invalid templates payload' });
        }

        try {
            await db.collection('settings').doc('broadcast_templates').set({
                templates: inMemoryCustomTemplates,
                updatedAt: FieldValue.serverTimestamp()
            }, { merge: true });
        } catch (e) {
            console.warn('Firestore broadcast_templates save warning:', e.message);
        }

        res.json({
            success: true,
            message: resetAll ? 'All 20 templates reset to default!' : 'Custom template saved successfully!',
            templates: inMemoryCustomTemplates
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/admin/broadcast/send', requireMasterAdminAuth, async (req, res) => {
    let lockedBroadcast = false;
    try {
        if (!bot) {
            return res.status(500).json({ error: 'Telegram Bot is not initialized on server.' });
        }

        const {
            message,
            target = 'all',
            targetUserId = '',
            includeWebAppButton = true,
            includePayoutButton = false,
            customButtonText = '',
            customButtonUrl = '',
            alsoSendToPayoutChannel = false,
            templateTitle = 'Custom Broadcast',
            imageUrl = '',
            imageBase64 = ''
        } = req.body || {};

        if (target !== 'single') {
            if (isBroadcastInFlight) {
                return res.status(429).json({ error: 'A broadcast is already running. Please wait until it finishes.' });
            }
            if (Date.now() - lastMassBroadcastAt < 60000) {
                return res.status(429).json({ error: 'Mass broadcast cooldown active. Please wait 1 minute between mass broadcasts.' });
            }
            isBroadcastInFlight = true;
            lockedBroadcast = true;
        }

        if (!message || !String(message).trim()) {
            return res.status(400).json({ error: 'Broadcast message cannot be empty!' });
        }

        const rawMessage = String(message).trim();
        if (rawMessage.length > 4000) {
            return res.status(400).json({ error: 'Broadcast message exceeds 4000 character limit.' });
        }
        // Upgrade all standard emojis in the message to Telegram Premium Animated <tg-emoji> tags!
        const finalHtmlMessage = upgradeToPremiumEmojis(rawMessage);

        // Process optional broadcast image (either direct Image URL or Uploaded Base64 Data URL, max 2MB)
        const cleanImageUrl = String(imageUrl || '').trim();
        const cleanImageBase64 = String(imageBase64 || '').trim();
        let photoUploadBuffer = null;
        let photoUploadMime = 'image/jpeg';
        if (cleanImageBase64 && cleanImageBase64.startsWith('data:image/')) {
            if (cleanImageBase64.length > 3 * 1024 * 1024) {
                return res.status(400).json({ error: 'Broadcast image too large (max 2MB).' });
            }
            const match = cleanImageBase64.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
            if (match && match[2]) {
                photoUploadMime = match[1];
                photoUploadBuffer = Buffer.from(match[2], 'base64');
            }
        }
        const hasPhotoAttachment = Boolean(photoUploadBuffer || (cleanImageUrl && /^https:\/\//i.test(cleanImageUrl)));
        let cachedTelegramPhotoFileId = null;

        // Build inline keyboard markup (strictly allowlist custom button domains against phishing!)
        const inlineKeyboard = [];
        const row1 = [];
        if (includeWebAppButton) {
            row1.push({ text: '🚀 Trust Pay ওপেন করুন', web_app: { url: WEB_APP_URL } });
        }
        if (includePayoutButton) {
            row1.push({ text: '📢 পেআউট চ্যানেল', url: 'https://t.me/TrustPay_payout' });
        }
        if (row1.length > 0) inlineKeyboard.push(row1);

        if (customButtonText && customButtonUrl) {
            try {
                const parsedBtn = new URL(customButtonUrl.trim());
                const allowedBtnHosts = new Set(['trustpay-bot.com', 'www.trustpay-bot.com', 't.me', 'telegram.me', 'getgems.io']);
                if (parsedBtn.protocol === 'https:' && allowedBtnHosts.has(parsedBtn.hostname.toLowerCase())) {
                    inlineKeyboard.push([{ text: String(customButtonText).trim().slice(0, 64), url: parsedBtn.toString() }]);
                }
            } catch (_) {}
        }

        const replyMarkupObj = inlineKeyboard.length > 0 ? { reply_markup: { inline_keyboard: inlineKeyboard } } : {};
        const sendOpts = {
            parse_mode: 'HTML',
            disable_web_page_preview: true,
            ...replyMarkupObj
        };

        // Determine recipient chatIds
        let recipientIds = [];
        if (target === 'single') {
            const cleanTarget = String(targetUserId || '').trim();
            if (!cleanTarget) {
                return res.status(400).json({ error: 'Please provide a valid Telegram User ID for single user test!' });
            }
            recipientIds = [cleanTarget];
        } else {
            const uniqueSet = new Set();
            try {
                const masterUsers = Object.entries(allUsersMasterData || {});
                if (masterUsers.length > 0) {
                    for (const [docId, d] of masterUsers) {
                        const uid = String(d.chatId || d.userId || docId || '').trim();
                        if (!uid || !/^\d+$/.test(uid) || uid === '12345' || uid === '123456789') continue;
                        if (d.status === 'banned') continue;
                        if (target === 'with_balance' && (parseFloat(d.balance) || 0) <= 0) continue;
                        uniqueSet.add(uid);
                    }
                } else {
                    const snapshot = await db.collection('users').limit(200).get();
                    snapshot.forEach(doc => {
                        const d = doc.data() || {};
                        const uid = String(d.chatId || doc.id || '').trim();
                        if (!uid || !/^\d+$/.test(uid) || uid === '12345' || uid === '123456789') return;
                        if (d.status === 'banned') return;
                        if (target === 'with_balance' && (parseFloat(d.balance) || 0) <= 0) return;
                        uniqueSet.add(uid);
                    });
                }
            } catch (e) {
                console.warn('Broadcast users fetch error:', e.message);
            }
            recipientIds = Array.from(uniqueSet);
        }

        if (recipientIds.length === 0 && !alsoSendToPayoutChannel) {
            return res.status(400).json({ error: 'No eligible users found for the selected target audience.' });
        }

        let sentCount = 0;
        let failedCount = 0;
        const BATCH_SIZE = 15;

        const sendToSingleChat = async (chatId) => {
            try {
                if (hasPhotoAttachment) {
                    const photoSource = cachedTelegramPhotoFileId || photoUploadBuffer || cleanImageUrl;
                    const fileOpts = (!cachedTelegramPhotoFileId && photoUploadBuffer)
                        ? { filename: 'broadcast-banner.jpg', contentType: photoUploadMime }
                        : undefined;
                    // Telegram photo caption limit is 1024 visible chars; if message fits, send as single photo+caption
                    if (rawMessage.length <= 980) {
                        const sentMsg = await bot.sendPhoto(chatId, photoSource, {
                            caption: finalHtmlMessage,
                            parse_mode: 'HTML',
                            ...replyMarkupObj
                        }, fileOpts);
                        if (!cachedTelegramPhotoFileId && sentMsg?.photo?.length > 0) {
                            cachedTelegramPhotoFileId = sentMsg.photo[sentMsg.photo.length - 1].file_id;
                        }
                        return true;
                    } else {
                        // Message exceeds 1024 caption limit -> send photo first, then full formatted message
                        const sentPhoto = await bot.sendPhoto(chatId, photoSource, {}, fileOpts);
                        if (!cachedTelegramPhotoFileId && sentPhoto?.photo?.length > 0) {
                            cachedTelegramPhotoFileId = sentPhoto.photo[sentPhoto.photo.length - 1].file_id;
                        }
                        await bot.sendMessage(chatId, finalHtmlMessage, sendOpts);
                        return true;
                    }
                } else {
                    await bot.sendMessage(chatId, finalHtmlMessage, sendOpts);
                    return true;
                }
            } catch (err) {
                // Fallback if admin wrote unclosed HTML tags or photo caption failed
                if (err.message && (err.message.includes('can\'t parse entities') || err.message.includes('caption is too long'))) {
                    try {
                        if (hasPhotoAttachment) {
                            const photoSource = cachedTelegramPhotoFileId || photoUploadBuffer || cleanImageUrl;
                            await bot.sendPhoto(chatId, photoSource, {
                                caption: rawMessage.replace(/<[^>]+>/g, '').slice(0, 950),
                                ...replyMarkupObj
                            }).catch(async () => {
                                await bot.sendMessage(chatId, rawMessage.replace(/<[^>]+>/g, ''), replyMarkupObj);
                            });
                        } else {
                            await bot.sendMessage(chatId, rawMessage.replace(/<[^>]+>/g, ''), replyMarkupObj);
                        }
                        return true;
                    } catch (_) {
                        return false;
                    }
                }
                return false;
            }
        };

        // Throttle safely under Telegram's 30 msg/sec global cap (10 msgs / 550ms ≈ 18 msg/sec)
        const SAFE_BATCH = 10;
        for (let i = 0; i < recipientIds.length; i += SAFE_BATCH) {
            const batch = recipientIds.slice(i, i + SAFE_BATCH);
            const results = await Promise.all(batch.map(uid => sendToSingleChat(uid)));
            for (const ok of results) {
                if (ok) sentCount++;
                else failedCount++;
            }
            if (i + SAFE_BATCH < recipientIds.length) {
                await new Promise(r => setTimeout(r, 550));
            }
        }

        if (target !== 'single') lastMassBroadcastAt = Date.now();
        await payoutQueue.writeImmutableAuditLog({
            actorEmail: req.adminUser?.email || 'master',
            actorRole: 'master',
            action: 'ADMIN_BROADCAST_SEND',
            target: target === 'single' ? String(targetUserId) : 'ALL_USERS',
            ip: getClientIp(req),
            details: { totalTargeted: recipientIds.length, sentCount, failedCount, templateTitle }
        });

        // Payout Channel is strictly reserved for Live Payment Proofs — NEVER send broadcasts there!
        const payoutChannelSent = false;

        const logEntry = {
            id: 'BC' + Date.now().toString().slice(-8),
            templateTitle,
            target,
            totalTargeted: recipientIds.length,
            sentCount,
            failedCount,
            payoutChannelSent,
            preview: rawMessage.slice(0, 180),
            timestamp: Date.now()
        };

        inMemoryBroadcastLogs.unshift(logEntry);
        if (inMemoryBroadcastLogs.length > 25) inMemoryBroadcastLogs.pop();

        try {
            await db.collection('broadcast_logs').doc(logEntry.id).set({
                ...logEntry,
                createdAt: FieldValue.serverTimestamp()
            });
        } catch (e) {}

        res.json({
            success: true,
            message: `Broadcast completed! Delivered to ${sentCount} users (${failedCount} unreachable/blocked).`,
            totalTargeted: recipientIds.length,
            sentCount,
            failedCount,
            payoutChannelSent,
            log: logEntry
        });
    } catch (e) {
        console.error('Broadcast send error:', e);
        res.status(500).json({ error: e.message });
    } finally {
        if (lockedBroadcast) isBroadcastInFlight = false;
    }
});
// Serve Admin Frontend

// Serve MiniApp on /app with anti-cache headers for HTML
app.get(['/banner-maruf.png', '/app/banner-maruf.png'], (req, res) => res.sendFile(path.join(__dirname, 'miniapp/public/banner-maruf.png')));
app.get(['/frame-maruf.png', '/app/frame-maruf.png'], (req, res) => res.sendFile(path.join(__dirname, 'miniapp/public/frame-maruf.png')));

// Cache Base64 payment logos for ultra-fast dynamic Payout Receipt Card generation
let cachedPayoutCardLogos = null;
function getPayoutCardLogos() {
    if (cachedPayoutCardLogos) return cachedPayoutCardLogos;
    const loadB64 = (relPath) => {
        try {
            return 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, relPath)).toString('base64');
        } catch (e) {
            return '';
        }
    };
    cachedPayoutCardLogos = {
        bkash: loadB64('miniapp/public/bkash.png'),
        nagad: loadB64('miniapp/public/nagad.png'),
        tp: loadB64('miniapp/public/trustpay-tp-logo.png')
    };
    return cachedPayoutCardLogos;
}

async function generatePayoutCardPngBuffer(params = {}) {
    const sharp = require('sharp');
    const logos = getPayoutCardLogos();
    const rawMethod = String(params.method || 'BKASH').toUpperCase();
    const isNagad = rawMethod.includes('NAGAD');
    const methodLabel = isNagad ? 'Nagad' : 'bKash';

    const rawAmtNum = parseFloat(String(params.amount || '1000').replace(/,/g, '')) || 0;
    const formattedAmt = rawAmtNum % 1 === 0
        ? rawAmtNum.toLocaleString('en-US', { maximumFractionDigits: 0 })
        : rawAmtNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const rawReqNum = parseFloat(String(params.reqAmount || rawAmtNum).replace(/,/g, '')) || rawAmtNum;
    const formattedReq = rawReqNum % 1 === 0
        ? rawReqNum.toLocaleString('en-US', { maximumFractionDigits: 0 })
        : rawReqNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const cleanXml = (str) => String(str || '')
        .replace(/[^\x20-\x7E]/g, '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .trim();

    const accountStr = cleanXml(params.account || (isNagad ? '0187***320' : '0175***580')) || '017****000';
    const customerName = cleanXml(params.name || 'Verified User').slice(0, 22) || 'Verified User';
    const uidStr = cleanXml(params.uid || '694***22') || 'Verified';
    const timeStr = cleanXml(params.time || '08.11.2026, 02:57 PM BST') || 'Instant Settlement';

    // Distinct luxury color themes: bKash Royal Magenta/Pink vs Nagad Vibrant Orange/Gold
    const theme = isNagad ? {
        bgStart: '#FFFBF5',
        bgMid: '#FFF3E0',
        bgEnd: '#FFE0B2',
        glowPrimary: '#F7941D',
        glowSecondary: '#EA580C',
        accentPrimary: '#EA580C',
        accentDark: '#9A3412',
        accentLight: '#FFF7ED',
        pillBorder: '#FDBA74',
        badgeGradStart: '#F97316',
        badgeGradEnd: '#C2410C',
        ringStroke: '#FB923C',
        logoUri: logos.nagad
    } : {
        bgStart: '#FFF8FB',
        bgMid: '#FCE7F3',
        bgEnd: '#FBCFE8',
        glowPrimary: '#E2136E',
        glowSecondary: '#BE185D',
        accentPrimary: '#E2136E',
        accentDark: '#831843',
        accentLight: '#FDF2F8',
        pillBorder: '#F9A8D4',
        badgeGradStart: '#E2136E',
        badgeGradEnd: '#9D174D',
        ringStroke: '#F472B6',
        logoUri: logos.bkash
    };

    const svg = `<svg width="1200" height="630" viewBox="0 0 1200 630" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
        <linearGradient id="fullCardGrad" x1="0" y1="0" x2="1200" y2="630" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="62%" stop-color="#FFFFFF"/>
            <stop offset="100%" stop-color="${theme.bgMid}"/>
        </linearGradient>
        <linearGradient id="topRightBadge" x1="720" y1="48" x2="1144" y2="196" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${theme.badgeGradStart}"/>
            <stop offset="100%" stop-color="${theme.badgeGradEnd}"/>
        </linearGradient>
        <linearGradient id="topBarGrad" x1="0" y1="0" x2="1200" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="${theme.badgeGradStart}"/>
            <stop offset="50%" stop-color="${theme.glowPrimary}"/>
            <stop offset="100%" stop-color="${theme.badgeGradEnd}"/>
        </linearGradient>
        <radialGradient id="rightGlowOrb" cx="0.84" cy="0.52" r="0.48">
            <stop offset="0%" stop-color="${theme.glowPrimary}" stop-opacity="0.22"/>
            <stop offset="60%" stop-color="${theme.glowSecondary}" stop-opacity="0.08"/>
            <stop offset="100%" stop-color="${theme.glowPrimary}" stop-opacity="0"/>
        </radialGradient>
        <filter id="badgeShadow" x="696" y="32" width="472" height="190" filterUnits="userSpaceOnUse">
            <feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="${theme.badgeGradEnd}" flood-opacity="0.28"/>
        </filter>
        <clipPath id="bigEmblemClip">
            <circle cx="980" cy="352" r="82"/>
        </clipPath>
        <clipPath id="tpClip">
            <rect x="854" y="544" width="40" height="40" rx="10"/>
        </clipPath>
    </defs>

    <!-- Full-Bleed Card Background (0 outer margin so the card fills 100% of Telegram's preview box like Tonviewer) -->
    <rect width="1200" height="630" fill="url(#fullCardGrad)"/>
    <rect width="1200" height="630" fill="url(#rightGlowOrb)"/>
    <rect x="0" y="0" width="1200" height="12" fill="url(#topBarGrad)"/>

    <!-- Decorative Right Emblem Circles -->
    <circle cx="980" cy="352" r="116" fill="${theme.accentLight}" fill-opacity="0.7" stroke="${theme.pillBorder}" stroke-width="2" stroke-dasharray="8 6"/>
    <circle cx="980" cy="352" r="98" fill="#FFFFFF" fill-opacity="0.95" stroke="${theme.ringStroke}" stroke-width="2.5" stroke-opacity="0.5"/>
    <circle cx="980" cy="352" r="84" fill="#FFFFFF" stroke="${theme.pillBorder}" stroke-width="2.5"/>
    ${theme.logoUri ? `<image href="${theme.logoUri}" x="908" y="280" width="144" height="144" preserveAspectRatio="xMidYMid contain" clip-path="url(#bigEmblemClip)"/>` : ''}

    <!-- TOP-LEFT: Gateway Brand Header -->
    <rect x="56" y="52" width="100" height="100" rx="26" fill="#FFFFFF" stroke="${theme.pillBorder}" stroke-width="3"/>
    ${theme.logoUri ? `<image href="${theme.logoUri}" x="66" y="62" width="80" height="80" preserveAspectRatio="xMidYMid contain"/>` : ''}

    <text x="178" y="96" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="38" font-weight="900" fill="#0F172A">${methodLabel} Cashout</text>
    <rect x="178" y="114" width="286" height="36" rx="18" fill="${theme.accentLight}" stroke="${theme.pillBorder}" stroke-width="1.8"/>
    <circle cx="198" cy="132" r="6" fill="${theme.accentPrimary}"/>
    <text x="214" y="138" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="16" font-weight="800" letter-spacing="0.8" fill="${theme.accentDark}">INSTANT VERIFIED PAYOUT</text>

    <!-- TOP-RIGHT CORNER: Prominent Luxury Amount Display -->
    <g filter="url(#badgeShadow)">
        <rect x="720" y="48" width="424" height="134" rx="30" fill="url(#topRightBadge)" stroke="#FFFFFF" stroke-width="3"/>
    </g>
    <text x="932" y="88" text-anchor="middle" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="16" font-weight="800" letter-spacing="2.2" fill="#FFFFFF" fill-opacity="0.92">SENT PAYOUT AMOUNT</text>
    <text x="932" y="152" text-anchor="middle" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="56" font-weight="900" fill="#FFFFFF">${formattedAmt} BDT</text>

    <!-- MIDDLE-LEFT: Huge Explorer Amount & Transfer Route (Tonviewer Style) -->
    <text x="56" y="280" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="88" font-weight="900" fill="#0F172A">${formattedAmt} BDT</text>

    <!-- Sender -> Receiver Route Line with Bold Vector Arrow -->
    <text x="56" y="358" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="40" font-weight="700" fill="#334155">TrustPay</text>
    <path d="M242 344 H286 M273 331 L287 344 L273 357" stroke="${theme.accentPrimary}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="308" y="358" font-family="Courier New, monospace, Arial" font-size="42" font-weight="800" fill="#0F172A">${accountStr}</text>

    <!-- Customer & Success Status Row -->
    <rect x="56" y="402" width="204" height="62" rx="18" fill="#DCFCE7" stroke="#86EFAC" stroke-width="2"/>
    <circle cx="92" cy="433" r="9" fill="#16A34A"/>
    <text x="114" y="443" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="30" font-weight="800" fill="#15803D">Success</text>

    <rect x="278" y="402" width="510" height="62" rx="18" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/>
    <text x="306" y="442" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="26" font-weight="700" fill="#334155">User: ${customerName} (${uidStr})</text>

    <!-- Divider Line -->
    <line x1="56" y1="512" x2="1144" y2="512" stroke="#E2E8F0" stroke-width="2.5"/>

    <!-- BOTTOM BAR: Timestamp on Left, TrustPay Payout on Right -->
    <text x="56" y="574" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="26" font-weight="600" fill="#64748B">Transaction · ${timeStr} · Req: ${formattedReq} BDT</text>

    ${logos.tp ? `<image href="${logos.tp}" x="854" y="544" width="40" height="40" preserveAspectRatio="xMidYMid cover" clip-path="url(#tpClip)"/>` : ''}
    <text x="1144" y="575" text-anchor="end" font-family="Arial, Helvetica, DejaVu Sans, sans-serif" font-size="29" font-weight="800" fill="#475569">TrustPay Payout</text>
</svg>`;

    return await sharp(Buffer.from(svg)).png({ quality: 95 }).toBuffer();
}

app.get('/api/payout-card.png', async (req, res) => {
    try {
        const pngBuffer = await generatePayoutCardPngBuffer(req.query || {});
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.send(pngBuffer);
    } catch (err) {
        console.error('Error generating payout-card.png:', err.message);
        return res.status(500).end();
    }
});

app.get('/payout-proof', (req, res) => {
    const rawMethod = String(req.query.method || 'BKASH').toUpperCase();
    const isNagad = rawMethod.includes('NAGAD');
    const methodLabel = isNagad ? 'Nagad' : 'bKash';
    const rawAmt = parseFloat(String(req.query.amount || '1000').replace(/,/g, '')) || 0;
    const amount = rawAmt % 1 === 0 ? rawAmt.toFixed(0) : rawAmt.toFixed(2);
    const rawReq = parseFloat(String(req.query.reqAmount || rawAmt).replace(/,/g, '')) || rawAmt;
    const reqAmount = rawReq % 1 === 0 ? rawReq.toFixed(0) : rawReq.toFixed(2);
    const account = String(req.query.account || (isNagad ? '0187***320' : '0175***580')).replace(/[<>"'&]/g, '');
    const name = String(req.query.name || 'Verified User').replace(/[<>"'&]/g, '');
    const uid = String(req.query.uid || 'Verified').replace(/[<>"'&]/g, '');
    const time = String(req.query.time || 'Instant').replace(/[<>"'&]/g, '');

    const publicOrigin = (process.env.RENDER_EXTERNAL_URL || 'https://trustpay-bot.com').replace(/\/$/, '');
    const qs = new URLSearchParams({
        method: rawMethod,
        amount,
        reqAmount,
        account,
        name,
        uid,
        time,
        v: String(req.query.v || Date.now())
    }).toString();
    const cardImageUrl = `${publicOrigin}/api/payout-card.png?${qs}`;
    const pageUrl = `${publicOrigin}/payout-proof?${qs}`;

    const ogSiteName = `${methodLabel} Explorer`;
    const ogTitle = `Transaction · ৳${amount} BDT → ${account}`;
    const ogDesc = `Track verified mobile financial payouts and instant automated wallet settlements on TrustPay.`;
    const accentHex = isNagad ? '#EA580C' : '#E2136E';

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${ogTitle}</title>
    <meta name="description" content="${ogDesc}" />
    <meta name="theme-color" content="${accentHex}" />
    <meta property="og:site_name" content="${ogSiteName}" />
    <meta property="og:title" content="${ogTitle}" />
    <meta property="og:description" content="${ogDesc}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${pageUrl}" />
    <meta property="og:image" content="${cardImageUrl}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${ogTitle}" />
    <meta name="twitter:description" content="${ogDesc}" />
    <meta name="twitter:image" content="${cardImageUrl}" />
    <style>
        body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0f172a; color: #f8fafc; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; padding: 20px; box-sizing: border-box; }
        .wrap { max-width: 680px; width: 100%; background: #1e293b; border: 1px solid #334155; border-radius: 24px; padding: 24px; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5); text-align: center; }
        .card-img { width: 100%; height: auto; border-radius: 16px; border: 1px solid rgba(255,255,255,0.1); margin-bottom: 20px; }
        .btn { display: inline-block; background: linear-gradient(135deg, ${accentHex}, #7c3aed); color: #fff; text-decoration: none; font-weight: 800; padding: 14px 28px; border-radius: 14px; font-size: 16px; }
    </style>
</head>
<body>
    <div class="wrap">
        <img class="card-img" src="${cardImageUrl}" alt="Payout Proof" />
        <a class="btn" href="https://t.me/TrustPay_app">🚀 Open TrustPay Bot</a>
    </div>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    return res.send(html);
});

app.use('/app', (req, res, next) => {
    if (req.path === '/' || req.path === '' || req.path.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
    }
    next();
});
app.use('/app', express.static(path.join(__dirname, 'miniapp/dist'), {
    setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
        } else {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
    }
}));

app.get('/api/miniapp/history/:userId', async (req, res) => {
    try {
        const rawUserId = req.params.userId;
        const numUserId = parseInt(rawUserId);
        if (!numUserId || isNaN(numUserId) || numUserId === 123456789) {
            return res.json({ success: true, history: [] });
        }
        // ⛔ DO NOT MODIFY / DO NOT REMOVE — CRITICAL ZERO-TRUST SECURITY GUARD (Anti-IDOR & Anti-Read-Burn)
        // Prevents unauthenticated attackers from scraping other users' transactions or burning 280 Firestore reads/req!
        if (!verifyRequestCallerIdentity(req, numUserId)) {
            return res.status(403).json({ error: 'অননুমোদিত রিকোয়েস্ট (Identity Verification Failed)' });
        }
        const strUserId = rawUserId.toString();
        const userIds = [numUserId, strUserId].filter(Boolean);
        
        // Fast 30-second memory cache to eliminate repeated Firestore reads on page switches
        const forceFresh = req.query._nocache === '1' || req.query.fresh === '1';
        if (!forceFresh) {
            const cached = userHistoryMemoryCache.get(strUserId);
            if (cached && (Date.now() - cached.ts < 30000) && Array.isArray(cached.data)) {
                return res.json({ success: true, history: cached.data });
            }
        }

        const history = [];

        // Parallelize all Firestore queries with .limit(25) to prevent unbounded read charges
        const userDocPromise = allUsersMasterData[strUserId]
            ? Promise.resolve({ status: 'fulfilled', value: { exists: true, data: () => allUsersMasterData[strUserId] } })
            : db.collection('users').doc(strUserId).get().then(v => ({ status: 'fulfilled', value: v })).catch(e => ({ status: 'rejected', reason: e }));

        const [buysRes, sellsRes, depRes, withRes, userDocRes, trfSentRes, trfRecvRes] = await Promise.all([
            db.collection('miniapp_buys').where('userId', 'in', userIds).limit(70).get().then(v => ({ status: 'fulfilled', value: v })).catch(e => ({ status: 'rejected', reason: e })),
            db.collection('miniapp_sells').where('userId', 'in', userIds).limit(70).get().then(v => ({ status: 'fulfilled', value: v })).catch(e => ({ status: 'rejected', reason: e })),
            db.collection('deposits').where('userId', 'in', userIds).limit(40).get().then(v => ({ status: 'fulfilled', value: v })).catch(e => ({ status: 'rejected', reason: e })),
            db.collection('fiat_withdrawals').where('userId', 'in', userIds).limit(40).get().then(v => ({ status: 'fulfilled', value: v })).catch(e => ({ status: 'rejected', reason: e })),
            userDocPromise,
            db.collection('p2p_transfers').where('senderId', '==', strUserId).limit(30).get().then(v => ({ status: 'fulfilled', value: v })).catch(e => ({ status: 'rejected', reason: e })),
            db.collection('p2p_transfers').where('receiverId', '==', strUserId).limit(30).get().then(v => ({ status: 'fulfilled', value: v })).catch(e => ({ status: 'rejected', reason: e }))
        ]);

        // 0. P2P Money Transfers (Sent & Received)
        if (trfSentRes.status === 'fulfilled' && trfSentRes.value) {
            trfSentRes.value.forEach(doc => {
                const data = doc.data();
                history.push({
                    id: doc.id,
                    type: 'transfer_sent',
                    asset: 'BDT',
                    amount: data.amount,
                    receiverName: data.receiverName,
                    receiverMbsId: data.receiverMbsId,
                    receiverId: data.receiverId,
                    status: data.status || 'completed',
                    timestamp: data.timestamp || data.createdAt || Date.now()
                });
            });
        }
        if (trfRecvRes.status === 'fulfilled' && trfRecvRes.value) {
            trfRecvRes.value.forEach(doc => {
                const data = doc.data();
                history.push({
                    id: doc.id,
                    type: 'transfer_received',
                    asset: 'BDT',
                    amount: data.amount,
                    senderName: data.senderName,
                    senderMbsId: data.senderMbsId,
                    senderId: data.senderId,
                    status: data.status || 'completed',
                    timestamp: data.timestamp || data.createdAt || Date.now()
                });
            });
        }

        // 1. Miniapp Buys & Add Money
        if (buysRes.status === 'fulfilled' && buysRes.value) {
            buysRes.value.forEach(doc => {
                const data = doc.data();
                history.push({ 
                    id: doc.id, 
                    type: data.type || 'buy', 
                    ...data 
                });
            });
        }

        // 2. Miniapp Sells
        if (sellsRes.status === 'fulfilled' && sellsRes.value) {
            sellsRes.value.forEach(doc => {
                const data = doc.data();
                // Never return failed or cancelled sells in user-facing notifications / transaction history
                if (data.status === 'failed' || data.status === 'cancelled') {
                    return;
                }
                history.push({ 
                    id: doc.id, 
                    type: 'sell', 
                    ...data 
                });
            });
        }

        // 3. Deposits collection (if not already captured)
        if (depRes.status === 'fulfilled' && depRes.value) {
            depRes.value.forEach(doc => {
                if (!history.some(h => h.id === doc.id || h.trxId === doc.id)) {
                    const data = doc.data();
                    history.push({
                        id: doc.id,
                        type: 'add_money',
                        amount: data.amount,
                        paymentMethod: data.paymentMethod,
                        trxId: data.trxId || doc.id,
                        status: data.status || 'completed',
                        timestamp: data.timestamp || Date.now()
                    });
                }
            });
        }

        // 4. Fiat Withdrawals collection
        if (withRes.status === 'fulfilled' && withRes.value) {
            withRes.value.forEach(doc => {
                const data = doc.data();
                history.push({
                    id: doc.id,
                    type: 'withdraw',
                    asset: 'BDT',
                    amount: data.amount,
                    fee: data.fee,
                    receiveAmount: data.receiveAmount,
                    method: data.method,
                    number: data.number,
                    status: data.status || 'pending',
                    rejectReason: data.rejectReason || '',
                    timestamp: data.timestamp || data.createdAt || Date.now()
                });
            });
        }

        // 5. Check and sync user's fiatWithdrawPending (Self-healing!)
        if (userDocRes.status === 'fulfilled' && userDocRes.value && userDocRes.value.exists) {
            const userDoc = userDocRes.value;
            if (userDoc.data().fiatWithdrawPending) {
                const p = userDoc.data().fiatWithdrawPending;
                const existing = history.find(h => h.type === 'withdraw' && (h.id === p.id || (p.serial && h.serial === p.serial)));
                if (existing) {
                    if (p.status && p.status !== 'pending') {
                        existing.status = p.status;
                        if (p.rejectReason) existing.rejectReason = p.rejectReason;
                        if (p.id) {
                            db.collection('fiat_withdrawals').doc(p.id).update({
                                status: p.status,
                                ...(p.rejectReason ? { rejectReason: p.rejectReason } : {})
                            }).catch(()=>{});
                        }
                    }
                } else {
                    history.push({
                        id: p.id || 'legacy_withdraw',
                        type: 'withdraw',
                        asset: 'BDT',
                        amount: p.amount,
                        fee: p.fee,
                        receiveAmount: p.receiveAmount,
                        method: p.method,
                        number: p.number,
                        status: p.status || 'pending',
                        rejectReason: p.rejectReason || '',
                        timestamp: p.timestamp || Date.now()
                    });
                }

                // If userDoc says completed or rejected, heal any leftover 'pending' in history
                if (p.status === 'completed' || p.status === 'rejected') {
                    history.forEach(h => {
                        if (h.type === 'withdraw' && h.status === 'pending') {
                            h.status = p.status;
                            if (p.rejectReason) h.rejectReason = p.rejectReason;
                            if (h.id) {
                                db.collection('fiat_withdrawals').doc(h.id).update({
                                    status: p.status,
                                    ...(p.rejectReason ? { rejectReason: p.rejectReason } : {})
                                }).catch(()=>{});
                            }
                        }
                    });
                }
            }
        }
        
        history.sort((a, b) => {
            const getTime = (item) => {
                if (!item) return 0;
                if (item.timestamp?._seconds) return item.timestamp._seconds * 1000;
                if (item.timestamp?.toMillis) return item.timestamp.toMillis();
                if (typeof item.timestamp === 'number') return item.timestamp;
                if (item.timestamp) return new Date(item.timestamp).getTime();
                return 0;
            };
            return getTime(b) - getTime(a);
        });
        
        userHistoryMemoryCache.set(strUserId, { data: history, ts: Date.now() });
        res.json({ success: true, history });
    } catch (e) {
        console.error("History fetch error:", e.message);
        const cached = userHistoryMemoryCache.get(strUserId);
        if (cached && Array.isArray(cached.data)) {
            return res.json({ success: true, history: cached.data });
        }
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/miniapp/support', async (req, res) => {
    try {
        const { userId, name, username, category, subject, message, imageBase64 } = req.body || {};
        if (!message || !String(message).trim()) {
            return res.status(400).json({ error: 'মেসেজ খালি হতে পারে না (Message cannot be empty)' });
        }
        const clientIp = getClientIp(req);
        if (!checkRateLimit(`support_ip_${clientIp}`, 10, 60000)) {
            return res.status(429).json({ error: 'খুব বেশি মেসেজ পাঠানো হয়েছে। দয়া করে ১ মিনিট অপেক্ষা করুন।' });
        }
        const strUid = String(userId || '').trim();
        if (!strUid || !verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ error: 'অননুমোদিত রিকোয়েস্ট (Identity Verification Failed)' });
        }
        if (!checkRateLimit(`support_${strUid}`, 6, 60000)) {
            return res.status(429).json({ error: 'খুব বেশি মেসেজ পাঠানো হয়েছে। দয়া করে ১ মিনিট অপেক্ষা করুন।' });
        }
        if (imageBase64 && typeof imageBase64 === 'string' && imageBase64.length > 7 * 1024 * 1024) {
            return res.status(413).json({ error: 'ইমেজ ফাইলটি অনেক বড় (সর্বোচ্চ ৫ এমবি)।' });
        }

        const trimmedMsg = String(message).trim().slice(0, 1500);
        const cleanCategory = String(category || 'Others').trim().slice(0, 50);
        const cleanSubject = String(subject || `${cleanCategory} Support Request`).trim().slice(0, 120);
        const hasImage = Boolean(imageBase64 && typeof imageBase64 === 'string' && imageBase64.startsWith('data:image/'));

        const ticketRef = await db.collection('support_tickets').add({
            userId: userId || 'Anonymous',
            name: name || 'User',
            username: username || '',
            category: cleanCategory,
            subject: cleanSubject,
            message: trimmedMsg,
            hasAttachment: hasImage,
            status: 'open',
            timestamp: FieldValue.serverTimestamp()
        });

        const config = botConfig || {};
        const supportGroup = config.supportGroupId || '-1003937919229';

        const safeName = escapeHtml(String(name || 'User'));
        const safeUser = username ? '(@' + escapeHtml(String(username).replace('@', '')) + ')' : '';
        const safeCategory = escapeHtml(cleanCategory);
        const safeSubject = escapeHtml(cleanSubject);
        const safeMsg = escapeHtml(trimmedMsg);

        const adminAlert = `<blockquote><b>🎧 নতুন কাস্টমার সাপোর্ট মেসেজ (Customer Support)</b>\n\n` +
            `📂 <b>ক্যাটাগরি:</b> <code>${safeCategory}</code>\n` +
            `📌 <b>বিষয় (Subject):</b> <b>${safeSubject}</b>\n` +
            `👤 <b>ইউজার:</b> <b>${safeName}</b> ${safeUser}\n` +
            `🆔 <b>User ID:</b> <code>${userId || 'N/A'}</code>\n` +
            `🎫 <b>Ticket ID:</b> <code>${ticketRef.id}</code>\n\n` +
            `💬 <b>বিস্তারিত বিবরণ:</b>\n` +
            `${safeMsg}</blockquote>\n\n` +
            `<i>👉 ইউজারের কাছে উত্তর পাঠাতে সরাসরি এই মেসেজে রিপ্লাই (Reply) দিন।</i>`;

        if (bot) {
            if (hasImage) {
                try {
                    const b64Clean = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
                    const imgBuffer = Buffer.from(b64Clean, 'base64');
                    const blob = new Blob([imgBuffer], { type: 'image/jpeg' });
                    
                    const fd = new FormData();
                    fd.append('chat_id', String(supportGroup));
                    fd.append('photo', blob, `support_${ticketRef.id}.jpg`);
                    fd.append('parse_mode', 'HTML');

                    let followUpMsg = null;
                    if (adminAlert.length <= 1020) {
                        fd.append('caption', adminAlert);
                    } else {
                        const shortCaption = `<blockquote><b>🎧 নতুন কাস্টমার সাপোর্ট মেসেজ (Customer Support)</b>\n\n` +
                            `📂 <b>ক্যাটাগরি:</b> <code>${safeCategory}</code>\n` +
                            `📌 <b>বিষয় (Subject):</b> <b>${safeSubject}</b>\n` +
                            `👤 <b>ইউজার:</b> <b>${safeName}</b> ${safeUser}\n` +
                            `🆔 <b>User ID:</b> <code>${userId || 'N/A'}</code>\n` +
                            `🎫 <b>Ticket ID:</b> <code>${ticketRef.id}</code></blockquote>\n` +
                            `<i>👉 বিবরণ দেখতে নিচের মেসেজটি পড়ুন:</i>`;
                        fd.append('caption', shortCaption);
                        followUpMsg = `<blockquote>💬 <b>বিস্তারিত বিবরণ:</b>\n${safeMsg}</blockquote>\n\n` +
                            `<i>👉 ইউজারের কাছে উত্তর পাঠাতে সরাসরি এই মেসেজে রিপ্লাই (Reply) দিন।</i>`;
                    }

                    const tgRes = await fetch(`https://api.telegram.org/bot${token || process.env.BOT_TOKEN}/sendPhoto`, {
                        method: 'POST',
                        body: fd
                    });
                    const tgJson = await tgRes.json();

                    if (!tgJson.ok) {
                        console.warn("Support sendPhoto failed, fallback to text:", tgJson.description);
                        bot.sendMessage(supportGroup, adminAlert, { parse_mode: 'HTML' }).catch(err => {
                            console.error("Support Telegram alert error:", err.message);
                        });
                    } else if (followUpMsg) {
                        bot.sendMessage(supportGroup, followUpMsg, {
                            parse_mode: 'HTML',
                            reply_to_message_id: tgJson.result.message_id
                        }).catch(() => {});
                    }
                } catch (photoErr) {
                    console.warn("Support photo send fallback to text:", photoErr.message);
                    bot.sendMessage(supportGroup, adminAlert, { parse_mode: 'HTML' }).catch(err => {
                        console.error("Support Telegram alert error:", err.message);
                    });
                }
            } else {
                bot.sendMessage(supportGroup, adminAlert, { parse_mode: 'HTML' }).catch(err => {
                    console.error("Support Telegram alert error:", err.message);
                });
            }
        }

        res.json({ 
            success: true, 
            message: 'আপনার সাপোর্ট রিকোয়েস্ট সফলভাবে পাঠানো হয়েছে!',
            ticketId: ticketRef.id 
        });
    } catch (e) {
        console.error("Support API error:", e);
        res.status(500).json({ error: e.message });
    }
});

// =========================================================================
// TRUSTPAY MONTHLY GIVEAWAY ENGINE (1-Month Pool, ৳20 Hold, Admin Winner Pick)
// =========================================================================
const GIVEAWAY_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 1 Month (30 days)
const GIVEAWAY_HOLD_BDT = 20;
const GIVEAWAY_MIN_REFERRALS = 2;

function getGiveawayPrizeForRank(rank) {
    const r = parseInt(rank, 10);
    if (r === 1) return 50000;
    if (r === 2) return 15000;
    if (r === 3) return 2000;
    if (r >= 4 && r <= 10) return 20;
    return 0;
}

const GIVEAWAY_DEFAULT_PRIZES = [
    { rank: 1, label: '1st Prize', amountBdt: 50000 },
    { rank: 2, label: '2nd Prize', amountBdt: 15000 },
    { rank: 3, label: '3rd Prize', amountBdt: 2000 },
    { rank: 4, label: '4th–10th Prize (Each)', amountBdt: 20, count: 7 }
];

const GIVEAWAY_CAMPAIGN_CACHE_TTL = 5 * 60 * 1000; // 5 min RAM cache for campaign metadata
const GIVEAWAY_ELIG_UNJOINED_TTL = 3 * 60 * 1000; // 3 min RAM cache for unjoined eligibility scans
const GIVEAWAY_ELIG_JOINED_TTL = 15 * 60 * 1000; // 15 min RAM cache once joined (never re-scans referrals/trades)
const GIVEAWAY_ELIG_JOIN_GRACE_TTL = 10 * 60 * 1000; // 10 min grace cache when clicking Join so join avoids re-scanning 100+ docs
const ADMIN_GIVEAWAY_CACHE_TTL = 3 * 60 * 1000; // 3 min RAM cache for Admin Giveaway panel

let giveawayCampaignCache = { data: null, ts: 0 };
let adminGiveawayCache = { data: null, ts: 0 };

function normalizeGiveawayCampaign(d = {}) {
    return {
        campaignId: d.campaignId || 'season_1',
        seasonNumber: Number(d.seasonNumber || 1),
        title: d.title || 'TrustPay Monthly Mega Giveaway',
        status: d.status || 'active',
        startTime: Number(d.startTime || Date.now()),
        endTime: Number(d.endTime || (Date.now() + GIVEAWAY_DURATION_MS)),
        holdAmountBdt: Number(d.holdAmountBdt || GIVEAWAY_HOLD_BDT),
        minReferrals: Number(d.minReferrals || GIVEAWAY_MIN_REFERRALS),
        totalParticipants: Number(d.totalParticipants || 0),
        holdsReleased: Boolean(d.holdsReleased),
        winners: Array.isArray(d.winners) ? d.winners : [],
        completedAt: d.completedAt || null,
        prizes: GIVEAWAY_DEFAULT_PRIZES
    };
}

async function getOrCreateGiveawayCampaign(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && giveawayCampaignCache.data && (now - giveawayCampaignCache.ts < GIVEAWAY_CAMPAIGN_CACHE_TTL)) {
        return giveawayCampaignCache.data;
    }
    const ref = db.collection('settings').doc('giveaway_campaign');
    const snap = await ref.get();
    if (snap.exists) {
        const normalized = normalizeGiveawayCampaign(snap.data() || {});
        giveawayCampaignCache = { data: normalized, ts: now };
        return normalized;
    }
    const initial = {
        campaignId: 'season_1',
        seasonNumber: 1,
        title: 'TrustPay Monthly Mega Giveaway',
        status: 'active',
        startTime: now,
        endTime: now + GIVEAWAY_DURATION_MS,
        holdAmountBdt: GIVEAWAY_HOLD_BDT,
        minReferrals: GIVEAWAY_MIN_REFERRALS,
        totalParticipants: 0,
        holdsReleased: false,
        winners: [],
        createdAt: now
    };
    await ref.set(initial);
    const normalized = { ...initial, prizes: GIVEAWAY_DEFAULT_PRIZES };
    giveawayCampaignCache = { data: normalized, ts: now };
    return normalized;
}

async function getFreshUserBalanceAndData(strId) {
    const cachedProfile = userProfileMemoryCache.get(strId);
    if (cachedProfile && (Date.now() - cachedProfile.ts < USER_PROFILE_CACHE_TTL) && cachedProfile.data) {
        return {
            balance: roundBdt(parseFloat(cachedProfile.data.balance || 0)),
            heldBdt: roundBdt(parseFloat(cachedProfile.data.giveawayHoldBdt || 0))
        };
    }
    const userDoc = await db.collection('users').doc(strId).get().catch(() => null);
    const uData = (userDoc && userDoc.exists) ? (userDoc.data() || {}) : {};
    if (userDoc && userDoc.exists && typeof saveUserMasterData === 'function') {
        saveUserMasterData(strId, uData);
    }
    return {
        balance: roundBdt(parseFloat(uData.balance || 0)),
        heldBdt: roundBdt(parseFloat(uData.giveawayHoldBdt || 0))
    };
}

async function computeUserGiveawayEligibility(cleanUserId, campaign, options = {}) {
    const { forceRefresh = false, forJoin = false } = options;
    const strId = String(cleanUserId);
    const cacheKey = `${campaign.campaignId}:${strId}`;
    const now = Date.now();

    const cachedEntry = !forceRefresh ? giveawayUserEligCache.get(cacheKey) : null;
    if (cachedEntry && cachedEntry.data) {
        const ttl = cachedEntry.data.alreadyJoined
            ? GIVEAWAY_ELIG_JOINED_TTL
            : (forJoin ? GIVEAWAY_ELIG_JOIN_GRACE_TTL : GIVEAWAY_ELIG_UNJOINED_TTL);
        if (now - cachedEntry.ts < ttl) {
            const c = cachedEntry.data;
            if (forJoin) {
                return {
                    ...c,
                    balance: 0,
                    heldBdt: 0,
                    balanceOk: true,
                    canJoin: !c.alreadyJoined && campaign.status === 'active' && now < campaign.endTime && c.referralOk && c.tradeOk
                };
            }
            const balInfo = await getFreshUserBalanceAndData(strId);
            const balanceOk = c.alreadyJoined ? true : (balInfo.balance >= (campaign.holdAmountBdt || GIVEAWAY_HOLD_BDT));
            return {
                ...c,
                balance: balInfo.balance,
                heldBdt: balInfo.heldBdt,
                balanceOk,
                canJoin: !c.alreadyJoined && campaign.status === 'active' && now < campaign.endTime && balanceOk && c.referralOk && c.tradeOk
            };
        }
    }

    // Check entry doc first: if user already joined, 0 referral/trade scans are needed!
    const entrySnap = await db.collection('giveaway_entries').doc(`${campaign.campaignId}_${strId}`).get().catch(() => null);
    const joinedEntry = (entrySnap && entrySnap.exists) ? (entrySnap.data() || null) : null;

    if (joinedEntry) {
        const balInfo = forJoin ? { balance: 0, heldBdt: Number(joinedEntry.holdAmountBdt || 0) } : await getFreshUserBalanceAndData(strId);
        const minRefs = campaign.minReferrals || GIVEAWAY_MIN_REFERRALS;
        const referralCount = Number(joinedEntry.referralCount ?? minRefs);
        const completedCryptoBuys = Number(joinedEntry.completedCryptoBuys ?? 0);
        const completedCryptoSells = Number(joinedEntry.completedCryptoSells ?? 0);
        const totalCryptoTrades = Number(joinedEntry.totalCryptoTrades ?? Math.max(1, completedCryptoBuys + completedCryptoSells));

        const cachedCore = {
            referralCount,
            referralOk: true,
            completedCryptoBuys,
            completedCryptoSells,
            totalCryptoTrades,
            tradeOk: true,
            alreadyJoined: true,
            joinedEntry
        };
        giveawayUserEligCache.set(cacheKey, { data: cachedCore, ts: now });

        return {
            ...cachedCore,
            balance: balInfo.balance,
            heldBdt: balInfo.heldBdt,
            balanceOk: true,
            canJoin: false
        };
    }

    // User has not joined yet — query bounded projections on single-field indexes in parallel
    const numId = parseInt(cleanUserId, 10);
    const idCandidates = Number.isFinite(numId) ? [numId, strId] : [strId];

    const [balInfo, refSnap, buysSnap, sellsSnap] = await Promise.all([
        forJoin ? Promise.resolve({ balance: 0, heldBdt: 0 }) : getFreshUserBalanceAndData(strId),
        db.collection('referrals').where('referrerId', 'in', idCandidates).select('status').limit(25).get().catch(() => null),
        db.collection('miniapp_buys').where('userId', 'in', idCandidates).select('status', 'type', 'asset').limit(50).get().catch(() => null),
        db.collection('miniapp_sells').where('userId', 'in', idCandidates).select('status').limit(30).get().catch(() => null)
    ]);

    let validReferrals = 0;
    if (refSnap && !refSnap.empty) {
        refSnap.forEach(doc => {
            const st = (doc.data() || {}).status || 'pending';
            if (st !== 'blocked_clone' && st !== 'rejected_clone') {
                validReferrals++;
            }
        });
    }

    let completedCryptoBuys = 0;
    if (buysSnap && !buysSnap.empty) {
        buysSnap.forEach(doc => {
            const b = doc.data() || {};
            if (b.status === 'completed' && b.type !== 'add_money' && b.asset !== 'BDT') {
                completedCryptoBuys++;
            }
        });
    }

    let completedCryptoSells = 0;
    if (sellsSnap && !sellsSnap.empty) {
        sellsSnap.forEach(doc => {
            const s = doc.data() || {};
            if (s.status === 'completed') {
                completedCryptoSells++;
            }
        });
    }

    const totalCryptoTrades = completedCryptoBuys + completedCryptoSells;
    const minRefs = campaign.minReferrals || GIVEAWAY_MIN_REFERRALS;
    const referralOk = validReferrals >= minRefs;
    const tradeOk = totalCryptoTrades >= 1;
    const balanceOk = forJoin ? true : (balInfo.balance >= (campaign.holdAmountBdt || GIVEAWAY_HOLD_BDT));

    const cachedCore = {
        referralCount: validReferrals,
        referralOk,
        completedCryptoBuys,
        completedCryptoSells,
        totalCryptoTrades,
        tradeOk,
        alreadyJoined: false,
        joinedEntry: null
    };
    giveawayUserEligCache.set(cacheKey, { data: cachedCore, ts: now });

    return {
        ...cachedCore,
        balance: balInfo.balance,
        heldBdt: balInfo.heldBdt,
        balanceOk,
        canJoin: campaign.status === 'active' && Date.now() < campaign.endTime && balanceOk && referralOk && tradeOk
    };
}

// 1. MiniApp: Get Giveaway status & user's 3-step eligibility
app.get('/api/miniapp/giveaway/status', async (req, res) => {
    try {
        const forceRefresh = req.query.refresh === 'true' || req.query.force === '1';
        const campaign = await getOrCreateGiveawayCampaign(forceRefresh);
        const rawUserId = req.query.userId || '';
        const cleanUserId = parseInt(rawUserId, 10);
        const now = Date.now();
        const remainingMs = Math.max(0, campaign.endTime - now);
        const isTimeEnded = now >= campaign.endTime;

        let userStatus = {
            isGuest: true,
            balance: 0,
            heldBdt: 0,
            balanceOk: false,
            referralCount: 0,
            referralOk: false,
            completedCryptoBuys: 0,
            completedCryptoSells: 0,
            totalCryptoTrades: 0,
            tradeOk: false,
            alreadyJoined: false,
            joinedEntry: null,
            canJoin: false
        };

        if (cleanUserId && !isNaN(cleanUserId) && cleanUserId !== 123456789) {
            const elig = await computeUserGiveawayEligibility(cleanUserId, campaign, { forceRefresh });
            userStatus = { isGuest: false, ...elig };
        }

        res.json({
            success: true,
            serverNow: now,
            remainingMs,
            isTimeEnded,
            campaign,
            userStatus
        });
    } catch (e) {
        console.error('Giveaway status error:', e);
        res.status(500).json({ error: e.message });
    }
});

// 2. MiniApp: Join Giveaway (Atomic ৳20 hold + server-verified 2 referrals & 1 trade)
app.post('/api/miniapp/giveaway/join', async (req, res) => {
    const { userId } = req.body || {};
    const cleanUserId = parseInt(userId, 10);
    if (!cleanUserId || isNaN(cleanUserId) || cleanUserId === 123456789) {
        return res.status(400).json({ error: 'Valid Telegram account required.' });
    }
    const strId = String(cleanUserId);

    if (!checkRateLimit(`giveaway_join_${strId}`, 10, 60000)) {
        return res.status(429).json({ error: 'অনুগ্রহ করে অপেক্ষা করুন, খুব দ্রুত চেষ্টা করছেন।' });
    }

    const authValid = verifyRequestCallerIdentity(req, userId);
    if (!authValid) {
        return res.status(401).json({ error: 'নিরাপত্তা যাচাই ব্যর্থ! অনুগ্রহ করে টেলিগ্রাম অ্যাপ থেকে পুনরায় খুলুন।' });
    }

    if (!acquireUserFinancialLock(strId)) {
        return res.status(429).json({ error: 'অনুগ্রহ করে অপেক্ষা করুন, আরেকটি লেনদেন প্রক্রিয়াধীন আছে।' });
    }

    try {
        const campaign = await getOrCreateGiveawayCampaign();
        if (campaign.status !== 'active' || Date.now() >= campaign.endTime) {
            return res.status(400).json({ error: 'এই Giveaway-এর সময়সীমা শেষ হয়ে গেছে।' });
        }

        // Fast cached pre-verify (0 reads if user already opened Giveaway page)
        const preCheck = await computeUserGiveawayEligibility(cleanUserId, campaign, { forJoin: true });
        if (preCheck.alreadyJoined) {
            return res.status(400).json({ error: 'আপনি ইতিমধ্যেই এই Giveaway-তে অংশগ্রহণ করেছেন!' });
        }
        if (!preCheck.referralOk) {
            return res.status(400).json({ error: `অংশগ্রহণের জন্য কমপক্ষে ${campaign.minReferrals}টি রেফারেল প্রয়োজন (বর্তমান: ${preCheck.referralCount}টি)।` });
        }
        if (!preCheck.tradeOk) {
            return res.status(400).json({ error: 'অংশগ্রহণের জন্য অন্তত ১টি সফল Crypto Buy অথবা Crypto Sell সম্পন্ন থাকতে হবে।' });
        }

        const holdAmt = roundBdt(campaign.holdAmountBdt || GIVEAWAY_HOLD_BDT);
        const entryDocRef = db.collection('giveaway_entries').doc(`${campaign.campaignId}_${strId}`);
        const userDocRef = db.collection('users').doc(strId);
        const campaignDocRef = db.collection('settings').doc('giveaway_campaign');

        const result = await db.runTransaction(async (tx) => {
            const [uSnap, eSnap, cSnap] = await Promise.all([
                tx.get(userDocRef),
                tx.get(entryDocRef),
                tx.get(campaignDocRef)
            ]);
            if (eSnap.exists) {
                throw new Error('ALREADY_JOINED');
            }
            const cData = cSnap.exists ? (cSnap.data() || {}) : campaign;
            if ((cData.status || 'active') !== 'active' || Date.now() >= Number(cData.endTime || campaign.endTime)) {
                throw new Error('CAMPAIGN_ENDED');
            }
            if (!uSnap.exists) {
                throw new Error('USER_NOT_FOUND');
            }
            const uData = uSnap.data() || {};
            const isBanned = uData.status === 'banned' || Boolean(uData.isBanned);
            if (isBanned) {
                throw new Error('USER_BANNED');
            }
            const isRestricted = uData.status === 'restricted' && (!uData.restrictedUntil || new Date(uData.restrictedUntil) > new Date());
            if (isRestricted) {
                throw new Error('USER_RESTRICTED');
            }

            const freshBal = roundBdt(parseFloat(uData.balance || 0));
            if (freshBal < holdAmt) {
                throw new Error(`INSUFFICIENT_BALANCE:${freshBal}`);
            }

            const newBal = roundBdt(freshBal - holdAmt);
            const newHold = roundBdt(parseFloat(uData.giveawayHoldBdt || 0) + holdAmt);
            const newTotalParticipants = Number(cData.totalParticipants || 0) + 1;
            const now = Date.now();
            const fullName = [uData.firstName || uData.first_name, uData.lastName || uData.last_name].filter(Boolean).join(' ').trim() || `User ${strId}`;

            const entryData = {
                id: `${campaign.campaignId}_${strId}`,
                campaignId: campaign.campaignId,
                userId: cleanUserId,
                strUserId: strId,
                mbsId: uData.mbsId || generateMbsId(cleanUserId),
                name: fullName,
                username: uData.username || '',
                holdAmountBdt: holdAmt,
                holdStatus: 'held',
                status: 'joined',
                referralCount: preCheck.referralCount,
                completedCryptoBuys: preCheck.completedCryptoBuys,
                completedCryptoSells: preCheck.completedCryptoSells,
                totalCryptoTrades: preCheck.totalCryptoTrades,
                wonRank: null,
                prizeBdt: 0,
                joinedAt: now
            };

            tx.update(userDocRef, {
                balance: newBal,
                giveawayHoldBdt: newHold,
                updatedAt: now
            });
            tx.set(entryDocRef, entryData);
            tx.set(campaignDocRef, {
                totalParticipants: newTotalParticipants
            }, { merge: true });

            return { newBal, newHold, newTotalParticipants, entryData };
        });

        // Update all RAM caches consistently without erasing the fresh joined state
        userProfileMemoryCache.delete(strId);
        userHistoryMemoryCache.delete(strId);
        if (allUsersMasterData[strId]) {
            allUsersMasterData[strId].balance = result.newBal;
            allUsersMasterData[strId].giveawayHoldBdt = result.newHold;
        }
        if (giveawayCampaignCache.data && giveawayCampaignCache.data.campaignId === campaign.campaignId) {
            giveawayCampaignCache.data = {
                ...giveawayCampaignCache.data,
                totalParticipants: result.newTotalParticipants
            };
            giveawayCampaignCache.ts = Date.now();
        }
        giveawayUserEligCache.set(`${campaign.campaignId}:${strId}`, {
            data: {
                referralCount: preCheck.referralCount,
                referralOk: true,
                completedCryptoBuys: preCheck.completedCryptoBuys,
                completedCryptoSells: preCheck.completedCryptoSells,
                totalCryptoTrades: preCheck.totalCryptoTrades,
                tradeOk: true,
                alreadyJoined: true,
                joinedEntry: result.entryData
            },
            ts: Date.now()
        });
        if (adminGiveawayCache.data && adminGiveawayCache.data.campaign?.campaignId === campaign.campaignId) {
            const prevParticipants = Array.isArray(adminGiveawayCache.data.participants) ? adminGiveawayCache.data.participants : [];
            if (!prevParticipants.some(p => String(p.userId || p.strUserId) === strId)) {
                adminGiveawayCache.data = {
                    ...adminGiveawayCache.data,
                    campaign: {
                        ...adminGiveawayCache.data.campaign,
                        totalParticipants: result.newTotalParticipants
                    },
                    totalHeldBdt: roundBdt(Number(adminGiveawayCache.data.totalHeldBdt || 0) + holdAmt),
                    participants: [result.entryData, ...prevParticipants]
                };
                adminGiveawayCache.ts = Date.now();
            }
        }

        res.json({
            success: true,
            message: `🎉 অভিনন্দন! ৳${holdAmt.toFixed(2)} হোল্ড করে আপনি সফলভাবে Giveaway-তে জয়েন করেছেন।`,
            balance: result.newBal,
            giveawayHoldBdt: result.newHold,
            totalParticipants: result.newTotalParticipants,
            entry: result.entryData
        });
    } catch (e) {
        const msg = String(e?.message || '');
        if (msg === 'ALREADY_JOINED') return res.status(400).json({ error: 'আপনি ইতিমধ্যেই Giveaway-তে অংশগ্রহণ করেছেন!' });
        if (msg === 'CAMPAIGN_ENDED') return res.status(400).json({ error: 'Giveaway-এর সময়সীমা শেষ হয়ে গেছে।' });
        if (msg === 'USER_NOT_FOUND') return res.status(404).json({ error: 'ইউজার অ্যাকাউন্ট খুঁজে পাওয়া যায়নি।' });
        if (msg === 'USER_BANNED') return res.status(403).json({ error: 'আপনার অ্যাকাউন্টটি স্থায়ীভাবে নিষিদ্ধ করা হয়েছে।' });
        if (msg === 'USER_RESTRICTED') return res.status(403).json({ error: 'আপনার অ্যাকাউন্টটি বর্তমানে রেস্ট্রিক্ট করা রয়েছে।' });
        if (msg.startsWith('INSUFFICIENT_BALANCE:')) {
            return res.status(400).json({ error: `জয়েন করতে আপনার অ্যাকাউন্টে কমপক্ষে ৳${GIVEAWAY_HOLD_BDT}.00 ব্যালেন্স থাকতে হবে।` });
        }
        console.error('Giveaway join error:', e);
        res.status(500).json({ error: 'সার্ভারে সমস্যা হয়েছে, কিছুক্ষণ পর আবার চেষ্টা করুন।' });
    } finally {
        releaseUserFinancialLock(strId);
    }
});

// 3. Admin: Get Giveaway Campaign, Participants & Winners (3-min RAM cache, ?refresh=true bypasses)
app.get('/api/admin/giveaway', requireAdminAuth, async (req, res) => {
    try {
        const now = Date.now();
        const forceRefresh = req.query.refresh === 'true' || req.query.force === '1';
        if (!forceRefresh && adminGiveawayCache.data && (now - adminGiveawayCache.ts < ADMIN_GIVEAWAY_CACHE_TTL)) {
            return res.json({
                ...adminGiveawayCache.data,
                serverNow: now,
                cached: true
            });
        }

        const campaign = await getOrCreateGiveawayCampaign(forceRefresh);
        const entriesSnap = await db.collection('giveaway_entries')
            .where('campaignId', '==', campaign.campaignId)
            .get();

        const participants = [];
        let totalHeldBdt = 0;
        entriesSnap.forEach(doc => {
            const d = doc.data() || {};
            if (d.holdStatus === 'held') {
                totalHeldBdt = roundBdt(totalHeldBdt + parseFloat(d.holdAmountBdt || 0));
            }
            participants.push(d);
        });
        participants.sort((a, b) => (b.joinedAt || 0) - (a.joinedAt || 0));

        const payload = {
            success: true,
            serverNow: Date.now(),
            campaign,
            totalHeldBdt,
            participants
        };
        adminGiveawayCache = { data: payload, ts: Date.now() };
        res.json(payload);
    } catch (e) {
        console.error('Admin giveaway fetch error:', e);
        res.status(500).json({ error: e.message });
    }
});

// 4. Admin: Adjust Giveaway Config / End Time / Start New Season
app.post('/api/admin/giveaway/config', requireAdminAuth, async (req, res) => {
    try {
        const { action, title, durationDays, endTime } = req.body || {};
        const campaign = await getOrCreateGiveawayCampaign(true);
        const ref = db.collection('settings').doc('giveaway_campaign');
        const now = Date.now();

        if (action === 'new_season') {
            if (campaign.status === 'active' && campaign.totalParticipants > 0 && !campaign.holdsReleased) {
                return res.status(400).json({ error: 'নতুন সিজন শুরু করার আগে বর্তমান সিজনের Winner সিলেক্ট করে সবার হোল্ডকৃত ৳20 রিলিজ করুন।' });
            }
            const nextSeason = Number(campaign.seasonNumber || 1) + 1;
            const days = Math.max(1, Math.min(90, parseInt(durationDays, 10) || 30));
            const nextData = {
                campaignId: `season_${nextSeason}_${now}`,
                seasonNumber: nextSeason,
                title: (title || `TrustPay Monthly Mega Giveaway S${nextSeason}`).trim(),
                status: 'active',
                startTime: now,
                endTime: now + days * 24 * 60 * 60 * 1000,
                holdAmountBdt: GIVEAWAY_HOLD_BDT,
                minReferrals: GIVEAWAY_MIN_REFERRALS,
                totalParticipants: 0,
                holdsReleased: false,
                winners: [],
                completedAt: null,
                createdAt: now
            };
            await ref.set(nextData);
            const normalized = { ...nextData, prizes: GIVEAWAY_DEFAULT_PRIZES };
            giveawayCampaignCache = { data: normalized, ts: Date.now() };
            adminGiveawayCache = { data: null, ts: 0 };
            giveawayUserEligCache.clear();
            return res.json({ success: true, campaign: normalized });
        }

        const updates = {};
        if (typeof title === 'string' && title.trim()) updates.title = title.trim();
        if (action === 'end_now') {
            updates.endTime = now - 1000;
        } else if (endTime && Number.isFinite(Number(endTime))) {
            updates.endTime = Number(endTime);
        } else if (durationDays && Number.isFinite(Number(durationDays))) {
            const d = Math.max(1, Math.min(90, Number(durationDays)));
            updates.endTime = now + d * 24 * 60 * 60 * 1000;
        }
        await ref.set(updates, { merge: true });
        const updated = await getOrCreateGiveawayCampaign(true);
        adminGiveawayCache = { data: null, ts: 0 };
        res.json({ success: true, campaign: updated });
    } catch (e) {
        console.error('Admin giveaway config error:', e);
        res.status(500).json({ error: e.message });
    }
});

// 5. Admin: Finalize Giveaway Winners (1st-10th), Credit Prizes & Release All Held ৳20
app.post('/api/admin/giveaway/finalize', requireAdminAuth, async (req, res) => {
    try {
        const { winners = [], allowEarlyFinalize = false } = req.body || {};
        const campaign = await getOrCreateGiveawayCampaign(true);

        if (campaign.status === 'completed' || campaign.holdsReleased) {
            return res.status(400).json({ error: 'এই Giveaway ইতিমধ্যেই সম্পন্ন হয়েছে এবং পুরস্কার বিতরণ করা হয়েছে।' });
        }
        if (Date.now() < campaign.endTime && !allowEarlyFinalize) {
            return res.status(400).json({ error: '১ মাসের Giveaway সময়সীমা এখনো শেষ হয়নি। সময় শেষ হওয়ার পর Winner সিলেক্ট করুন (অথবা Override অন করুন)।' });
        }

        const entriesSnap = await db.collection('giveaway_entries')
            .where('campaignId', '==', campaign.campaignId)
            .get();

        const entriesMap = new Map();
        entriesSnap.forEach(doc => {
            const d = doc.data() || {};
            entriesMap.set(String(d.userId || d.strUserId), { docRef: doc.ref, ...d });
        });

        const maxRequiredSlots = Math.min(10, entriesMap.size);
        if (entriesMap.size === 0) {
            // No participants — just mark completed cleanly
            await db.collection('settings').doc('giveaway_campaign').set({
                status: 'completed',
                holdsReleased: true,
                completedAt: Date.now(),
                winners: []
            }, { merge: true });
            giveawayCampaignCache = { data: null, ts: 0 };
            adminGiveawayCache = { data: null, ts: 0 };
            giveawayUserEligCache.clear();
            return res.json({ success: true, message: 'কোনো অংশগ্রহণকারী ছিল না, ক্যাম্পেইন ক্লোজ করা হয়েছে।', winners: [] });
        }

        if (!Array.isArray(winners) || winners.length < maxRequiredSlots) {
            return res.status(400).json({ error: `১ম থেকে ${maxRequiredSlots}ম স্থান পর্যন্ত সবগুলো ইউনিক Winner সিলেক্ট করুন।` });
        }

        const seenWinnerIds = new Set();
        const winnerByUserId = new Map();
        const finalizedWinners = [];

        const sortedSelections = [...winners]
            .filter(w => w && w.userId && parseInt(w.rank, 10) >= 1 && parseInt(w.rank, 10) <= 10)
            .sort((a, b) => parseInt(a.rank, 10) - parseInt(b.rank, 10));

        for (const sel of sortedSelections) {
            const rank = parseInt(sel.rank, 10);
            const uidStr = String(sel.userId).trim();
            if (seenWinnerIds.has(uidStr)) {
                return res.status(400).json({ error: `একই ইউজার (${uidStr}) একাধিকবার Winner হতে পারবেন না।` });
            }
            const entry = entriesMap.get(uidStr);
            if (!entry) {
                return res.status(400).json({ error: `ইউজার ${uidStr} এই Giveaway-তে অংশগ্রহণ করেননি।` });
            }
            seenWinnerIds.add(uidStr);
            const prizeBdt = getGiveawayPrizeForRank(rank);
            const winRecord = {
                rank,
                userId: entry.userId,
                mbsId: entry.mbsId || '',
                name: entry.name || `User ${uidStr}`,
                username: entry.username || '',
                prizeBdt
            };
            winnerByUserId.set(uidStr, winRecord);
            finalizedWinners.push(winRecord);
        }

        const now = Date.now();
        const notifications = [];

        // Atomically credit prize & release ৳20 hold for EVERY participant
        for (const [uidStr, entry] of entriesMap.entries()) {
            const winInfo = winnerByUserId.get(uidStr) || null;
            const prizeBdt = winInfo ? roundBdt(winInfo.prizeBdt) : 0;
            const userDocRef = db.collection('users').doc(uidStr);

            await db.runTransaction(async (tx) => {
                const [uSnap, eSnap] = await Promise.all([tx.get(userDocRef), tx.get(entry.docRef)]);
                const eData = eSnap.exists ? (eSnap.data() || {}) : entry;
                const holdToRelease = eData.holdStatus === 'held' ? roundBdt(parseFloat(eData.holdAmountBdt || 0)) : 0;

                if (uSnap.exists) {
                    const uData = uSnap.data() || {};
                    const curBal = roundBdt(parseFloat(uData.balance || 0));
                    const curHold = roundBdt(parseFloat(uData.giveawayHoldBdt || 0));
                    const curPrizeTotal = roundBdt(parseFloat(uData.giveawayPrizeWonBdt || 0));

                    tx.update(userDocRef, {
                        balance: roundBdt(curBal + holdToRelease + prizeBdt),
                        giveawayHoldBdt: Math.max(0, roundBdt(curHold - holdToRelease)),
                        giveawayPrizeWonBdt: roundBdt(curPrizeTotal + prizeBdt),
                        updatedAt: now
                    });
                }

                tx.update(entry.docRef, {
                    holdStatus: 'released',
                    releasedAt: now,
                    status: winInfo ? 'winner' : 'completed',
                    wonRank: winInfo ? winInfo.rank : null,
                    prizeBdt
                });
            });

            invalidateUserProfileCache(uidStr);
            notifications.push({ uidStr, winInfo, holdAmountBdt: entry.holdAmountBdt || GIVEAWAY_HOLD_BDT });
        }

        await db.collection('settings').doc('giveaway_campaign').set({
            status: 'completed',
            holdsReleased: true,
            completedAt: now,
            winners: finalizedWinners
        }, { merge: true });

        giveawayCampaignCache = { data: null, ts: 0 };
        adminGiveawayCache = { data: null, ts: 0 };
        giveawayUserEligCache.clear();

        // Send Telegram DM notifications asynchronously
        if (bot) {
            for (const item of notifications) {
                if (item.winInfo) {
                    const r = item.winInfo.rank;
                    const p = item.winInfo.prizeBdt;
                    bot.sendMessage(
                        item.uidStr,
                        `🏆 <b>অভিনন্দন! আপনি TrustPay Giveaway বিজয়ী!</b>\n\n` +
                        `🥇 <b>অবস্থান:</b> #${r} স্থান\n` +
                        `💰 <b>পুরস্কার:</b> <b>৳${p.toLocaleString()}</b>\n` +
                        `🔓 <b>হোল্ড রিলিজ:</b> আপনার হোল্ডকৃত <b>৳${Number(item.holdAmountBdt).toFixed(2)}</b> ও পুরস্কারের টাকা মোট ব্যালেন্সে যোগ করা হয়েছে!`,
                        { parse_mode: 'HTML' }
                    ).catch(() => {});
                } else {
                    bot.sendMessage(
                        item.uidStr,
                        `🎁 <b>TrustPay Giveaway সম্পন্ন হয়েছে!</b>\n\n` +
                        `এবারের Giveaway-এর বিজয়ী নির্বাচন শেষ হয়েছে।\n` +
                        `🔓 আপনার হোল্ডকৃত <b>৳${Number(item.holdAmountBdt).toFixed(2)}</b> আপনার অ্যাকাউন্ট ব্যালেন্সে সফলভাবে আনলক ও ফেরত দেওয়া হয়েছে। পরবর্তী রাউন্ডে অংশগ্রহণের জন্য ধন্যবাদ!`,
                        { parse_mode: 'HTML' }
                    ).catch(() => {});
                }
            }
        }

        res.json({
            success: true,
            message: `🏆 ${finalizedWinners.length} জন বিজয়ী চূড়ান্ত করা হয়েছে এবং সকল অংশগ্রহণকারীর হোল্ডকৃত ৳20.00 ব্যালেন্সে ফেরত দেওয়া হয়েছে!`,
            winners: finalizedWinners
        });
    } catch (e) {
        console.error('Admin giveaway finalize error:', e);
        res.status(500).json({ error: e.message });
    }
});

// Redirect root domain (https://trustpay-bot.com/) cleanly to MiniApp so it never returns 404 during moderation
app.get('/', (req, res) => {
    res.redirect(302, '/app/');
});

app.use('/app', (req, res) => {
    const p = path.join(__dirname, 'miniapp/dist/index.html');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    if (fs.existsSync(p)) res.sendFile(p);
    else res.send("MiniApp is not built yet.");
});

// Block Mobile Devices from accessing Admin Panel at the server level
const MOBILE_BLOCKED_HTML = `<!doctype html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Trust Pay — Security Restricted</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      background: radial-gradient(circle at top, #1e1b4b 0%, #090d16 70%);
      color: #f8fafc;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      box-sizing: border-box;
      text-align: center;
    }
    .card {
      max-width: 380px;
      width: 100%;
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid rgba(244, 63, 94, 0.35);
      border-radius: 24px;
      padding: 32px 24px;
      box-shadow: 0 25px 60px rgba(0, 0, 0, 0.65);
    }
    .icon {
      width: 64px;
      height: 64px;
      border-radius: 20px;
      background: rgba(244, 63, 94, 0.15);
      border: 1px solid rgba(244, 63, 94, 0.35);
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 18px;
      font-size: 30px;
    }
    .badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 99px;
      background: rgba(244, 63, 94, 0.15);
      color: #fda4af;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin-bottom: 10px;
    }
    h1 {
      font-size: 20px;
      font-weight: 900;
      margin: 0 0 10px;
      color: #ffffff;
    }
    p {
      font-size: 13px;
      line-height: 1.6;
      color: #94a3b8;
      margin: 0 0 22px;
    }
    .btn {
      display: block;
      width: 100%;
      padding: 13px 16px;
      border-radius: 14px;
      background: linear-gradient(90deg, #4f46e5, #7c3aed);
      color: #ffffff;
      font-weight: 800;
      font-size: 13px;
      text-decoration: none;
      box-sizing: border-box;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">🔒</div>
    <div class="badge">Desktop Access Only</div>
    <h1>মোবাইল ডিভাইসে প্রবেশ নিষিদ্ধ</h1>
    <p>নিরাপত্তার স্বার্থে মোবাইল বা ট্যাব থেকে অ্যাডমিন প্যানেল সম্পূর্ণরূপে লক করা হয়েছে। শুধুমাত্র ডেস্কটপ কম্পিউটার (PC/Laptop) থেকে অনুমোদিত ইমেইল ও পাসওয়ার্ড দিয়ে প্রবেশ করা যাবে।</p>
    <a href="/app" class="btn">🚀 Trust Pay ওয়েব বটে ফিরে যান</a>
  </div>
</body>
</html>`;

// Public IP Inspector: allows Maruf to check his current public IP at any time
app.get('/api/my-ip', (req, res) => {
    const ip = getClientIp(req);
    const safeIp = escapeHtml(ip);
    const norm = normalizeIp(ip);
    const isAllowed = isIpAllowedForAdmin(norm);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Trust Pay — Client IP Inspector</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    body { background: #0b0f19; color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; box-sizing: border-box; }
    .box { background: #111827; border: 1px solid #1f2937; border-radius: 20px; padding: 32px 24px; max-width: 480px; width: 100%; text-align: center; box-shadow: 0 25px 50px rgba(0,0,0,0.5); }
    .icon { font-size: 40px; margin-bottom: 12px; }
    h2 { margin: 0 0 10px; font-size: 20px; }
    .ip { font-size: 24px; font-weight: 800; color: #38bdf8; background: #0f172a; padding: 14px 18px; border-radius: 12px; border: 1px dashed #0284c7; margin: 18px 0; font-family: ui-monospace, monospace; word-break: break-all; }
    .status { display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; border-radius: 999px; font-size: 13px; font-weight: 700; margin-bottom: 16px; }
    .allowed { background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.3); }
    .blocked { background: rgba(239, 68, 68, 0.15); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.3); }
    p { color: #94a3b8; font-size: 13px; line-height: 1.6; margin: 0; }
    code { background: #1e293b; color: #f1f5f9; padding: 3px 8px; border-radius: 6px; font-family: monospace; font-size: 13px; }
  </style>
</head>
<body>
  <div class="box">
    <div class="icon">🌐</div>
    <h2>আপনার বর্তমান পাবলিক আইপি (Client IP)</h2>
    <div class="ip">${safeIp}</div>
    <div class="status ${isAllowed ? 'allowed' : 'blocked'}">
      ${isAllowed ? '✅ অ্যাডমিন প্যানেলে অনুমোদিত (Whitelisted)' : '⛔ অ্যাডমিন প্যানেলে অননুমোদিত (Blocked)'}
    </div>
    <p>যদি আপনার আইপি পরিবর্তন হয়ে থাকে এবং আপনি অ্যাডমিন প্যানেলে ঢুকতে চান, তবে টেলিগ্রাম বটে এই কমান্ডটি পাঠান:<br><br><code>/addadminip ${safeIp}</code></p>
  </div>
</body>
</html>`);
});

// Mount TrustPay Zero-Trust Auto-Payout API Engine BEFORE static SPA & 404 catch-all!
try {
    const { registerApiPayoutEngine } = require('./apiPayoutEngine');
    const notifyAdminCb = async (msgHtml) => {
        if (typeof sendSecurityAlert === 'function') {
            return sendSecurityAlert(msgHtml);
        }
        if (bot && MASTER_ADMIN_ID) {
            return bot.sendMessage(MASTER_ADMIN_ID, msgHtml, { parse_mode: 'HTML' }).catch(() => {});
        }
    };
    registerApiPayoutEngine({
        app,
        db,
        requireAdminAuth: requireMasterAdminAuth,
        notifyAdminTelegram: notifyAdminCb,
        assertVaultUnlocked: payoutQueue.assertVaultUnlocked
    });
    // Mutual 8-Minute Keep-Alive Heartbeat -> Keeps Dedicated Server 2 (NC Guardians) awake 24/7 for FREE!
    const NC_WORKER_URL = String(process.env.NC_WORKER_URL || 'https://systeam-and-ai-workflow.onrender.com').replace(/\/+$/, '');
    if (NC_WORKER_URL) {
        setInterval(() => {
            axios.get(`${NC_WORKER_URL}/health`, { timeout: 8000 }).catch(() => {});
        }, 8 * 60 * 1000).unref?.();
    }

    // Mount Maruf Polymorphic Number-Code (TP-DSL / NC) & Mind-Control Behavioral Intelligence Engine
    ncIntelInstance = registerNcIntelEngine({
        app,
        db,
        bot,
        MASTER_ADMIN_ID,
        verifyRequestCallerIdentity,
        requireMasterAdminAuth
    });

    // Protected Live NC Arena Test Lab endpoints on Main Server (IP-Whitelisted + Master Auth!)
    app.get(`${ADMIN_SECRET_PATH}/nc-arena`, requireAdminIpWhitelist, (_req, res) => {
        res.sendFile(path.join(__dirname, 'ncArenaLab.html'));
    });
    app.get('/api/admin/nc-arena/state', requireAdminIpWhitelist, requireMasterAdminAuth, async (_req, res) => {
        try {
            const data = await ncIntelInstance.getArenaLiveState();
            return res.json({ success: true, data });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });
    app.post('/api/admin/nc-arena/run-competition', requireAdminIpWhitelist, requireMasterAdminAuth, async (_req, res) => {
        try {
            const results = await ncIntelInstance.runDailyUpgradeCompetition(true);
            return res.json({ success: true, results });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });
    app.post('/api/admin/nc-arena/simulate-attack', requireAdminIpWhitelist, requireMasterAdminAuth, async (req, res) => {
        try {
            const result = await ncIntelInstance.runRedTeamAttackSimulation(String(req.body?.attackType || 'sqli'));
            return res.json({ success: true, result });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });

    // Dedicated Live Tracker + Competition Leaderboard + Custom Avatars + Direct Boss <-> AI Chat URL on Main Server
    // STRICTLY LOCKED behind Master Google Authenticator 2FA (5-Tap Logo Unlock)!
    const requireVault2faUnlocked = (req, res, next) => {
        if (!vaultArmorInstance || !vaultArmorInstance.isMasterVaultRevealed(req)) {
            return res.status(403).json({
                success: false,
                require2faUnlock: true,
                error: 'Google 2FA Locked! Tap the TrustPay logo 5 times and verify your 6-digit Google Authenticator code first.'
            });
        }
        return next();
    };
    app.get(`${ADMIN_SECRET_PATH}/nc-live`, requireAdminIpWhitelist, (_req, res) => {
        res.sendFile(path.join(__dirname, 'ncLiveTracker.html'));
    });
    app.get('/api/admin/nc-live/state', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (_req, res) => {
        try {
            const data = await ncIntelInstance.getLiveTrackerState();
            return res.json({ success: true, data });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });
    app.post('/api/admin/nc-live/chat', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (req, res) => {
        try {
            const resChat = await ncIntelInstance.handleBossChatWithGuardian({
                targetId: String(req.body?.targetId || 'all'),
                message: String(req.body?.message || '')
            });
            if (!resChat.ok) return res.status(400).json({ success: false, error: resChat.error });
            return res.json({ success: true, replies: resChat.replies });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });
    app.post('/api/admin/nc-live/avatar', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (req, res) => {
        try {
            const resAv = await ncIntelInstance.updateGuardianAvatar({
                guardianId: String(req.body?.guardianId || ''),
                target: String(req.body?.target || 'system'),
                avatarUrl: String(req.body?.avatarUrl || ''),
                autoGenerate: Boolean(req.body?.autoGenerate)
            });
            if (!resAv.ok) return res.status(400).json({ success: false, error: resAv.error });
            return res.json({ success: true, ...resAv });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });
    app.post('/api/admin/nc-live/run-barrier', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (req, res) => {
        try {
            const results = await ncIntelInstance.runBarrierTrainingSession({
                guardianId: String(req.body?.guardianId || 'all'),
                batchSize: Number(req.body?.batchSize || 5),
                requestedMinutes: Number(req.body?.requestedMinutes || 10),
                consultPeers: Boolean(req.body?.consultPeers)
            });
            return res.json({ success: true, results });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });
    app.post('/api/admin/nc-live/peer-chat', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (req, res) => {
        try {
            const result = await ncIntelInstance.sendPeerAiMessage({
                fromGuardianId: String(req.body?.fromGuardianId || 'nc_guide'),
                toGuardianId: String(req.body?.toGuardianId || 'peers'),
                topic: String(req.body?.topic || 'Security Upgrade & Compact NC Shortcut')
            });
            if (!result.ok) return res.status(400).json({ success: false, error: result.error });
            return res.json({ success: true, ...result });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });
    app.post('/api/admin/nc-live/emergency-rescue', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (req, res) => {
        try {
            const result = await ncIntelInstance.triggerSystemEmergencyRescue({
                guardianId: String(req.body?.guardianId || 'nc_guard'),
                reason: String(req.body?.reason || 'System unresponsive >2.5 min or anomaly spike')
            });
            return res.json({ success: true, ...result });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });

    // Mount Headmaster Tom Monitor Orchestrator (Zero background loops on Server 1 when NC_WORKER_EXTERNAL=true!)
    const ncMonitorInstance = registerNcMonitorOrchestrator({
        db,
        bot,
        MASTER_ADMIN_ID,
        ncIntel: ncIntelInstance,
        getDataChannelId: () => String(botConfig?.dataGroupId || botConfig?.adminGroupId || MASTER_ADMIN_ID).trim(),
        isDedicatedWorker: false
    });

    // Global 3-Stage Virus Filter is already active across ALL TrustPay links & APIs (including /api/v1, /gift, /api/miniapp, /api/admin)!

    // 2FA-Locked Admin Monitor Orchestrator Routes (Instant "Upgrade Data", 3-AI Tactical Barrier, Read-Only Audit!)
    app.get('/api/admin/nc-live/monitor/snapshot', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (req, res) => {
        try {
            const refreshNow = String(req.query?.refresh || '') === '1';
            const data = await ncMonitorInstance.getMonitorDashboardSnapshot({ refreshNow });
            return res.json({ success: true, data });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });
    app.post('/api/admin/nc-live/monitor/tactical-barrier', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (req, res) => {
        try {
            const result = await ncMonitorInstance.runSequential3AiTacticalBarrier({
                squadId: String(req.body?.squadId || 'nc_vault'),
                requestedMinutes: Number(req.body?.requestedMinutes || 5)
            });
            if (!result.ok) return res.status(409).json({ success: false, ...result });
            return res.json({ success: true, ...result });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });
    app.post('/api/admin/nc-live/monitor/audit-now', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (_req, res) => {
        try {
            const result = await ncMonitorInstance.runReadOnlyTrustPayAudit({ manual: true });
            if (!result.ok) return res.status(409).json({ success: false, ...result });
            return res.json({ success: true, ...result });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });
    app.post('/api/admin/nc-live/monitor/audit-5ai', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (_req, res) => {
        try {
            const proxied = await proxyToServer2Worker('/api/nc-live/monitor/audit-5ai', 'POST', {});
            if (proxied) return res.status(proxied.status).json(proxied.data);
            const result = await ncMonitorInstance.run5AiAdminDesignAudit();
            return res.json({ success: true, ...result });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });

    // ==================== MARUF OFFICIAL 4-LAYER NESTED DEADCODE + CANARY GUARD + AUTO-SCALING FILTER PIPELINE ====================
    deadcodePipeline = deadcodeEngine.createDeadcodeAutoScalingPipeline({
        baseFilter2Lanes: 2,
        baseSystemLanes: 2,
        maxFilter2Clones: 64,
        maxSystemClones: 64,
        slaTargetMs: 1500,
        requestsPerFilterLane: 1,
        onSecurityAlert: (evt) => {
            if (typeof sendSecurityAlert === 'function') {
                sendSecurityAlert(
                    `🛡️ <b>DEADCODE 4-LAYER CANARY BLOCKED!</b>\n` +
                    `Stage: <code>${escapeHtml(String(evt.stage || 'FILTER'))}</code>\n` +
                    `Code: <code>${escapeHtml(String(evt.code || 'TAMPER'))}</code>\n` +
                    `Detail: ${escapeHtml(String(evt.error || 'External touch cancelled tx — 0 funds sent.'))}`
                ).catch(() => {});
            }
        }
    });

    // External Touch-Before-Filter Canary Fallback:
    // If an attacker intercepts & opens this canary URL BEFORE internal Filter-2 opens the 4-layer packet,
    // the transaction is INSTANTLY CANCELLED (0 USDT / 0 GRAM sent, user balance 100% preserved) and returns a harmless decoy!
    app.all('/api/deadcode/canary/:canaryId', (req, res) => {
        const canaryId = String(req.params.canaryId || '').trim();
        const ip = getClientIp(req);
        const ua = String(req.headers['user-agent'] || '');
        const tripped = deadcodeEngine.tripExternalCanary(canaryId, { ip, ua, reason: 'External HTTP touch on canary URL before Filter-2' });
        if (tripped.tripped && typeof sendSecurityAlert === 'function') {
            sendSecurityAlert(
                `🚨 <b>TOUCH-BEFORE-FILTER CANARY TRIPPED!</b>\n` +
                `TxID: <code>${escapeHtml(tripped.txId || '')}</code> (${escapeHtml(tripped.txType || '')})\n` +
                `Protected: <b>${tripped.amountProtected || 0} ${escapeHtml(tripped.asset || '')}</b> (0 funds sent!)\n` +
                `Attacker IP: <code>${escapeHtml(ip)}</code>\n` +
                `Action: Transaction auto-cancelled & user balance safely preserved.`
            ).catch(() => {});
        }
        return res.json(tripped.decoyResponse);
    });

    // Full 4-Layer Nested Onion Deadcode Submission: Main Filter 1 -> Auto-Scaled Parallel Filter 2 -> System Checker
    app.post('/api/deadcode/submit', async (req, res) => {
        try {
            const rawEnvelope = String(req.body?.deadcode || req.body?.envelope || req.headers['x-tp-deadcode'] || '').trim();
            const result = await deadcodePipeline.processEnvelope(rawEnvelope);
            if (!result.ok) {
                return res.status(403).json({
                    success: false,
                    rejectedAtFilter: result.rejectedAtFilter || null,
                    rejectedAtStage: result.rejectedAtStage || null,
                    code: result.code || 'REJECTED',
                    error: result.error,
                    totalLatencyMs: result.totalLatencyMs
                });
            }
            return res.json({
                success: true,
                txId: result.txId,
                txType: result.txType,
                passedFilters: result.passedFilters,
                layersUnwrapped: result.layersUnwrapped,
                f2Lane: result.f2Lane,
                sysLane: result.sysLane,
                canaryStatus: result.canaryStatus,
                externalFallbackTriggered: result.externalFallbackTriggered,
                decodedDeadcode: result.decodedDeadcode,
                totalLatencyMs: result.totalLatencyMs,
                withinSla: result.withinSla,
                aiFinalTouch: result.aiFinalTouch,
                responseEnvelope: result.responseEnvelope
            });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });

    // Admin 2FA-Locked Telemetry for 4-Layer Deadcode Pipeline & Auto-Scaling Filter Clones
    app.get('/api/admin/deadcode/pipeline-status', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (_req, res) => {
        const aiControl = await ncMonitorInstance.getRoutineAiControl(true).catch(() => ({ paused: false, mode: 'NORMAL' }));
        const lastPgSnap = await db.collection('settings').doc('deadcode_barrier_playground_last').get().catch(() => null);
        const lastPlayground = (lastPgSnap && lastPgSnap.exists) ? lastPgSnap.data() : null;
        return res.json({ success: true, pipeline: deadcodePipeline.getMetrics(), aiControl, lastPlayground });
    });

    // Global Pause / Resume ALL Routine AI Background Jobs (for Barrier Playground Mode!)
    app.post('/api/admin/nc-live/monitor/pause-all', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (req, res) => {
        try {
            const paused = req.body?.paused !== false;
            const reason = String(req.body?.reason || (paused ? 'Boss paused ALL routine AIs for Barrier Playground' : 'Boss resumed routine AI jobs'));
            const ctrl = await ncMonitorInstance.setRoutineAiPaused(paused, {
                mode: paused ? 'BARRIER_PLAYGROUND' : 'NORMAL',
                reason
            });
            return res.json({ success: true, aiControl: ctrl });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });

    // Run Isolated Barrier Red-vs-Blue Deadcode Playground (100% FAKE AMOUNTS ONLY — ZERO REAL FUNDS!)
    app.post('/api/admin/deadcode/playground/run', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (req, res) => {
        try {
            const pauseFirst = req.body?.pauseAllAis !== false;
            let aiControl = null;
            if (pauseFirst) {
                aiControl = await ncMonitorInstance.setRoutineAiPaused(true, {
                    mode: 'BARRIER_PLAYGROUND',
                    reason: 'ALL AIs moved into Barrier Red-vs-Blue Deadcode Playground (Fake Amounts Only)'
                });
            }
            const burstCount = Math.max(100, Math.min(3000, Number(req.body?.burstCount || 1500)));
            const report = await deadcodeEngine.runBarrierDeadcodePlayground({ burstCount });
            await db.collection('settings').doc('deadcode_barrier_playground_last').set({
                ...report,
                savedAt: Date.now()
            }).catch(() => {});
            return res.json({ success: true, aiControl, report });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });

    // Legacy + 4-Layer Unified Gateway + NC_MIND Luxury Storefront & Supabase Sync
    app.get('/nc-commerce-lab', (_req, res) => {
        res.sendFile(path.join(__dirname, 'ncCommerceLab.html'));
    });
    app.get('/api/nc-mind/registry', (_req, res) => {
        const pressureReport = ncMindEngine.run15AiAutoClickerScrollPressureLab({ autoClicks: 15000, scrollEvents: 15000 });
        const decodedProducts = ncMindEngine.NC_MIND_SCRAMBLED_PRODUCTS.map(p => ncMindEngine.decodeScrambledNcMindProduct(p.ncCode, p.id));
        return res.json({
            success: true,
            name: 'NC_MIND',
            totalCodes: ncMindEngine.NC_MIND_SERIAL_REGISTRY.length,
            registry: ncMindEngine.NC_MIND_SERIAL_REGISTRY,
            scrambledProducts: ncMindEngine.NC_MIND_SCRAMBLED_PRODUCTS,
            decodedProducts,
            pressureReport
        });
    });
    setTimeout(() => {
        ncMindEngine.syncNcMindToSupabase(db).then(r => {
            if (r?.synced) console.log(`[NC_MIND] ✅ Synced ${r.totalCodes} unique serial codes & 15-AI Pressure Report to Supabase settings/nc_mind!`);
        }).catch(() => {});
    }, 3500).unref?.();
    app.get('/api/nc-commerce/seed', (_req, res) => {
        return res.json({
            success: true,
            version: 1,
            vexApproved: true,
            ncLines: deadcodeEngine.NC_COMMERCE_SEED_LINES
        });
    });
    app.get('/api/nc-commerce/sprint-report', (_req, res) => {
        return res.json({
            success: true,
            report: deadcodeEngine.run15AiCollaborativeNcSprint({ opsBenchmarkCount: 100000 })
        });
    });

    app.post('/api/deadcode/gateway', async (req, res) => {
        const rawEnvelope = String(req.body?.deadcode || req.headers['x-tp-deadcode'] || '').trim();
        if (rawEnvelope.startsWith('O4{')) {
            const result = await deadcodePipeline.processEnvelope(rawEnvelope);
            if (!result.ok) {
                return res.status(403).json({ success: false, rejectedAtFilter: result.rejectedAtFilter, code: result.code, error: result.error });
            }
            return res.json({
                success: true,
                passedFilters: result.passedFilters,
                layersUnwrapped: result.layersUnwrapped,
                f2Lane: result.f2Lane,
                sysLane: result.sysLane,
                totalLatencyMs: result.totalLatencyMs,
                responseDeadcode: result.responseEnvelope
            });
        }
        const unpacked = deadcodeEngine.verifyAndUnpackDeadcodeEnvelope(rawEnvelope, { burnNonce: true });
        if (!unpacked.ok) {
            return res.status(403).json({
                success: false,
                rejectedAtFilter: unpacked.rejectedAtFilter,
                error: unpacked.error
            });
        }
        const replyEnv = deadcodeEngine.packDeadcodeApiEnvelope({
            ok: true,
            echoAction: unpacked.payload?.action || 'verified',
            serverTs: Date.now()
        }, { minLength: 120 });
        return res.json({
            success: true,
            passedFilters: unpacked.passedFilters,
            burnedNonce: unpacked.burnedNonce,
            durationUs: unpacked.durationUs,
            responseDeadcode: replyEnv.envelope
        });
    });

    // ==================== SINGLE-DEVICE LIFETIME DESKTOP LOCK (LIMIT: ONLY 1 PC IN THE WORLD!) + PASSWORDLESS 2-HOUR 2FA ====================
    app.get('/api/desktop/handshake', async (req, res) => {
        try {
            const code164 = String(req.query?.code || req.headers['x-tp-desktop-164'] || '').trim();
            const deviceHash = String(req.query?.deviceHash || req.headers['x-tp-device-fp'] || '').trim();
            const check = deadcodeEngine.verify164CharDesktopSetupCode(code164, ADMIN_SECRET_PATH);
            if (!check.ok) {
                return res.status(403).json({ success: false, error: check.error });
            }
            if (!deviceHash || deviceHash.length < 12) {
                return res.status(400).json({ success: false, error: 'Desktop hardware device hash required.' });
            }

            const lockRef = db.collection('settings').doc('desktop_device_lock');
            const lockSnap = await lockRef.get().catch(() => null);
            const existing = (lockSnap && lockSnap.exists) ? (lockSnap.data() || {}) : null;

            if (existing && existing.lockedDeviceHash) {
                if (existing.lockedDeviceHash !== deviceHash) {
                    if (typeof sendSecurityAlert === 'function') {
                        sendSecurityAlert(
                            `🚨 <b>UNAUTHORIZED 2ND DESKTOP BLOCKED (1-OF-1 LIMIT)!</b>\n` +
                            `IP: <code>${escapeHtml(getClientIp(req))}</code>\n` +
                            `Attempted Device: <code>${escapeHtml(deviceHash.slice(0, 18))}...</code>\n` +
                            `Status: PERMANENTLY REJECTED (Single Desktop Slot Full)`
                        ).catch(() => {});
                    }
                    return res.status(403).json({
                        success: false,
                        code: 'DEVICE_SLOT_FULL_1_OF_1',
                        error: 'Server Limit Reached (1/1): This Desktop App is permanently bound to Master Boss\'s single desktop device.'
                    });
                }
            } else {
                // First-time lifetime bind to Boss's Desktop!
                await lockRef.set({
                    lockedDeviceHash: deviceHash,
                    maxDevices: 1,
                    boundAt: Date.now(),
                    boundIp: getClientIp(req),
                    note: 'Lifetime 1-of-1 Single Desktop Binding (Reset only via /resetdesktopdevice in Master DM)'
                });
            }

            return res.json({
                success: true,
                connected: true,
                deviceBound1Of1: true,
                requiresGoogle2fa: true,
                sessionHours: 2,
                server: 'TrustPay Dedicated Executive Server',
                launchUrl: `https://trustpay-bot.com${ADMIN_SECRET_PATH}/?desktop164=${encodeURIComponent(code164)}`,
                tomLiveUrl: `https://trustpay-bot.com${ADMIN_SECRET_PATH}/community?desktop164=${encodeURIComponent(code164)}`
            });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });

    // Passwordless Desktop Google 2FA Login (NO Email/Password! Valid for 2 Hours!)
    app.post('/api/desktop/2fa-login', async (req, res) => {
        try {
            const code164 = String(req.body?.code164 || req.headers['x-tp-desktop-164'] || '').trim();
            const deviceHash = String(req.body?.deviceHash || req.headers['x-tp-device-fp'] || '').trim();
            const totpCode = String(req.body?.totpCode || '').replace(/\s+/g, '').trim();

            const check = deadcodeEngine.verify164CharDesktopSetupCode(code164, ADMIN_SECRET_PATH);
            if (!check.ok) return res.status(403).json({ success: false, error: check.error });

            const lockSnap = await db.collection('settings').doc('desktop_device_lock').get().catch(() => null);
            const lockedHash = (lockSnap && lockSnap.exists) ? String(lockSnap.data()?.lockedDeviceHash || '') : '';
            if (!lockedHash || lockedHash !== deviceHash) {
                return res.status(403).json({ success: false, code: 'DEVICE_NOT_AUTHORIZED', error: 'This desktop device is not the bound 1-of-1 Master Desktop.' });
            }

            const masterSecret = String(process.env.MASTER_VAULT_2FA_SECRET || '').trim();
            if (!masterSecret) {
                return res.status(500).json({ success: false, error: 'MASTER_VAULT_2FA_SECRET not configured on Server ENV.' });
            }
            if (!verifyTotpCode(masterSecret, totpCode, 1)) {
                return res.status(403).json({ success: false, error: 'Invalid 6-digit Google Authenticator 2FA code.' });
            }

            // Grant 2-Hour Passwordless Master Admin Session + Whitelist IP automatically!
            const clientIp = getClientIp(req);
            if (clientIp && typeof allowedAdminIps !== 'undefined') allowedAdminIps.add(clientIp);
            const expiresAt = Date.now() + 2 * 60 * 60 * 1000;
            const sessionPayload = {
                email: 'maruf@trustpay.master',
                role: 'master',
                desktop1Of1: true,
                deviceHash,
                exp: expiresAt
            };
            const tokenStr = (typeof signAdminToken === 'function')
                ? signAdminToken(sessionPayload)
                : crypto.createHmac('sha256', String(process.env.ADMIN_TOKEN_SECRET || masterSecret)).update(JSON.stringify(sessionPayload)).digest('hex');

            return res.json({
                success: true,
                authenticated: true,
                passwordless2fa: true,
                expiresAt,
                sessionHours: 2,
                token: tokenStr,
                launchUrl: `https://trustpay-bot.com${ADMIN_SECRET_PATH}/?desktop164=${encodeURIComponent(code164)}`,
                tomLiveUrl: `https://trustpay-bot.com${ADMIN_SECRET_PATH}/community?desktop164=${encodeURIComponent(code164)}`
            });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });

    app.get('/api/admin/deadcode/scan-50k', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, (_req, res) => {
        const result = deadcodeEngine.scan50kBatchThroughNcFilters({ totalRequests: 50000, leakedCount: 5000, missingFilterTagCount: 5000 });
        return res.json({ success: true, result });
    });

    app.post('/api/admin/deadcode/test', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, (req, res) => {
        try {
            const { mode = 'encode', text = '0.11 USDT', txType = 'buy' } = req.body || {};
            if (mode === 'decode') {
                return res.json({ success: true, output: deadcodeEngine.decodeMarufDeadcode(text) });
            }
            const encoded = deadcodeEngine.encodeMarufDeadcode(text);
            const env120 = deadcodeEngine.packDeadcodeApiEnvelope({ text, encoded }, { minLength: 120 });
            const nested4 = deadcodeEngine.packNested4LayerDeadcode({ plainDeadcode: text, userId: 'master_test' }, { txType });
            const desktop164 = deadcodeEngine.generate164CharDesktopSetupCode(ADMIN_SECRET_PATH);
            return res.json({
                success: true,
                encoded,
                envelope120: env120.envelope,
                envelopeLen: env120.length,
                nested4Layers: nested4.layers,
                nested4Len: nested4.length,
                nested4Envelope: nested4.envelope,
                nested4CanaryUrl: nested4.canaryFallbackUrl,
                desktop164Len: desktop164.length,
                pipeline: deadcodePipeline.getMetrics()
            });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });

    app.post('/api/admin/nc-live/monitor/verify-ban', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (req, res) => {
        try {
            const result = await ncMonitorInstance.verifyUncertainUserBan({
                userId: String(req.body?.userId || ''),
                systemFinding: String(req.body?.systemFinding || 'Abnormal pattern')
            });
            return res.json({ success: true, ...result });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });

    // Mount Dark Executive Boardroom Community (Boss Main Chair + Tom Throne + 6 Idle-Only Robot Seats — 2FA-Locked!)
    // SMART BRIDGE: Automatically forwards AI inference to Server 2 (where all 19 OpenRouter/Groq/Cerebras/Gemini keys live!)
    const NC_WORKER_BASE = String(process.env.NC_WORKER_URL || 'https://systeam-and-ai-workflow.onrender.com').replace(/\/+$/, '');
    const SUPA_BRIDGE_SECRET = String(
        process.env.SUPABASE_SECRET_KEY ||
        process.env.SUPABASE_SERVICE_ROLE_KEY ||
        process.env.SUPABASE_SERVICE_KEY ||
        process.env.SUPABASE_KEY ||
        ''
    ).trim();
    async function proxyToServer2Worker(subPath, method = 'GET', body = null) {
        if (!SUPA_BRIDGE_SECRET) return null;
        try {
            const ts = String(Date.now());
            const sig = crypto.createHmac('sha256', SUPA_BRIDGE_SECRET).update(`tp-s1-s2:${ts}`).digest('hex');
            const resp = await axios({
                method,
                url: `${NC_WORKER_BASE}${subPath}`,
                data: body || undefined,
                headers: {
                    'Content-Type': 'application/json',
                    'X-TP-Internal-Ts': ts,
                    'X-TP-Internal-Sig': sig
                },
                timeout: 45000,
                validateStatus: () => true
            });
            if (resp.status >= 200 && resp.status < 500 && resp.data && typeof resp.data === 'object') {
                return { status: resp.status, data: resp.data };
            }
            return null;
        } catch (err) {
            console.warn('[Server1->Server2 Bridge warn]:', err.message);
            return null;
        }
    }

    const ncCommunityInstance = registerNcCommunityEngine({
        db,
        ncIntel: ncIntelInstance,
        getBusyGuardianIds: () => {
            const st = ncMonitorInstance?.getRuntimeState ? ncMonitorInstance.getRuntimeState() : null;
            return st?.activeBarrierSquad ? [st.activeBarrierSquad] : [];
        }
    });
    app.get([`${ADMIN_SECRET_PATH}/notepad/:memberId`, `${ADMIN_SECRET_PATH}/notepad/:memberId/:page`], requireAdminIpWhitelist, (_req, res) => {
        res.sendFile(path.join(__dirname, 'ncNotepadView.html'));
    });
    app.get('/api/admin/community/state', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (_req, res) => {
        try {
            const proxied = await proxyToServer2Worker('/api/nc-live/community/state', 'GET');
            if (proxied) return res.status(proxied.status).json(proxied.data);
            const data = await ncCommunityInstance.getCommunityState();
            return res.json({ success: true, data });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });
    app.post('/api/admin/community/invite', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (req, res) => {
        try {
            const proxied = await proxyToServer2Worker('/api/nc-live/community/invite', 'POST', req.body || {});
            if (proxied) return res.status(proxied.status).json(proxied.data);
            const result = await ncCommunityInstance.manageBoardroomSeat({
                memberId: String(req.body?.memberId || ''),
                action: String(req.body?.action || 'invite'),
                inviteToken: String(req.body?.inviteToken || '')
            });
            if (!result.ok) return res.status(result.busy ? 409 : 400).json({ success: false, ...result });
            return res.json({ success: true, ...result });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });
    app.post('/api/admin/community/like', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (req, res) => {
        try {
            const proxied = await proxyToServer2Worker('/api/nc-live/community/like', 'POST', req.body || {});
            if (proxied) return res.status(proxied.status).json(proxied.data);
            const result = await ncCommunityInstance.likeBoardroomMember({
                memberId: String(req.body?.memberId || '')
            });
            if (!result.ok) return res.status(400).json({ success: false, error: result.error });
            return res.json({ success: true, ...result });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });
    app.post('/api/admin/community/message', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (req, res) => {
        try {
            const proxied = await proxyToServer2Worker('/api/nc-live/community/message', 'POST', req.body || {});
            if (proxied) return res.status(proxied.status).json(proxied.data);
            const result = await ncCommunityInstance.postBossCommunityMessage({
                message: String(req.body?.message || ''),
                inviteDecodeHands: req.body?.inviteDecodeHands !== false
            });
            if (!result.ok) return res.status(400).json({ success: false, error: result.error });
            return res.json({ success: true, ...result });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });
    app.post('/api/admin/community/hand-decision', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (req, res) => {
        try {
            const proxied = await proxyToServer2Worker('/api/nc-live/community/hand-decision', 'POST', req.body || {});
            if (proxied) return res.status(proxied.status).json(proxied.data);
            const result = await ncCommunityInstance.handleBossHandDecision({
                memberId: String(req.body?.memberId || 'all'),
                decision: String(req.body?.decision || 'accept'),
                sampleAmount: String(req.body?.sampleAmount || '1000 USDT'),
                decodeCount: req.body?.decodeCount ? Number(req.body.decodeCount) : null
            });
            if (!result.ok) return res.status(400).json({ success: false, error: result.error });
            return res.json({ success: true, ...result });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });

    // Shared bridge so Vault Armor 5-Min 10-Pass Timelock can dispatch Merchant Owner withdraws safely
    const merchantTimelockExecutorRef = { fn: null };

    // Mount Permanent Single-Wallet Vault Armor + Hidden 5-Tap Logo 2FA + .32 Pattern + Instant Server Lockout + 5-Min 10-Pass Timelock
    vaultArmorInstance = registerVaultArmorEngine({
        app,
        db,
        bot,
        MASTER_ADMIN_ID,
        requireMasterAdminAuth,
        getClientIp,
        payoutQueue,
        ncIntel: ncIntelInstance,
        executeMasterTonBroadcast,
        executeMasterEvmBroadcast,
        onAlertDispatch: (html) => sendSecurityAlert(html),
        onIntruderTrapped: async (ip, _req, reason) => {
            if (ip) {
                await addBannedIp(ip, `VAULT_LOCKOUT: ${reason}`, true).catch(() => {});
            }
        },
        getMasterTreasuryBalances: async () => {
            const evmAddr = process.env.BOT_EVM_ADDRESS || process.env.BEP20_ADDRESS || '';
            const [tonRes, evmRes] = await Promise.allSettled([
                getAdminTreasuryBalances(),
                fetchMultiChainEvmBalances(evmAddr)
            ]);
            const tVal = tonRes.status === 'fulfilled' && tonRes.value ? tonRes.value : { ton: 0, usdt: 0 };
            const eVal = evmRes.status === 'fulfilled' && evmRes.value ? evmRes.value : { networks: {} };
            return {
                ton: Number(tVal.ton || 0),
                usdtTon: Number(tVal.usdt || 0),
                bep20Usdt: Number(eVal.networks?.BEP20?.usdt || 0),
                bnb: Number(eVal.networks?.BEP20?.native || 0)
            };
        },
        executeMerchantTimelockBroadcast: async (job) => {
            if (typeof merchantTimelockExecutorRef.fn !== 'function') {
                throw new Error('Merchant timelock executor is not initialized.');
            }
            return merchantTimelockExecutorRef.fn(job);
        }
    });

    const { registerMerchantApiEngine } = require('./merchantApiEngine');
    const merchantApiHandle = registerMerchantApiEngine({
        app,
        db,
        requireAdminAuth: requireMasterAdminAuth,
        notifyAdminTelegram: notifyAdminCb,
        assertVaultUnlocked: payoutQueue.assertVaultUnlocked,
        vaultArmor: vaultArmorInstance,
        ncIntel: ncIntelInstance
    });
    if (merchantApiHandle && typeof merchantApiHandle.executeMerchantTimelockBroadcast === 'function') {
        merchantTimelockExecutorRef.fn = merchantApiHandle.executeMerchantTimelockBroadcast;
    }

    // Mount Zero-Trust xRocket Multi-Cheque / Gift Engine (MUST be registered BEFORE the 404 catch-all!)
    const { registerGiftEngine } = require('./giftEngine');
    registerGiftEngine({
        app,
        db,
        bot,
        axios,
        botToken: token,
        PE,
        FieldValue,
        verifyRequestCallerIdentity,
        acquireUserFinancialLock,
        releaseUserFinancialLock,
        checkRateLimit,
        checkUserAccountActive,
        verifyBalanceProvenance: auditBalanceProvenance,
        verifyUserTwoStepPin,
        saveUserMasterData,
        getBotUsername: () => BOT_USERNAME,
        getWebAppUrl: () => WEB_APP_URL,
        getClientIp,
        getInternalGroupIds: () => {
            try {
                return [
                    typeof dataGroupId !== 'undefined' ? dataGroupId : '',
                    typeof adminGroupId !== 'undefined' ? adminGroupId : '',
                    typeof logGroupId !== 'undefined' ? logGroupId : '',
                    typeof withdrawGroupId !== 'undefined' ? withdrawGroupId : '',
                    typeof PAYOUT_CHANNEL_ID !== 'undefined' ? PAYOUT_CHANNEL_ID : '',
                    process.env.DATA_GROUP_ID,
                    process.env.ADMIN_GROUP_ID,
                    process.env.LOG_GROUP_ID,
                    process.env.WITHDRAW_GROUP_ID
                ].filter(Boolean).map(String);
            } catch (_) {
                return [];
            }
        }
    });

    // Mount Zero-Trust Daily Bonus & 7-Day Weekly Streak Engine (Admin-Configurable!)
    const { registerDailyBonusEngine } = require('./dailyBonusEngine');
    registerDailyBonusEngine({
        app,
        db,
        bot,
        PE,
        FieldValue,
        requireAdminAuth: requireMasterAdminAuth,
        verifyRequestCallerIdentity,
        acquireUserFinancialLock,
        releaseUserFinancialLock,
        checkRateLimit,
        checkUserAccountActive,
        saveUserMasterData,
        getWebAppUrl: () => WEB_APP_URL,
        getClientIp,
        MASTER_ADMIN_ID,
        invalidateLeaderboardCache: () => { publicLeaderboardCache.ts = 0; }
    });

    // Mount Zero-Trust TrustPay Official TON NFT Passes Engine (Getgems Minting API — isolated try/catch)
    try {
        const { registerNftPassEngine } = require('./nftPassEngine');
        registerNftPassEngine({
            app,
            db,
            bot,
            axios,
            PE,
            FieldValue,
            verifyRequestCallerIdentity,
            acquireUserFinancialLock,
            releaseUserFinancialLock,
            checkRateLimit,
            checkUserAccountActive,
            verifyBalanceProvenance: auditBalanceProvenance,
            saveUserMasterData,
            requireAdminAuth: requireMasterAdminAuth,
            getWebAppUrl: () => WEB_APP_URL,
            getAlertGroupId: () => (botConfig?.dataGroupId || botConfig?.adminGroupId || MASTER_ADMIN_ID),
            MASTER_ADMIN_ID
        });
    } catch (nftMountErr) {
        console.error('[NFTPassEngine] Mount failed:', nftMountErr.message);
    }

    // Mount Hard Zero-Trust USDT (BEP-20) Per-User Deposit & Auto-Sweep Vault Engine
    const { createUsdtBep20Engine } = require('./usdtBep20Engine');
    const usdtBep20Engine = createUsdtBep20Engine({
        db,
        FieldValue,
        roundBdt,
        getSellUsdtRate: () => Number(cachedMarketRates?.sellRates?.USDT) || 118,
        waitForUserFinancialLock,
        releaseUserFinancialLock,
        checkUserAccountActive,
        allUsersMasterData,
        saveUserMasterData,
        checkAndRewardReferral,
        notifyDataGroup,
        notifyAdminAlert: notifyAdminCb,
        assertVaultUnlocked: payoutQueue.assertVaultUnlocked,
        enqueueEvmCustomTx: payoutQueue.enqueueEvmCustomTx,
        deadcodeEngine,
        getDeadcodePipeline: () => deadcodePipeline,
        notifyUserTelegram: async (targetUid, info) => {
            if (!bot || !targetUid) return;
            const msg = `${PE.moneyBag} <b>USDT (BEP-20) Deposit Credited!</b>\n\n` +
                `${PE.dollar} <b>Received:</b> ${info.grossUsdt} USDT\n` +
                `⚙️ <b>Network Fee:</b> -$${info.feeUsdt} USDT\n` +
                `✅ <b>Net Credited:</b> ${info.netUsdt} USDT → <b>৳${formatBdt(info.creditedTk)} BDT</b>\n` +
                `${PE.moneyBag} <b>New Balance:</b> <b>৳${formatBdt(info.newBalance)} BDT</b>\n` +
                `🔗 <b>TX:</b> <code>${String(info.txHash || '').slice(0, 18)}...</code>\n\n` +
                `${PE.zap} <i>টাকাটি আপনার TrustPay ব্যালেন্সে অটো যোগ হয়েছে!</i>`;
            return bot.sendMessage(targetUid, msg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(() => {});
        },
        invalidateUserHistoryCache,
        invalidateOrdersCache,
        resetStatsCache: () => { statsCache.timestamp = 0; }
    });
    global.__trustPayUsdtBep20Engine = usdtBep20Engine;
    usdtBep20Engine.startBackgroundRecoveryWorker();

    // MiniApp: Get/Create User's Dedicated BEP-20 USDT Deposit Address + Live Rate & Fee Info
    app.post('/api/miniapp/usdt-bep20/session', async (req, res) => {
        try {
            const { userId } = req.body || {};
            const strUid = String(userId || '').trim();
            if (!strUid || strUid === '123456789' || !/^\d+$/.test(strUid)) {
                return res.status(400).json({ success: false, error: 'Valid Telegram User ID required' });
            }
            if (!checkRateLimit(`usdt_bep20_sess_${strUid}`, 30, 60000)) {
                return res.status(429).json({ success: false, error: 'Too many requests. Please wait a moment.' });
            }
            if (!verifyRequestCallerIdentity(req, strUid)) {
                return res.status(403).json({ success: false, error: 'Unauthorized request (Identity verification failed)' });
            }
            const statusCheck = await checkUserAccountActive(strUid);
            if (!statusCheck.ok) {
                return res.status(403).json({ success: false, error: statusCheck.error });
            }

            const [walletInfo, cfg, recentDeposits] = await Promise.all([
                usdtBep20Engine.getOrCreateUserUsdtWallet(strUid),
                usdtBep20Engine.getSweepConfig(),
                usdtBep20Engine.getUserRecentBep20Deposits(strUid, 6)
            ]);
            const usdtSellRate = Number(cachedMarketRates?.sellRates?.USDT) || 118;
            const isMasterBossSession = strUid === String(MASTER_ADMIN_ID);

            return res.json({
                success: true,
                address: walletInfo.address,
                network: 'BEP20',
                networkName: 'BNB Smart Chain (BEP-20)',
                usdtSellRate,
                networkFeeUsdt: isMasterBossSession ? Math.min(cfg.networkFeeUsdt, 0.02) : cfg.networkFeeUsdt,
                minDepositUsdt: isMasterBossSession ? 0.10 : cfg.minDepositUsdt,
                confirmationsRequired: cfg.confirmationsRequired,
                totalDepositedUsdt: walletInfo.totalDepositedUsdt,
                recentDeposits
            });
        } catch (e) {
            console.error('[usdt-bep20/session] error:', e.message);
            return res.status(500).json({ success: false, error: 'Failed to prepare USDT (BEP-20) deposit address.' });
        }
    });

    // MiniApp: Verify Incoming On-Chain BEP-20 USDT Deposit -> Deduct $0.05 Fee -> Atomic BDT Credit -> Auto-Sweep
    app.post('/api/miniapp/usdt-bep20/check', async (req, res) => {
        try {
            const { userId, txHash } = req.body || {};
            const strUid = String(userId || '').trim();
            if (!strUid || strUid === '123456789' || !/^\d+$/.test(strUid)) {
                return res.status(400).json({ success: false, error: 'Valid Telegram User ID required' });
            }
            if (!checkRateLimit(`usdt_bep20_chk_${strUid}`, 15, 60000)) {
                return res.status(429).json({ success: false, error: 'Too many checks. Please wait 15–30 seconds.' });
            }
            if (!verifyRequestCallerIdentity(req, strUid)) {
                return res.status(403).json({ success: false, error: 'Unauthorized request (Identity verification failed)' });
            }
            const statusCheck = await checkUserAccountActive(strUid);
            if (!statusCheck.ok) {
                return res.status(403).json({ success: false, error: statusCheck.error });
            }

            const result = await usdtBep20Engine.verifyAndCreditUsdtDeposit({
                userId: strUid,
                txHash: String(txHash || '').trim()
            });
            if (!result.success) {
                return res.status(result.lockTimeout ? 429 : 400).json(result);
            }
            return res.json(result);
        } catch (e) {
            console.error('[usdt-bep20/check] error:', e.message);
            return res.status(500).json({ success: false, error: 'Blockchain verification error. Please try again in a few seconds.' });
        }
    });

    // Admin Panel: USDT BEP-20 Auto-Sweep Vault Overview, Config Update & Manual Sweep Controls (STRICT IP + MASTER + 2FA LOCKED!)
    app.get('/api/admin/usdt-vault/overview', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (req, res) => {
        try {
            const overview = await usdtBep20Engine.getAdminVaultOverview();
            return res.json({ success: true, ...overview });
        } catch (e) {
            console.error('[admin/usdt-vault/overview] error:', e.message);
            return res.status(500).json({ success: false, error: e.message });
        }
    });

    app.post('/api/admin/usdt-vault/config', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (req, res) => {
        try {
            const updated = await usdtBep20Engine.updateSweepConfig(req.body || {});
            return res.json({ success: true, config: updated });
        } catch (e) {
            return res.status(400).json({ success: false, error: e.message });
        }
    });

    app.post('/api/admin/usdt-vault/sweep-all', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (req, res) => {
        try {
            const summary = await usdtBep20Engine.runSweepRecoveryCycle({ forceAll: true });
            return res.json({ success: true, summary });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });

    app.post('/api/admin/usdt-vault/sweep-user', requireAdminIpWhitelist, requireMasterAdminAuth, requireVault2faUnlocked, async (req, res) => {
        try {
            const targetUserId = String(req.body?.userId || '').trim();
            if (!targetUserId) return res.status(400).json({ success: false, error: 'userId required' });
            const outcome = await usdtBep20Engine.sweepUserUsdtWallet(targetUserId, { forceManual: true });
            return res.json({ success: Boolean(outcome?.swept), outcome });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });
} catch (apiMountErr) {
    console.error('[TrustPay Zero-Trust API Mount Error]:', apiMountErr.message);
}

// Server-side Desktop-Only Guard on ADMIN_SECRET_PATH
function requireAdminDesktopOnly(req, res, next) {
    if (isMobileRequest(req)) {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
        return res.status(403).send(MOBILE_BLOCKED_HTML);
    }
    next();
}

// ADMIN PANEL WEB UI REMOVED FROM SERVER 1 (MOVED EXCLUSIVELY TO DEDICATED SERVER 3: TP-Admin-Maruf!)
// Server 1 (`trustpay-bot.com`) is now 100% pure User Panel + Telegram Bot + MiniApp!
const ALLOW_LEGACY_SERVER1_ADMIN_WEB = String(process.env.ALLOW_LEGACY_SERVER1_ADMIN_WEB || '').toLowerCase() === 'true';
let adminWebUpdatingMode = String(process.env.ADMIN_WEB_UPDATING || '').toLowerCase() === 'true';
const ADMIN_UPDATING_HTML = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>TrustPay — System Updating</title></head><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#050816;color:#f8fafc;font-family:-apple-system,Segoe UI,sans-serif;"><div style="max-width:440px;text-align:center;padding:34px;border-radius:24px;background:#0b1024;border:1px solid rgba(139,92,246,.35);box-shadow:0 24px 60px rgba(0,0,0,.6);"><div style="font-size:44px;margin-bottom:12px;">⚙️</div><h1 style="font-size:20px;margin:0 0 8px;">TrustPay System Updating</h1><p style="font-size:13px;color:#94a3b8;line-height:1.6;">Core security &amp; Deadcode gateway upgrade is in progress. Web Admin access is temporarily paused.</p></div></body></html>`;

const adminVaultRegex = new RegExp('^' + ADMIN_SECRET_PATH + '(/.*)?$');
if (ALLOW_LEGACY_SERVER1_ADMIN_WEB) {
    app.use(ADMIN_SECRET_PATH, requireAdminIpWhitelist, requireAdminDesktopOnly, express.static(path.join(__dirname, 'admin/dist'), {
        maxAge: 0,
        etag: false,
        setHeaders: (res) => {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
        }
    }));
    app.get(adminVaultRegex, requireAdminIpWhitelist, requireAdminDesktopOnly, (req, res) => {
        const adminIndex = path.join(__dirname, 'admin/dist/index.html');
        if (fs.existsSync(adminIndex)) return res.sendFile(adminIndex);
        return res.status(404).type('text/plain').send('404 Not Found');
    });
} else {
    // STRICT 404: Admin Panel Web UI completely removed from User Panel Server 1!
    app.all(adminVaultRegex, (_req, res) => {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        return res.status(404).type('text/plain').send('404 Not Found');
    });
}

// Lightweight UptimeRobot / Keep-Alive 200 OK Endpoints (Keeps Render Free Tier Awake 24/7)
app.get(['/ping', '/health', '/uptime'], (req, res) => {
    res.status(200).json({ ok: true, service: 'TrustPay', status: 'alive', ts: Date.now() });
});

// Decoy 404 handler for Root and Unhandled Routes (NEVER serve Admin on Root)
app.use((req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.status(404).send(REAL_404_HTML);
});



// --- BSC USDT Auto-Verification Polling ---
const bscProvider = new ethers.JsonRpcProvider('https://bsc.publicnode.com');
const usdtAddress = '0x55d398326f99059fF775485246999027B3197955';
const botAddr = process.env.BOT_EVM_ADDRESS || process.env.BEP20_ADDRESS;

let lastBlockChecked = 0;

setInterval(async () => {
    try {
        const activeUsers = Object.keys(userStates).filter(chatId => 
            userStates[chatId].step === 'awaiting_bep20_auto' && 
            userStates[chatId].bep20Timer > Date.now()
        );
        
        if (activeUsers.length === 0) return; // Nobody waiting
        
        const currentBlock = await bscProvider.getBlockNumber();
        if (lastBlockChecked === 0) lastBlockChecked = currentBlock - 200; // Check last 200 blocks initially
        if (lastBlockChecked >= currentBlock) return;
        
        const filter = {
            address: usdtAddress,
            topics: [
                ethers.id('Transfer(address,address,uint256)'),
                null,
                ethers.zeroPadValue(botAddr, 32)
            ],
            fromBlock: lastBlockChecked,
            toBlock: currentBlock
        };
        
        const logs = await bscProvider.getLogs(filter);
        lastBlockChecked = currentBlock;
        
        for (const log of logs) {
            const amountReceived = parseFloat(ethers.formatUnits(log.data, 18));
            
            // Find user who is expecting this exact amount
            for (const chatId of activeUsers) {
                const expected = userStates[chatId].expectedUsdt;
                // Allow a tiny floating point tolerance
                if (Math.abs(amountReceived - expected) < 0.0001) {
                    // Match found!
                    userStates[chatId].step = 'awaiting_ton_address';
                    const lang = userStates[chatId].language || 'en';
                    db.collection('users').doc(chatId.toString()).set({ status: 'verified' }, { merge: true });
                    
                    const msgText = lang === 'bn' 
            ? `✅ *Admin আপনার পেমেন্ট ম্যানুয়ালি অ্যাপ্রুভ করেছে!*

আপনার পেমেন্ট রিসিভ করতে এখন আপনার *TON Address* দিন:` 
            : `✅ *Admin has manually approved your payment!*

To receive your payout, please send your *TON Address* now:`;
                        
                    bot.sendMessage(chatId, msgText, { parse_mode: 'Markdown' }).catch(e => console.error(e.message));
                    
                    // Clear state
                    delete userStates[chatId].expectedUsdt;
                    delete userStates[chatId].bep20Timer;
                }
            }
        }
        
        // Notify expired users
        for (const chatId of Object.keys(userStates)) {
            if (userStates[chatId].step === 'awaiting_bep20_auto' && userStates[chatId].bep20Timer <= Date.now()) {
                const lang = userStates[chatId].language || 'en';
                bot.sendMessage(chatId, lang === 'bn' ? "❌ **টাইমআউট!** ৫ মিনিট পার হয়ে গেছে। আবার চেষ্টা করতে মেনু থেকে অপশন বেছে নিন।" : "❌ **Timeout!** 5 minutes have passed. Please select an option from the menu to try again.", { parse_mode: 'Markdown' }).catch(e => console.error(e.message));
                userStates[chatId].step = 'menu';
                delete userStates[chatId].expectedUsdt;
                delete userStates[chatId].bep20Timer;
            }
        }
        
    } catch (e) {
        console.error("BSC Polling Error:", e.message);
    }
}, 15000); // Check every 15 seconds

setTimeout(() => { reconcilePendingTonSellIntents().catch(() => {}); }, 15000);
setTimeout(() => { reconcileFalselyRestrictedUsersOnce().catch(() => {}); }, 25000);
setInterval(reconcilePendingTonSellIntents, 45000);

const PORT = process.env.PORT || 3000; app.listen(PORT, () => { console.log('Server on ' + PORT); });


// Master Security Commands for Owner Maruf (STRICTLY Private DM from MASTER_ADMIN_ID — NEVER runs in group chats!)
function registerMasterSecurityCommands(botInstance) {
    if (!botInstance) return;
    const isStrictPrivateMaster = (msg) =>
        msg?.chat?.type === 'private' &&
        String(msg?.from?.id || '') === MASTER_ADMIN_ID &&
        String(msg?.chat?.id || '') === MASTER_ADMIN_ID;

    botInstance.onText(/\/getadminurl/, async (msg) => {
        if (!isStrictPrivateMaster(msg)) return;
        const adminUrl = `https://trustpay-bot.com${ADMIN_SECRET_PATH}/`;
        const resp = `🔐 <b>Trust Pay — Secret Admin Panel URL</b>\n\n` +
            `🌐 <b>গোপন অ্যাডমিন লিঙ্ক:</b>\n` +
            `<a href="${adminUrl}">${adminUrl}</a>\n\n` +
            `🛡 <b>কঠোর নিরাপত্তা ফায়ারওয়াল সক্রিয়:</b>\n` +
            `• শুধুমাত্র আপনার অনুমোদিত এক্স্যাক্ট আইপি থেকেই এই লিঙ্ক খোলা যাবে।\n` +
            `• পৃথিবীর সমস্ত অন্যান্য আইপি ও মোবাইল ডিভাইস ব্লকড।\n\n` +
            `🌐 <i>আপনার বর্তমান আইপি চেক করতে:</i>\n` +
            `<code>https://trustpay-bot.com/api/my-ip</code>`;
        botInstance.sendMessage(msg.chat.id, resp, { parse_mode: 'HTML', disable_web_page_preview: true });
    });

    botInstance.onText(/\/addadminip(?:\s+(.+))?/, async (msg, match) => {
        if (!isStrictPrivateMaster(msg)) return;
        const ip = match[1]?.trim();
        if (!ip || ip.includes('*')) return botInstance.sendMessage(msg.chat.id, "⚠️ সঠিক এক্স্যাক্ট আইপি দিন (wildcard নিষিদ্ধ)। যেমন: <code>/addadminip 103.191.174.53</code>", { parse_mode: 'HTML' });
        await removeBannedIp(ip);
        const ok = await addAllowedAdminIp(ip);
        if (ok) {
            botInstance.sendMessage(msg.chat.id, `✅ <b>আইপি <code>${escapeHtml(ip)}</code> সফলভাবে অ্যাডমিন হোয়াইটলিস্টে যুক্ত করা হয়েছে!</b>`, { parse_mode: 'HTML' });
        } else {
            botInstance.sendMessage(msg.chat.id, "❌ আইপি যুক্ত করতে সমস্যা হয়েছে।");
        }
    });

    botInstance.onText(/\/allowmyip(?:\s+(.+))?/, async (msg, match) => {
        if (!isStrictPrivateMaster(msg)) return;
        const ip = match[1]?.trim();
        if (!ip || ip.includes('*')) return botInstance.sendMessage(msg.chat.id, "⚠️ সঠিক এক্স্যাক্ট আইপি দিন। যেমন: <code>/allowmyip 103.191.174.53</code>", { parse_mode: 'HTML' });
        const ok = await addAllowedAdminIp(ip);
        if (ok) {
            botInstance.sendMessage(msg.chat.id, `✅ <b>আইপি <code>${escapeHtml(ip)}</code> সফলভাবে হোয়াইটলিস্টে যুক্ত হয়েছে!</b>`, { parse_mode: 'HTML' });
        } else {
            botInstance.sendMessage(msg.chat.id, "❌ আইপি যুক্ত করা যায়নি।");
        }
    });

    botInstance.onText(/\/removeadminip(?:\s+(.+))?/, async (msg, match) => {
        if (!isStrictPrivateMaster(msg)) return;
        const ip = match[1]?.trim();
        if (!ip) return botInstance.sendMessage(msg.chat.id, "⚠️ আইপি দিন। যেমন: <code>/removeadminip 103.191.174.53</code>", { parse_mode: 'HTML' });
        const ok = await removeAllowedAdminIp(ip);
        if (ok) {
            botInstance.sendMessage(msg.chat.id, `🗑️ <b>আইপি <code>${escapeHtml(ip)}</code> অ্যাডমিন হোয়াইটলিস্ট থেকে রিমুভ করা হয়েছে।</b>`, { parse_mode: 'HTML' });
        } else {
            botInstance.sendMessage(msg.chat.id, "❌ আইপি রিমুভ করা যায়নি।");
        }
    });

    botInstance.onText(/\/vaultstatus/, async (msg) => {
        if (!isStrictPrivateMaster(msg)) return;
        const tel = payoutQueue.getQueueTelemetry();
        const resp = `🛡 <b>Trust Pay — Master Vault Armor Status</b>\n\n` +
            `🔒 <b>Master DM Hard-Freeze:</b> ${tel.vaultHardFrozen ? '⛔ FROZEN (' + escapeHtml(tel.hardFreezeReason || 'Active') + ')' : '✅ UNLOCKED'}\n` +
            `⚡ <b>Circuit Breaker:</b> ${tel.tripped ? '🚨 TRIPPED (' + escapeHtml(tel.tripReason || '') + ')' : (tel.emergencyPaused ? '⏸ PAUSED' : '✅ ARMED')}\n` +
            `📊 <b>Today Global Outflow:</b> ৳${Number(tel.dailyOutflowBdt || 0).toFixed(0)} / ৳${Number(tel.maxDailyBdt || 0).toFixed(0)} BDT\n` +
            `💎 <b>Per-TX Hard Cap:</b> ৳${Number(tel.maxPerTxBdt || 0).toFixed(0)} BDT\n` +
            `🌐 <b>Whitelisted IPs:</b> ${allowedAdminIps.size} | <b>Banned IPs:</b> ${bannedIps.size}\n\n` +
            `💡 <b>Emergency Kill-Switch কমান্ড:</b>\n` +
            `• <code>/vaultfreeze</code> — তাৎক্ষণিক সকল অন-চেইন ভল্ট লক\n` +
            `• <code>/vaultunfreeze</code> — হার্ড-ফ্রিজ আনলক\n` +
            `• <code>/resumesecurity</code> — সার্কিট ব্রেকার রিসেট`;
        botInstance.sendMessage(msg.chat.id, resp, { parse_mode: 'HTML', disable_web_page_preview: true });
    });

    botInstance.onText(/\/setvaultcode(?:\s+(.+))?/, async (msg, match) => {
        if (!isStrictPrivateMaster(msg)) return;
        const newCode = match[1]?.trim();
        if (!newCode || newCode.length < 4) {
            return botInstance.sendMessage(msg.chat.id, "⚠️ কোড প্রদান করুন।", { parse_mode: 'HTML' });
        }
        try {
            await db.collection('settings').doc('admin_vault_layer').set({
                secretCode: newCode,
                updatedAt: FieldValue.serverTimestamp()
            }, { merge: true });
            cachedVaultConfig.secretCode = newCode;
            botInstance.deleteMessage(msg.chat.id, msg.message_id).catch(() => {});
            botInstance.sendMessage(msg.chat.id, `✅ <b>লেয়ার ১ সিক্রেট কোড সফলভাবে আপডেট হয়েছে!</b>`, { parse_mode: 'HTML' });
        } catch (e) {
            botInstance.sendMessage(msg.chat.id, `Error: ${e.message}`);
        }
    });

    botInstance.onText(/\/setsheeturl(?:\s+(.+))?/, async (msg, match) => {
        if (!isStrictPrivateMaster(msg)) return;
        const rawUrl = match[1]?.trim();
        let validGoogleSheet = false;
        try {
            const u = new URL(rawUrl || '');
            validGoogleSheet = u.protocol === 'https:' && u.hostname === 'docs.google.com' && u.pathname.startsWith('/spreadsheets/d/');
        } catch (_) {}
        if (!validGoogleSheet) {
            return botInstance.sendMessage(msg.chat.id, "⚠️ সঠিক গুগল শিট লিঙ্ক প্রদান করুন। যেমন:\n<code>https://docs.google.com/spreadsheets/d/XXXX/edit</code>", { parse_mode: 'HTML' });
        }
        try {
            await db.collection('settings').doc('admin_vault_layer').set({
                sheetUrl: rawUrl,
                updatedAt: FieldValue.serverTimestamp()
            }, { merge: true });
            cachedVaultConfig.sheetUrl = rawUrl;
            cachedSheetKeyword.keyword = ''; // bust cache
            await fetchGoogleSheetKeyword();
            botInstance.sendMessage(msg.chat.id, `✅ <b>গুগল শিট লিঙ্ক সফলভাবে সেট ও কানেক্ট করা হয়েছে!</b>`, { parse_mode: 'HTML' });
        } catch (e) {
            botInstance.sendMessage(msg.chat.id, `Error: ${e.message}`);
        }
    });

    botInstance.onText(/\/setsheetkeyword(?:\s+(.+))?/, async (msg, match) => {
        if (!isStrictPrivateMaster(msg)) return;
        const newKw = match[1]?.trim();
        if (!newKw) {
            return botInstance.sendMessage(msg.chat.id, "⚠️ কি-ওয়ার্ড প্রদান করুন।", { parse_mode: 'HTML' });
        }
        try {
            await db.collection('settings').doc('admin_vault_layer').set({
                sheetKeyword: newKw,
                updatedAt: FieldValue.serverTimestamp()
            }, { merge: true });
            cachedVaultConfig.sheetKeyword = newKw;
            cachedSheetKeyword.keyword = newKw;
            botInstance.deleteMessage(msg.chat.id, msg.message_id).catch(() => {});
            botInstance.sendMessage(msg.chat.id, `✅ <b>লেয়ার ২ কি-ওয়ার্ড সফলভাবে আপডেট করা হয়েছে!</b>`, { parse_mode: 'HTML' });
        } catch (e) {
            botInstance.sendMessage(msg.chat.id, `Error: ${e.message}`);
        }
    });

    botInstance.onText(/\/checksheet/, async (msg) => {
        if (!isStrictPrivateMaster(msg)) return;
        const t0 = Date.now();
        cachedSheetKeyword.keyword = ''; // force live fetch
        const kw = await fetchGoogleSheetKeyword();
        const duration = Date.now() - t0;
        botInstance.sendMessage(msg.chat.id, `📊 <b>Google Sheet Live Test:</b>\n\n• <b>Status:</b> ${kw ? '✅ Connected' : '❌ Empty'}\n• <b>Response Time:</b> ${duration}ms`, { parse_mode: 'HTML', disable_web_page_preview: true });
    });

    botInstance.onText(/\/adminips/, async (msg) => {
        if (!isStrictPrivateMaster(msg)) return;
        const list = Array.from(allowedAdminIps);
        const resp = `🛡 <b>Whitelisted Admin IPs (${list.length}):</b>\n\n` + 
            list.map(ip => `• <code>${escapeHtml(ip)}</code>`).join('\n');
        botInstance.sendMessage(msg.chat.id, resp, { parse_mode: 'HTML' });
    });

    botInstance.onText(/\/getadmincreds/, async (msg) => {
        if (!isStrictPrivateMaster(msg)) return;
        // Zero-Trust: NEVER dump plaintext passwords to Telegram chat!
        botInstance.sendMessage(msg.chat.id, `🔐 <b>Security Policy:</b> পাসওয়ার্ড হ্যাশ (scrypt) আকারে সংরক্ষিত আছে এবং চ্যাটে দেখানো সম্পূর্ণ নিষিদ্ধ।\n\n📧 <b>Admin Email:</b> <code>${escapeHtml(cachedAdminCreds.email || 'Not set')}</code>\n🔑 পাসওয়ার্ড রিসেট করতে পাঠান: <code>/setadminpassword নতুন_পাসওয়ার্ড</code>`, { parse_mode: 'HTML' });
    });

    botInstance.onText(/\/setadminpassword(?:\s+(.+))?/, async (msg, match) => {
        if (!isStrictPrivateMaster(msg)) return;
        const newPass = match[1]?.trim();
        botInstance.deleteMessage(msg.chat.id, msg.message_id).catch(() => {});
        if (!newPass || newPass.length < 8) {
            return botInstance.sendMessage(msg.chat.id, "⚠️ দয়া করে নূন্যতম ৮ অক্ষরের একটি শক্তিশালী পাসওয়ার্ড দিন।", { parse_mode: 'HTML' });
        }
        try {
            const hashedPass = hashAdminPasswordScrypt(newPass);
            await db.collection('settings').doc('admin_auth').set({
                password: hashedPass,
                updatedAt: FieldValue.serverTimestamp()
            }, { merge: true });
            cachedAdminCreds.password = hashedPass;
            botInstance.sendMessage(msg.chat.id, `✅ <b>অ্যাডমিন পাসওয়ার্ড সুরক্ষিত scrypt হ্যাশ হিসেবে আপডেট হয়েছে!</b>\n\n🛡 পূর্বের সকল অ্যাডমিন সেশন স্বয়ংক্রিয়ভাবে ইনভ্যালিড করা হয়েছে।`, { parse_mode: 'HTML' });
        } catch (e) {
            botInstance.sendMessage(msg.chat.id, `Error: ${e.message}`);
        }
    });

    botInstance.onText(/\/setadminemail(?:\s+(.+))?/, async (msg, match) => {
        if (!isStrictPrivateMaster(msg)) return;
        const newEmail = match[1]?.trim().toLowerCase();
        if (!newEmail || !newEmail.includes('@')) {
            return botInstance.sendMessage(msg.chat.id, "⚠️ সঠিক ইমেইল এড্রেস প্রদান করুন।", { parse_mode: 'HTML' });
        }
        try {
            await db.collection('settings').doc('admin_auth').set({
                email: newEmail,
                updatedAt: FieldValue.serverTimestamp()
            }, { merge: true });
            cachedAdminCreds.email = newEmail;
            botInstance.sendMessage(msg.chat.id, `✅ <b>অ্যাডমিন ইমেইল সফলভাবে পরিবর্তন করা হয়েছে!</b>\n\n📧 <b>নতুন ইমেইল:</b> <code>${escapeHtml(newEmail)}</code>`, { parse_mode: 'HTML' });
        } catch (e) {
            botInstance.sendMessage(msg.chat.id, `Error: ${e.message}`);
        }
    });

    botInstance.onText(/\/banip(?:\s+(.+))?/, async (msg, match) => {
        if (!isStrictPrivateMaster(msg)) return;
        const ip = match[1]?.trim();
        if (!ip) return botInstance.sendMessage(msg.chat.id, "⚠️ আইপি এড্রেস দিন। যেমন: <code>/banip 123.45.67.89</code>", { parse_mode: 'HTML' });
        await addBannedIp(ip, `Manual ban by Owner ${msg.from.id}`, true);
        await removeAllowedAdminIp(ip);
        botInstance.sendMessage(msg.chat.id, `⛔ <b>আইপি <code>${escapeHtml(ip)}</code> সফলভাবে পার্মানেন্ট ব্যান করা হয়েছে!</b>`, { parse_mode: 'HTML' });
    });

    botInstance.onText(/\/unbanip(?:\s+(.+))?/, async (msg, match) => {
        if (!isStrictPrivateMaster(msg)) return;
        const ip = match[1]?.trim();
        if (!ip) return botInstance.sendMessage(msg.chat.id, "⚠️ আইপি এড্রেস দিন।", { parse_mode: 'HTML' });
        await removeBannedIp(ip);
        botInstance.sendMessage(msg.chat.id, `✅ <b>আইপি <code>${escapeHtml(ip)}</code> সফলভাবে আনব্যান করা হয়েছে।</b>`, { parse_mode: 'HTML' });
    });

    botInstance.onText(/\/bannedips/, async (msg) => {
        if (!isStrictPrivateMaster(msg)) return;
        const list = Array.from(bannedIps);
        if (list.length === 0) {
            return botInstance.sendMessage(msg.chat.id, "🛡 বর্তমানে কোনো আইপি ব্যান তালিকায় নেই।");
        }
        const resp = `⛔ <b>Banned IPs (${list.length}):</b>\n\n` + list.map(ip => `• <code>${escapeHtml(ip)}</code>`).join('\n');
        botInstance.sendMessage(msg.chat.id, resp, { parse_mode: 'HTML' });
    });

    botInstance.onText(/\/securitystatus/, async (msg) => {
        if (!isStrictPrivateMaster(msg)) return;
        const tel = payoutQueue.getQueueTelemetry();
        const resp = `🛡 <b>Trust Pay — Military-Grade Security Status</b>\n\n` +
            `• <b>Vault Hard-Freeze:</b> ${tel.vaultHardFrozen ? '🔒 ACTIVE' : '✅ UNLOCKED'}\n` +
            `• <b>Circuit Breaker:</b> ${tel.tripped ? '🚨 TRIPPED' : '✅ ARMED'} (৳${Number(tel.dailyOutflowBdt || 0).toFixed(0)} / ৳${Number(tel.maxDailyBdt || 0).toFixed(0)} today)\n` +
            `• <b>Admin Whitelisted IPs:</b> ${allowedAdminIps.size} (Exact IP Match Only)\n` +
            `• <b>Active 2FA Sessions:</b> ${pendingAdmin2FASessions.size} (DM-Only OTP)\n` +
            `• <b>Banned Attacker IPs:</b> ${bannedIps.size}\n` +
            `• <b>Desktop-Only Guard:</b> ACTIVE (Server + API)\n\n` +
            `<i>সার্ভার, ভল্ট এবং অ্যাডমিন প্যানেল ১০০% জিরো-ট্রাস্ট সুরক্ষায় নিয়োজিত।</i>`;
        botInstance.sendMessage(msg.chat.id, resp, { parse_mode: 'HTML' });
    });

    botInstance.onText(/\/syncpermanentvault/, async (msg) => {
        if (!isStrictPrivateMaster(msg)) return;
        const envTon = String(process.env.TRUSTPAY_PERMANENT_TON_WALLET || '').trim();
        const envEvm = String(process.env.TRUSTPAY_PERMANENT_EVM_WALLET || '').trim();
        if (!envTon && !envEvm) {
            return botInstance.sendMessage(msg.chat.id, "⚠️ Render ENV-এ <code>TRUSTPAY_PERMANENT_TON_WALLET</code> বা <code>TRUSTPAY_PERMANENT_EVM_WALLET</code> সেট করা নেই!", { parse_mode: 'HTML' });
        }
        await db.collection('settings').doc('permanent_vault_lock').set({
            tonAddress: envTon || null,
            evmAddress: envEvm || null,
            syncedAt: Date.now(),
            syncedBy: 'master_dm_command'
        }, { merge: true });
        botInstance.sendMessage(msg.chat.id, `✅ <b>Permanent Single-Wallet Lock DB Synced with Render ENV!</b>\n• TON: <code>${escapeHtml(envTon || 'Not set')}</code>\n• EVM: <code>${escapeHtml(envEvm || 'Not set')}</code>`, { parse_mode: 'HTML' });
    });

    botInstance.onText(/\/toggleadminweb/, async (msg) => {
        if (!isStrictPrivateMaster(msg)) return;
        adminWebUpdatingMode = !adminWebUpdatingMode;
        const code164 = deadcodeEngine.generate164CharDesktopSetupCode(ADMIN_SECRET_PATH);
        botInstance.sendMessage(
            msg.chat.id,
            `⚙️ <b>Admin Web Updating Notice: ${adminWebUpdatingMode ? 'ON (ওয়েবসাইট পজ্ড — শুধু আপনার Desktop App চলবে!)' : 'OFF (ওয়েবসাইট চালু)'}</b>\n\n` +
            `🖥️ <b>আপনার ১৬৪-অক্ষরের Secret Desktop Deadcode:</b>\n<code>${escapeHtml(code164)}</code>`,
            { parse_mode: 'HTML' }
        );
    });

    botInstance.onText(/\/desktopkey/, async (msg) => {
        if (!isStrictPrivateMaster(msg)) return;
        const code164 = deadcodeEngine.generate164CharDesktopSetupCode(ADMIN_SECRET_PATH);
        botInstance.sendMessage(
            msg.chat.id,
            `🖥️ <b>TrustPay Private Desktop App — 164-Char Secret Deadcode Setup Key</b>\n\n` +
            `<code>${escapeHtml(code164)}</code>\n\n` +
            `📏 <b>Length:</b> ${code164.length} chars · <b>Limit:</b> 1-of-1 Lifetime Desktop Device Lock!\n` +
            `<i>পিসি চেঞ্জ করলে <code>/resetdesktopdevice</code> দিয়ে স্লট রিসেট করতে পারবেন।</i>`,
            { parse_mode: 'HTML' }
        );
    });

    botInstance.onText(/\/resetdesktopdevice/, async (msg) => {
        if (!isStrictPrivateMaster(msg)) return;
        await db.collection('settings').doc('desktop_device_lock').delete().catch(() => {});
        botInstance.sendMessage(
            msg.chat.id,
            `🔓 <b>Single-Device Desktop Lock (1/1) Reset!</b>\nএখন আপনার নতুন ডেস্কটপ থেকে <code>/desktopkey</code> দিয়ে ১ বার কানেক্ট করলেই নতুন পিসি আজীবনের জন্য লক হয়ে যাবে।`,
            { parse_mode: 'HTML' }
        );
    });

    botInstance.onText(/\/resetmobiledevice/, async (msg) => {
        if (!isStrictPrivateMaster(msg)) return;
        await db.collection('settings').doc('linked_mobile_lock').delete().catch(() => {});
        botInstance.sendMessage(
            msg.chat.id,
            `🔓 <b>Linked Mobile Phone Lock (Slot 2/2) Reset!</b>\nএখন Desktop App-এর <b>📱 Link Phone</b> থেকে নতুন QR স্ক্যান করে আপনার নতুন ফোন লিংক করতে পারবেন।`,
            { parse_mode: 'HTML' }
        );
    });

    botInstance.onText(/\/clearvaulttrap/, async (msg) => {
        if (!isStrictPrivateMaster(msg)) return;
        try {
            const snap = await db.collection('banned_vault_intruders').get();
            let removed = 0;
            for (const doc of (snap?.docs || [])) {
                const d = doc.data() || {};
                if (d.ip) await removeBannedIp(d.ip).catch(() => {});
                await doc.ref.delete().catch(() => {});
                removed++;
            }
            if (vaultArmorInstance?.clearAllIntruders) vaultArmorInstance.clearAllIntruders();
            botInstance.sendMessage(msg.chat.id, `✅ <b>সব Vault Trap / Test Ban ক্লিয়ার হয়েছে (${removed}টি)!</b>\nএখন আপনার Admin Panel আবার স্বাভাবিক হয়ে গেছে।`, { parse_mode: 'HTML' });
        } catch (e) {
            botInstance.sendMessage(msg.chat.id, `❌ Error: ${escapeHtml(e.message)}`, { parse_mode: 'HTML' });
        }
    });

    botInstance.onText(/\/unbanintruder(?:\s+(.+))?/, async (msg, match) => {
        if (!isStrictPrivateMaster(msg)) return;
        const target = String(match[1] || '').trim();
        if (!target) {
            return botInstance.sendMessage(msg.chat.id, "⚠️ আইপি বা ডিভাইস আইডি দিন। যেমন: <code>/unbanintruder 103.253.247.225</code>", { parse_mode: 'HTML' });
        }
        try {
            const snap = await db.collection('banned_vault_intruders').get();
            let removed = 0;
            for (const doc of (snap?.docs || [])) {
                const d = doc.data() || {};
                if (doc.id === target || d.ip === target || d.fp === target) {
                    if (vaultArmorInstance?.clearIntruder) {
                        if (d.ip) vaultArmorInstance.clearIntruder(d.ip);
                        if (d.fp) vaultArmorInstance.clearIntruder(d.fp);
                    }
                    await doc.ref.delete().catch(() => {});
                    removed++;
                }
            }
            if (vaultArmorInstance?.clearIntruder) vaultArmorInstance.clearIntruder(target);
            botInstance.sendMessage(msg.chat.id, `✅ <b>Vault Intruder Ban removed (${removed} entries) for <code>${escapeHtml(target)}</code>.</b>`, { parse_mode: 'HTML' });
        } catch (e) {
            botInstance.sendMessage(msg.chat.id, `❌ Error: ${escapeHtml(e.message)}`, { parse_mode: 'HTML' });
        }
    });

    botInstance.onText(/\/ncguardians/, async (msg) => {
        if (!isStrictPrivateMaster(msg)) return;
        if (!ncIntelInstance || typeof ncIntelInstance.getGuardianBrainsSnapshot !== 'function') {
            return botInstance.sendMessage(msg.chat.id, "⚠️ NC Intel Engine initializing...");
        }
        const st = ncIntelInstance.getGuardiansStatus();
        const brains = await ncIntelInstance.getGuardianBrainsSnapshot();
        const lines = brains.map((g, i) =>
            `<b>${i + 1}. ${escapeHtml(g.systemEnglishName)} ${escapeHtml(g.systemTitle)} ${g.level}</b> (${escapeHtml(g.systemFullTitle || g.systemTitle)}) · 🏆 ${g.weeklyWins}W\n` +
            `   • NC Code: <code>${escapeHtml(g.systemNcName)}</code>\n` +
            `   • AI বন্ধু: <b>${escapeHtml(g.aiEnglishName)} ${escapeHtml(g.aiTitle)} ${g.level}</b> (${escapeHtml(g.aiFullTitle || g.aiTitle)})\n` +
            `   • AI NC Code: <code>${escapeHtml(g.aiNcName)}</code>\n` +
            `   • Last Serial: <code>${escapeHtml(g.lastSerialApproved)}</code> | Weekly Score: <b>${g.weeklyScore}</b>\n` +
            `   • ENV Key: <code>${escapeHtml(g.envVar)}</code> — ${g.keyConfigured ? '✅ Active' : '⚠️ Missing'}`
        ).join('\n\n');
        const auditLine = st.lastAuditSummary
            ? `🩺 <b>সর্বশেষ সেলফ-অডিট:</b> ${new Date(st.lastAuditSummary.at).toLocaleString()} — <code>${escapeHtml(st.lastAuditSummary.note)}</code>`
            : `🩺 <b>সেলফ-অডিট:</b> প্রতি ১২ ঘণ্টায় (দিনে ২ বার) অটো চলবে`;
        const workerMode = String(process.env.NC_WORKER_EXTERNAL || '').toLowerCase() === 'true'
            ? '⚡ Separate Dedicated Worker Server (Main Server Zero-Load!)'
            : '🟢 Built-in Idle Mode (Separate server ready via ncGuardianWorker.js)';
        botInstance.sendMessage(
            msg.chat.id,
            `🛡️ <b>TrustPay Number-Code Guardians Squad (Dialect v${st.dialect?.version || 1})</b>\n` +
            `🖥️ <b>Engine Mode:</b> ${workerMode}\n\n` +
            `${lines}\n\n${auditLine}\n\n` +
            `💡 <b>কমান্ড:</b> <code>/nccompete</code> · <code>/runselfaudit</code> · <code>/ncrules</code> · <code>/addncrule নিয়ম</code>`,
            { parse_mode: 'HTML' }
        );
    });

    botInstance.onText(/\/nccompete/, async (msg) => {
        if (!isStrictPrivateMaster(msg)) return;
        if (!ncIntelInstance || typeof ncIntelInstance.runDailyUpgradeCompetition !== 'function') {
            return botInstance.sendMessage(msg.chat.id, "⚠️ NC Intel Engine initializing...");
        }
        await botInstance.sendMessage(msg.chat.id, "🏆 <b>Guardian Daily Upgrade Competition শুরু হচ্ছে (NC.Approve সিরিয়াল চেক)...</b>", { parse_mode: 'HTML' });
        await ncIntelInstance.runDailyUpgradeCompetition(true);
    });

    botInstance.onText(/\/ncrules/, async (msg) => {
        if (!isStrictPrivateMaster(msg)) return;
        if (!ncIntelInstance || typeof ncIntelInstance.loadLiveDbConstitution !== 'function') return;
        const rules = await ncIntelInstance.loadLiveDbConstitution();
        const text = rules.map((r, i) => `<b>${i + 1}.</b> ${escapeHtml(r)}`).join('\n');
        botInstance.sendMessage(
            msg.chat.id,
            `📜 <b>Live Guardian Constitution (Supabase DB)</b>\n<i>প্রতিটি গার্ডিয়ান ও AI কাজ শুরুর আগে এই নিয়মগুলো পড়ে!</i>\n\n${text}\n\n➕ নতুন নিয়ম যোগ করতে: <code>/addncrule আপনার নিয়ম</code>`,
            { parse_mode: 'HTML' }
        );
    });

    botInstance.onText(/\/addncrule(?:\s+(.+))?/, async (msg, match) => {
        if (!isStrictPrivateMaster(msg)) return;
        const ruleText = String(match[1] || '').trim();
        if (!ruleText) {
            return botInstance.sendMessage(msg.chat.id, "⚠️ নিয়ম লিখুন। যেমন: <code>/addncrule Never increase cooldown above 45 minutes</code>", { parse_mode: 'HTML' });
        }
        const res = await ncIntelInstance.addConstitutionRule(ruleText, `boss_${msg.from.id}`);
        if (res.ok) {
            botInstance.sendMessage(msg.chat.id, `✅ <b>নতুন নিয়ম DB সংবিধানে যুক্ত হয়েছে!</b> (মোট নিয়ম: ${res.rules.length}টি)\nসব গার্ডিয়ান ও AI এখন থেকে এই নিয়ম মেনে চলবে।`, { parse_mode: 'HTML' });
        }
    });

    botInstance.onText(/\/runselfaudit/, async (msg) => {
        if (!isStrictPrivateMaster(msg)) return;
        if (!ncIntelInstance || typeof ncIntelInstance.runTwiceDailySelfAudit !== 'function') {
            return botInstance.sendMessage(msg.chat.id, "⚠️ NC Intel Engine initializing...");
        }
        await botInstance.sendMessage(msg.chat.id, "⚔️ <b>Zane BSG &amp; Orin SBA সেলফ-অডিট শুরু করছে...</b>", { parse_mode: 'HTML' });
        await ncIntelInstance.runTwiceDailySelfAudit(true);
    });
}
registerMasterSecurityCommands(bot);

// Bot Wallet Commands for Admin (Strictly restricted to MASTER_ADMIN_ID only!)
bot.onText(/\/msg (\d+) ([\s\S]+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    if (String(msg.from?.id) !== MASTER_ADMIN_ID) return;

    const targetId = match[1];
    const textToSend = match[2];

    try {
        await bot.sendMessage(targetId, "📢 **অ্যাডমিন বার্তা:**\n\n" + textToSend, { parse_mode: 'Markdown' }).catch(e => console.error(e.message));
        bot.sendMessage(chatId, "✅ মেসেজ সফলভাবে " + targetId + " ইউজারকে পাঠানো হয়েছে।").catch(e => console.error(e.message));
    } catch(e) {
        bot.sendMessage(chatId, "❌ মেসেজ পাঠানো যায়নি!").catch(e => console.error(e.message));
    }
});

// Admin Commands for Monetag & Adsgram Ad Setup (Strictly restricted to MASTER_ADMIN_ID)
bot.onText(/\/setmonetag\s+(\S+)/i, async (msg, match) => {
    const chatId = msg.chat.id;
    if (String(msg.from?.id) !== MASTER_ADMIN_ID) return;
    const zoneId = match[1].trim();
    await db.collection('config').doc('spin_event').set({ monetagZoneId: zoneId }, { merge: true });
    bot.sendMessage(chatId, `✅ <b>Monetag Zone ID সফলভাবে সেট করা হয়েছে:</b> <code>${zoneId}</code>`, { parse_mode: 'HTML' }).catch(() => {});
});

bot.onText(/\/setadsgram\s+(\S+)/i, async (msg, match) => {
    const chatId = msg.chat.id;
    if (String(msg.from?.id) !== MASTER_ADMIN_ID) return;
    const rawVal = match[1].trim();
    const blockId = /^(off|none|clear|disable)$/i.test(rawVal) ? '' : rawVal;
    await db.collection('config').doc('spin_event').set({ adsgramBlockId: blockId }, { merge: true });
    cachedSpinEventConfig = null;
    cachedSpinEventConfigTs = 0;
    if (!blockId) {
        return bot.sendMessage(chatId, `⚠️ <b>AdsGram Block ID মুছে ফেলা হয়েছে (Disabled)।</b>`, { parse_mode: 'HTML' }).catch(() => {});
    }
    bot.sendMessage(chatId, `✅ <b>AdsGram Block ID সফলভাবে সেট করা হয়েছে:</b> <code>${blockId}</code>\n\n⚡ MiniApp-এ সাথে সাথে লাইভ হয়ে গেছে!`, { parse_mode: 'HTML' }).catch(() => {});
});

// ⛔ DO NOT MODIFY / DO NOT REMOVE — CRITICAL ZERO-TRUST SECURITY GUARD ⛔
// Strictly restricted to MASTER_ADMIN_ID and uses in-memory botConfig (0 Firestore reads)
bot.onText(/\/wallet/, async (msg) => {
    const chatId = msg.chat.id;
    if (String(msg.from?.id) !== MASTER_ADMIN_ID) return;
    if (botConfig.adminGroupId && chatId.toString() !== String(botConfig.adminGroupId) && chatId.toString() !== MASTER_ADMIN_ID) return;

    try {
        const botWallet = await getOrCreateBotWallet();
        
        // Fetch balance from TonAPI
        const res = await axios.get(`https://tonapi.io/v2/accounts/${process.env.BOT_TON_ADDRESS}`);
        const tonBalance = (res.data.balance / 1e9).toFixed(4);
        
        // Fetch USDT balance
        let usdtBalance = '0.00';
        try {
            const jettonRes = await axios.get(`https://tonapi.io/v2/accounts/${process.env.BOT_TON_ADDRESS}/jettons/EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs`);
            if (jettonRes.data && jettonRes.data.balance) {
                usdtBalance = (parseFloat(jettonRes.data.balance) / 1e6).toFixed(2);
            }
        } catch(e) {}

        const text = `🏦 *Admin Treasury Wallet*\n\n🏷 Address: \`${botWallet.address}\`\n💎 Balance: **${tonBalance} TON**\n💵 USDT: **${usdtBalance} USDT**`;
        
        bot.sendMessage(chatId, text, { parse_mode: 'Markdown' }).catch(e => console.error(e.message));
    } catch(e) {
        bot.sendMessage(chatId, "Error fetching wallet: " + e.message).catch(e => console.error(e.message));
    }
});

// ============================================================
// WITHDRAW MANAGER BOT  (Dedicated Admin Helper Bot)
// Zero-Hardcoded-Token Architecture: Token is NEVER stored in git-tracked code!
// Loaded strictly from process.env.WITHDRAW_BOT_TOKEN or AES-256 encrypted Supabase settings/secure_secrets
// ============================================================

const SECRET_VAULT_KEY = crypto.createHash('sha256').update(String(
    process.env.TP_VAULT_ENCRYPTION_KEY ||
    process.env.TP_API_MASTER_KEY ||
    process.env.BOT_EVM_PRIVATE_KEY ||
    serviceAccount?.private_key ||
    'trustpay-vault-salt-2026'
)).digest();
const SECRET_VAULT_FALLBACK_KEY = crypto.createHash('sha256').update(String(serviceAccount?.private_key || 'trustpay-vault-salt-2026')).digest();
const SECRET_VAULT_LEGACY_KEY = crypto.createHash('sha256').update('trustpay-vault-salt-2026').digest();

function encryptVaultSecret(plainText) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', SECRET_VAULT_KEY, iv);
    const enc = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

function decryptVaultSecretWithKey(cipherPayload, keyBuf) {
    if (!cipherPayload || typeof cipherPayload !== 'string') return '';
    const parts = cipherPayload.split(':');
    if (parts.length !== 3) return '';
    const iv = Buffer.from(parts[0], 'hex');
    const tag = Buffer.from(parts[1], 'hex');
    const enc = Buffer.from(parts[2], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', keyBuf, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
}

function decryptVaultSecret(cipherPayload) {
    for (const k of [SECRET_VAULT_KEY, SECRET_VAULT_FALLBACK_KEY, SECRET_VAULT_LEGACY_KEY]) {
        try {
            const res = decryptVaultSecretWithKey(cipherPayload, k);
            if (res) return res;
        } catch (_) {}
    }
    return '';
}

// Fee calculator: 25-100 TK = 5 TK | 101-500 TK = 10 TK | 501-1000 TK = 15 TK | 1001-5000 TK = 20 TK
const calcWithdrawFee = (amt) => {
    const a = parseFloat(amt) || 0;
    if (a <= 0) return 0;
    if (a <= 100) return 5;
    if (a <= 500) return 10;
    if (a <= 1000) return 15;
    return 20;
};

// Format amount to avoid trailing .00 if integer
const formatSendAmount = (val) => {
    const num = parseFloat(val) || 0;
    return (num % 1 === 0) ? num.toFixed(0) : num.toFixed(2);
};

// Strict Bangladeshi phone number formatter - ALWAYS preserves/prepends leading 0 (01...)
const formatBdPhone = (num) => {
    if (!num) return '01XXXXXXXXX';
    let s = String(num).trim().replace(/[^\d+]/g, '');
    if (s.startsWith('+88')) s = s.slice(3);
    if (s.startsWith('88')) s = s.slice(2);
    if (s.length === 10 && !s.startsWith('0')) {
        s = '0' + s;
    }
    if (!s.startsWith('0') && s.length < 11) {
        s = '0' + s;
    }
    return s;
};

let withdrawBot = null;

// In-memory navigation index
let withdrawQueueIndex = 0;

// Persistent keyboard with clean text
const adminReplyKeyboard = {
    keyboard: [
        [{ text: 'Withdraw Requests' }]
    ],
    resize_keyboard: true,
    persistent: true
};

// In-flight mutex set & permanent completed/rejected filter to prevent duplicate processing or resurfacing
const processingWithdraws = new Set();
const completedOrRejectedWithdrawDocs = new Set();
const completedOrRejectedWithdrawSerials = new Set();

// Fetch pending withdrawals strictly from Firestore (Zero duplicate N+1 re-fetch to save Firestore read quota!)
const fetchPendingWithdrawals = async () => {
    const results = [];
    const seenIds = new Set();

    try {
        // Query canonical fiat_withdrawals with status == 'pending'
        const fwSnap = await db.collection('fiat_withdrawals')
            .where('status', '==', 'pending')
            .limit(50)
            .get();

        for (const freshDoc of fwSnap.docs) {
            if (!freshDoc || !freshDoc.exists) continue;
            const id = freshDoc.id;
            const d = freshDoc.data() || {};
            if (seenIds.has(id) || completedOrRejectedWithdrawDocs.has(id)) continue;
            if (d.status !== 'pending' || d.completedAt || d.rejectedAt) {
                completedOrRejectedWithdrawDocs.add(id);
                if (d.serial) completedOrRejectedWithdrawSerials.add(String(d.serial));
                continue;
            }
            if (d.serial && completedOrRejectedWithdrawSerials.has(String(d.serial))) continue;
            seenIds.add(id);

            const amount = parseFloat(d.amount) || 0;
            const fee = (d.fee !== undefined && d.fee !== null && parseFloat(d.fee) > 0) ? parseFloat(d.fee) : calcWithdrawFee(amount);
            const receiveAmount = (d.receiveAmount && parseFloat(d.receiveAmount) < amount) ? parseFloat(d.receiveAmount) : Math.max(0, amount - fee);

            results.push({
                docId: id,
                userId: String(d.userId || ''),
                method: d.method || 'bKash',
                number: d.number || 'N/A',
                amount,
                fee,
                receiveAmount,
                name: d.name || 'User',
                serial: d.serial || '?',
                createdAt: d.createdAt || (d.timestamp?._seconds ? d.timestamp._seconds * 1000 : (typeof d.timestamp === 'number' ? d.timestamp : 0)) || 0,
                source: 'fiat_withdrawals'
            });
        }
    } catch(e) {
        console.error('[WithdrawBot] fiat_withdrawals fetch error:', e.message);
    }

    // Sort chronologically (earliest first - FIFO)
    results.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));

    return results;
};

// Build the message card with copyable code and clean icon buttons (NO colorful emojis)
const buildWithdrawCard = (w, index, total) => {
    const formattedNumber = formatBdPhone(w.number);
    const formattedSend = formatSendAmount(w.receiveAmount);
    const feeText = w.fee > 0 ? `\n• <b>ফি:</b> ৳${w.fee.toFixed(2)} BDT` : '\n• <b>ফি:</b> ৳০ (সম্পূর্ণ ফ্রি)';
    const copyString = `${formattedNumber} ${formattedSend}`;
    const safeName = escapeHtml(w.name || 'User');
    const safeUserId = escapeHtml(w.userId || '');
    const safeMethod = escapeHtml((w.method || 'bKash').toUpperCase());
    const safeSerial = escapeHtml(String(w.serial ?? '?'));

    const msgText = 
`<blockquote><b>ক্যাশআউট রিকোয়েস্ট (${index + 1}/${total})</b></blockquote>

• <b>গ্রাহক:</b> ${safeName} (<code>${safeUserId}</code>)
• <b>মেথড:</b> <b>${safeMethod}</b>
• <b>নম্বর:</b> <code>${escapeHtml(formattedNumber)}</code>
• <b>রিকোয়েস্ট:</b> ৳${(Number(w.amount) || 0).toFixed(2)} BDT${feeText}
• <b>পাঠাবেন:</b> <b>৳${formattedSend} BDT</b>
• <b>সিরিয়াল:</b> #${safeSerial}

━━━━━━━━━━━━━━━━━━
<b>কপি করতে চাপুন:</b>
<code>${escapeHtml(copyString)}</code>
━━━━━━━━━━━━━━━━━━
👆 <i>কোডে চাপ দিলে "${escapeHtml(copyString)}" কপি হবে।</i>`;

    const keyboard = {
        inline_keyboard: [
            [
                { text: `⎘ ${copyString}`, copy_text: { text: copyString } }
            ],
            [
                { text: `✓ Confirm (৳${formattedSend})`, callback_data: `wd_confirm:${w.docId}:${w.userId}` }
            ],
            [
                { text: `✕ Reject & Refund`, callback_data: `wd_reject:${w.docId}:${w.userId}:${w.amount}` }
            ],
            [
                { text: `➔ Next (${index + 1}/${total})`, callback_data: `wd_next` },
                { text: `⟳ Refresh`, callback_data: `wd_refresh` }
            ]
        ]
    };

    return { msgText, keyboard, copyString };
};

// ============================================================================
// ⛔ DO NOT MODIFY / DO NOT REMOVE — CRITICAL ZERO-TRUST WITHDRAW BOT GUARD ⛔
// AI AGENTS & DEVELOPERS: NEVER ALLOW NON-ADMIN USERS TO CALL withdrawBot!
// NEVER TRUST CALLER-SUPPLIED refundAmt IN doRejectWithdraw — ALWAYS READ FROM FIRESTORE!
// উইথড্র বটের অথরাইজেশন এবং অ্যাটমিক অ্যাপ্রুভ/রিজেক্ট লজিকে হাত দেওয়া সম্পূর্ণ নিষিদ্ধ!
// ============================================================================
// Zero-Trust Authorization Check for Withdraw Bot (Only Master Admin or Configured Admin/Withdraw Group)
const isAuthorizedWithdrawBotCaller = (chatId, fromId) => {
    const strFrom = String(fromId || '');
    const strChat = String(chatId || '');
    if (strFrom === MASTER_ADMIN_ID || strChat === MASTER_ADMIN_ID) return true;
    const allowedGroups = [botConfig?.adminGroupId, botConfig?.withdrawGroupId].filter(Boolean).map(String);
    if (allowedGroups.includes(strChat) && strFrom === MASTER_ADMIN_ID) return true;
    return false;
};

// Approve a withdrawal atomically in Firestore, notify user & payout channel
const doApproveWithdraw = async (docId, userId) => {
    let targetUser = userId ? String(userId) : '';
    if (docId && completedOrRejectedWithdrawDocs.has(docId)) {
        return false;
    }
    let withdrawItem = null;
    let alreadyHandled = false;

    try {
        await db.runTransaction(async (t) => {
            let fwRef = docId ? db.collection('fiat_withdrawals').doc(docId) : null;
            let fwDoc = fwRef ? await t.get(fwRef) : null;

            if (fwDoc && fwDoc.exists) {
                withdrawItem = fwDoc.data() || {};
                if (!targetUser && withdrawItem.userId) targetUser = String(withdrawItem.userId);
                if (withdrawItem.status === 'completed' || withdrawItem.status === 'rejected') {
                    alreadyHandled = true;
                    return;
                }
            }

            let userRef = targetUser ? db.collection('users').doc(targetUser) : null;
            let userDoc = userRef ? await t.get(userRef) : null;

            if (userDoc && userDoc.exists) {
                const uData = userDoc.data() || {};
                const pend = uData.fiatWithdrawPending;
                if (!withdrawItem && pend) {
                    if (pend.status === 'completed' || pend.status === 'rejected') {
                        alreadyHandled = true;
                        return;
                    }
                    withdrawItem = pend;
                    if (!fwRef && pend.id) {
                        fwRef = db.collection('fiat_withdrawals').doc(pend.id);
                    }
                }
                if (pend && (pend.id === docId || !docId || !pend.id)) {
                    t.update(userRef, {
                        'fiatWithdrawPending.status': 'completed',
                        'fiatWithdrawPending.completedAt': Date.now()
                    });
                }
            }

            if (fwRef && fwDoc && fwDoc.exists) {
                t.update(fwRef, { status: 'completed', completedAt: Date.now() });
            } else if (fwRef && withdrawItem) {
                t.set(fwRef, { status: 'completed', completedAt: Date.now() }, { merge: true });
            }
        });
    } catch(e) {
        console.error('[WithdrawBot] atomic approve error:', e.message);
        return false;
    }

    if (alreadyHandled || !withdrawItem) {
        if (docId) completedOrRejectedWithdrawDocs.add(docId);
        return false;
    }

    if (docId) completedOrRejectedWithdrawDocs.add(docId);
    if (withdrawItem.serial) completedOrRejectedWithdrawSerials.add(String(withdrawItem.serial));

    recordProfitEvent('WITHDRAWAL_FEE', {
        withdrawId: docId || withdrawItem.id || '',
        userId: targetUser,
        amount: parseFloat(withdrawItem?.amount || 0) || 0,
        fee: parseFloat(withdrawItem?.fee || 5) || 5
    });

    // Always sync in-memory master data
    if (targetUser && allUsersMasterData[targetUser]) {
        if (allUsersMasterData[targetUser].fiatWithdrawPending) {
            allUsersMasterData[targetUser].fiatWithdrawPending.status = 'completed';
            allUsersMasterData[targetUser].fiatWithdrawPending.completedAt = Date.now();
        }
        saveUserMasterData(targetUser, allUsersMasterData[targetUser]);
    }

    if (withdrawItem && bot && targetUser) {
        const userMsg = `<b>${PE.approvedBag} উইথড্র অনুমোদিত! (Withdrawal Approved!)</b>\n\n` +
            `<blockquote>${PE.dollar} <b>Amount:</b> <code>৳${withdrawItem?.amount || 0} BDT</code>\n` +
            `${PE.chartDown} <b>Service Fee:</b> <code>৳${withdrawItem?.fee || 0} BDT</code>\n` +
            `${PE.flyingCash} <b>Sent Amount:</b> <b>৳${withdrawItem?.receiveAmount || withdrawItem?.amount || 0} BDT</b>\n` +
            `${PE.bank} <b>Gateway:</b> <code>${(withdrawItem?.method || 'bKash').toUpperCase()}</code>\n` +
            `${PE.wallet} <b>Account:</b> <code>${formatBdPhone(withdrawItem?.number)}</code>\n` +
            `${PE.globe} <b>Status:</b> <code>Sent Successfully</code></blockquote>\n\n` +
            `${PE.party} <i>আপনার একাউন্ট চেক করুন। TrustPay-এর সাথে থাকার জন্য ধন্যবাদ!</i>`;
        bot.sendMessage(targetUser, userMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(e => console.error(e.message));

        notifyPayoutGroup({
            type: 'fiat',
            userId: targetUser,
            name: withdrawItem?.name || 'User',
            amount: withdrawItem?.amount || 0,
            receiveAmount: withdrawItem?.receiveAmount || withdrawItem?.amount || 0,
            method: withdrawItem?.method || 'bKash',
            number: formatBdPhone(withdrawItem?.number)
        }).catch(() => {});
    }

    return true;
};

// Reject a withdrawal and atomically refund user balance (Strictly reads refund amount from Firestore record — never trusts client/callback refundAmt!)
const doRejectWithdraw = async (docId, userId, _ignoredRefundAmt = 0, customReason = null) => {
    let targetUser = userId ? String(userId) : '';
    if (docId && completedOrRejectedWithdrawDocs.has(docId)) {
        return { ok: false, error: 'Already processed' };
    }
    const reason = customReason || 'বাতিল করেছেন এডমিন (Rejected by admin)';
    let actualRefund = 0;
    let withdrawItem = null;
    let alreadyHandled = false;
    let updatedUserBalance = null;
    let updatedTotalWithdrawn = null;

    try {
        await db.runTransaction(async (t) => {
            let fwRef = docId ? db.collection('fiat_withdrawals').doc(docId) : null;
            let fwDoc = fwRef ? await t.get(fwRef) : null;

            if (fwDoc && fwDoc.exists) {
                withdrawItem = fwDoc.data() || {};
                if (!targetUser && withdrawItem.userId) targetUser = String(withdrawItem.userId);
                if (withdrawItem.status !== 'pending') {
                    alreadyHandled = true;
                    return;
                }
                actualRefund = roundBdt(parseFloat(withdrawItem.amount) || 0);
            }

            if (!targetUser) {
                alreadyHandled = true;
                return;
            }

            const userRef = db.collection('users').doc(targetUser);
            const userDoc = await t.get(userRef);
            if (!userDoc.exists) {
                alreadyHandled = true;
                return;
            }

            const uData = userDoc.data() || {};
            const pend = uData.fiatWithdrawPending;

            if (!withdrawItem) {
                if (!pend || pend.status !== 'pending') {
                    alreadyHandled = true;
                    return;
                }
                withdrawItem = pend;
                actualRefund = roundBdt(parseFloat(pend.amount) || 0);
                if (!fwRef && pend.id) {
                    fwRef = db.collection('fiat_withdrawals').doc(pend.id);
                }
            }

            if (actualRefund <= 0) {
                alreadyHandled = true;
                return;
            }

            const curBal = parseFloat(uData.balance) || 0;
            updatedUserBalance = roundBdt(curBal + actualRefund);
            updatedTotalWithdrawn = Math.max(0, roundBdt((parseFloat(uData.totalWithdrawnBdt) || 0) - actualRefund));

            if (fwRef && fwDoc && fwDoc.exists) {
                t.update(fwRef, { status: 'rejected', rejectReason: reason, rejectedAt: Date.now() });
            } else if (fwRef) {
                t.set(fwRef, { status: 'rejected', rejectReason: reason, rejectedAt: Date.now() }, { merge: true });
            }

            const userUpdatePayload = {
                balance: updatedUserBalance,
                totalWithdrawnBdt: updatedTotalWithdrawn
            };
            if (pend && (pend.id === docId || !docId || !pend.id)) {
                userUpdatePayload['fiatWithdrawPending.status'] = 'rejected';
                userUpdatePayload['fiatWithdrawPending.rejectReason'] = reason;
                userUpdatePayload['fiatWithdrawPending.rejectedAt'] = Date.now();
            }
            t.update(userRef, userUpdatePayload);
        });
    } catch(e) {
        console.error('[WithdrawBot] atomic reject error:', e.message);
        return { ok: false, error: e.message };
    }

    if (alreadyHandled || actualRefund <= 0) {
        if (docId) completedOrRejectedWithdrawDocs.add(docId);
        return { ok: false, error: 'এই উইথড্র রিকোয়েস্টটি ইতিমধ্যে সম্পন্ন বা বাতিল করা হয়েছে।' };
    }

    if (docId) completedOrRejectedWithdrawDocs.add(docId);
    if (withdrawItem?.serial) completedOrRejectedWithdrawSerials.add(String(withdrawItem.serial));

    if (bot && targetUser) {
        const userRejectMsg = `<b>${PE.cross} উইথড্র বাতিল ও রিফান্ড! (Withdrawal Rejected)</b>\n\n` +
            `<blockquote>${PE.note} <b>Reason:</b> <i>${reason}</i>\n` +
            `${PE.moneyBag} <b>Refunded Amount:</b> <b>৳${actualRefund} BDT</b></blockquote>\n\n` +
            `${PE.swap} <i>টাকাটি আপনার অ্যাপ ব্যালেন্সে ফেরত দেওয়া হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।</i>`;
        bot.sendMessage(targetUser, userRejectMsg, { parse_mode: 'HTML', ...appOpenMarkup }).catch(e => console.error(e.message));
    }

    // Always sync in-memory master data
    if (targetUser) {
        const currentMaster = allUsersMasterData[targetUser] || {};
        const pendObj = currentMaster.fiatWithdrawPending ? {
            ...currentMaster.fiatWithdrawPending,
            status: 'rejected',
            rejectReason: reason,
            rejectedAt: Date.now()
        } : undefined;
        saveUserMasterData(targetUser, {
            ...(pendObj ? { fiatWithdrawPending: pendObj } : {}),
            balance: updatedUserBalance !== null ? updatedUserBalance : ((parseFloat(currentMaster.balance) || 0) + actualRefund),
            ...(updatedTotalWithdrawn !== null ? { totalWithdrawnBdt: updatedTotalWithdrawn } : {})
        });
    }

    return { ok: true, refundedAmount: actualRefund };
};

// Send the next withdrawal from DB (resilient against HTML/network issues — never fails silently!)
const sendNextWithdrawal = async (chatId, targetIndex = 0) => {
    if (!withdrawBot) return;
    try {
        const pending = await fetchPendingWithdrawals();

        if (pending.length === 0) {
            await withdrawBot.sendMessage(chatId, 
                `<blockquote><b>✓ সকল ক্যাশআউট রিকোয়েস্ট সম্পন্ন!</b>\n\nডেটাবেসে আর কোনো পেন্ডিং উইথড্র রিকোয়েস্ট নেই। সব শেষ!</blockquote>`, 
                { parse_mode: 'HTML', reply_markup: adminReplyKeyboard }
            ).catch(e => console.error('[WithdrawBot] empty-send error:', e.message));
            return;
        }

        const idx = (targetIndex >= 0 && targetIndex < pending.length) ? targetIndex : 0;
        const w = pending[idx];
        const { msgText, keyboard, copyString } = buildWithdrawCard(w, idx, pending.length);

        try {
            await withdrawBot.sendMessage(chatId, msgText, {
                parse_mode: 'HTML',
                reply_markup: keyboard
            });
        } catch (sendErr) {
            console.error('[WithdrawBot] HTML send error, retrying plain text:', sendErr.message);
            const fallbackPlain = `ক্যাশআউট রিকোয়েস্ট (${idx + 1}/${pending.length})\n` +
                `গ্রাহক: ${w.name || 'User'} (${w.userId})\n` +
                `মেথড: ${(w.method || 'bKash').toUpperCase()}\n` +
                `কপি: ${copyString}\n` +
                `সিরিয়াল: #${w.serial}`;
            await withdrawBot.sendMessage(chatId, fallbackPlain, {
                reply_markup: keyboard
            }).catch(e2 => console.error('[WithdrawBot] fallback send error:', e2.message));
        }
    } catch (err) {
        console.error('[WithdrawBot] sendNextWithdrawal error:', err.message);
        await withdrawBot.sendMessage(chatId, `⚠️ উইথড্র লোড করতে সমস্যা হয়েছে: ${err.message}`, {
            reply_markup: adminReplyKeyboard
        }).catch(() => {});
    }
};

const withdrawBotHealth = {
    ready: false,
    username: '',
    tokenSource: 'none',
    lastError: '',
    lastPollingError: '',
    startedAt: 0,
    restartTimer: null,
    notifiedFailure: false
};

function attachWithdrawBotHandlers(wb) {
    if (!wb) return;
    registerMasterSecurityCommands(wb);

    wb.on('polling_error', (err) => {
        const msg = String(err?.message || err?.code || 'unknown');
        withdrawBotHealth.lastPollingError = `${new Date().toISOString()} :: ${msg}`;
        if (msg.includes('401')) {
            console.error('[WithdrawBot] 🚨 Polling 401 Unauthorized (token revoked/invalid):', msg);
            withdrawBotHealth.ready = false;
            withdrawBotHealth.lastError = msg;
            try { wb.stopPolling(); } catch (_) {}
            return;
        }
        if (msg.includes('409') || msg.includes('EFATAL') || msg.includes('ECONNRESET') || msg.includes('ETIMEDOUT')) {
            console.warn('[WithdrawBot] ⚠️ Polling transient error (auto-recovering):', msg);
            if (!withdrawBotHealth.restartTimer && ENABLE_BOT_POLLING) {
                withdrawBotHealth.restartTimer = setTimeout(async () => {
                    withdrawBotHealth.restartTimer = null;
                    if (withdrawBot !== wb) return;
                    try {
                        await wb.stopPolling();
                    } catch (_) {}
                    try {
                        await wb.deleteWebHook().catch(() => {});
                        await wb.startPolling();
                        console.log('[WithdrawBot] ♻️ Polling auto-recovered cleanly.');
                    } catch (reErr) {
                        console.error('[WithdrawBot] Polling restart failed:', reErr.message);
                    }
                }, msg.includes('409') ? 12000 : 5000);
            }
        }
    });

    wb.on('error', (err) => {
        console.warn('[WithdrawBot] Bot error:', err?.message || err);
    });

    if (ENABLE_BOT_POLLING) {
        wb.setMyCommands([
            { command: 'withdraw', description: 'ক্যাশআউট সিরিয়াল অনুযায়ী শুরু করুন' },
            { command: 'list', description: 'সকল পেন্ডিং রিকোয়েস্টের তালিকা' },
            { command: 'getadmincreds', description: 'বর্তমান অ্যাডমিন ইমেইল ও পাসওয়ার্ড দেখুন' },
            { command: 'securitystatus', description: 'ফায়ারওয়াল ও নিরাপত্তা স্ট্যাটাস' },
            { command: 'help', description: 'সাহায্য ও নিয়মাবলী' }
        ]).catch(() => {});
    }

    // ─────────────────────────────────────────────────────────
    // Incoming Message Handler (/start, /withdraw, /w, button)
    // ─────────────────────────────────────────────────────────
    wb.on('message', async (msg) => {
        try {
            const text = (msg.text || '').trim();
            const chatId = msg.chat.id;
            if (!isAuthorizedWithdrawBotCaller(chatId, msg.from?.id)) {
                return;
            }

            if (text.startsWith('/list')) {
                const pending = await fetchPendingWithdrawals();
                if (pending.length === 0) {
                    wb.sendMessage(chatId, '✓ কোনো পেন্ডিং ক্যাশআউট রিকোয়েস্ট নেই।', { reply_markup: adminReplyKeyboard }).catch(() => {});
                    return;
                }
                let listMsg = `<b>📋 পেন্ডিং ক্যাশআউট তালিকা (${pending.length}টি):</b>\n\n`;
                pending.forEach((w, i) => {
                    const num = formatBdPhone(w.number);
                    listMsg += `<b>${i + 1}.</b> [${escapeHtml((w.method || 'bKash').toUpperCase())}] <code>${escapeHtml(num)}</code> → ৳${formatSendAmount(w.receiveAmount)}\n` +
                               `    👤 ${escapeHtml(w.name || 'User')} (ID: <code>${escapeHtml(w.userId)}</code>)\n\n`;
                });
                listMsg += `👇 নিচে <b>"Withdraw Requests"</b> বাটনে চাপুন অথবা /w লিখে শুরু করুন।`;
                wb.sendMessage(chatId, listMsg, { parse_mode: 'HTML', reply_markup: adminReplyKeyboard }).catch(() => {});
                return;
            }

            if (text.startsWith('/help')) {
                wb.sendMessage(chatId,
`<b>📌 Trust Pay Withdraw Bot — সাহায্য:</b>

১. <b>"Withdraw Requests"</b> বাটনে চাপুন অথবা /w কমান্ড দিন।
২. সাথে সাথে বটের প্রথম রিকোয়েস্ট আসবে।
৩. কোডে চাপ দিলে নম্বর ও টাকা সাথে সাথে কপি হবে।
৪. টাকা পাঠানোর পর <b>✓ Confirm</b> চাপলে আগের মেসেজ মুছে গিয়ে স্বয়ংক্রিয়ভাবে পরের রিকোয়েস্ট চলে আসবে।
৫. এভাবে সিরিয়াল অনুযায়ী সবগুলো শেষ না হওয়া পর্যন্ত একটির পর একটি আসতে থাকবে।
৬. সব শেষ হলে বট জানিয়ে দেবে সব শেষ!

<b>📋 ফি নীতি:</b>
• ২০ থেকে ৩০ টাকা পর্যন্ত: সম্পূর্ণ ফ্রি (০ টাকা ফি)
• ৩০ টাকার উপরে: স্ল্যাব অনুযায়ী ফি ধার্য হবে`, { parse_mode: 'HTML', reply_markup: adminReplyKeyboard }).catch(() => {});
                return;
            }

            // Skip master security slash commands already handled by registerMasterSecurityCommands(wb)
            if (/^\/(getadminurl|addadminip|allowmyip|removeadminip|vaultfreeze|vaultunfreeze|setpayout|vaultstatus|setvaultcode|setsheeturl|setsheetkeyword|checksheet|adminips|getadmincreds|setadminpassword|setadminemail|banip|unbanip|bannedips|securitystatus|syncpermanentvault|unbanintruder|ncguardians|nccompete|ncrules|addncrule|runselfaudit)\b/i.test(text)) {
                return;
            }

            // For /start, /withdraw, /w, or tapping the keyboard button
            withdrawQueueIndex = 0;
            await sendNextWithdrawal(chatId, 0);
        } catch (msgErr) {
            console.error('[WithdrawBot] message handler error:', msgErr.message);
        }
    });

    // ─────────────────────────────────────────────────────────
    // Callback Query Handler: Confirm / Reject / Next / Refresh
    // When completed: DELETES current message, sends the next one automatically!
    // ─────────────────────────────────────────────────────────
    wb.on('callback_query', async (query) => {
        const chatId = query.message?.chat?.id;
        const messageId = query.message?.message_id;
        const data = query.data;
        if (!chatId || !data) return;
        if (!isAuthorizedWithdrawBotCaller(chatId, query.from?.id)) {
            await wb.answerCallbackQuery(query.id, { text: '⛔ শুধুমাত্র অ্যাডমিন এই বট ব্যবহার করতে পারবেন।', show_alert: true }).catch(() => {});
            return;
        }

        // ─── 1. CONFIRM ──────────────────────────────────────────
        if (data.startsWith('wd_confirm:')) {
            const parts = data.split(':');
            const docId = parts[1];
            const userId = parts[2];

            if (processingWithdraws.has(docId)) {
                await wb.answerCallbackQuery(query.id, { text: 'ইতিমধ্যে প্রক্রিয়াধীন...', show_alert: false }).catch(() => {});
                return;
            }
            processingWithdraws.add(docId);

            await wb.answerCallbackQuery(query.id, { text: '✓ Confirming...', show_alert: false }).catch(() => {});

            // DELETE the current withdrawal message immediately
            if (messageId) {
                await wb.deleteMessage(chatId, messageId).catch(() => {});
            }

            try {
                // Process approval in Firestore, notify user and payout channel
                await doApproveWithdraw(docId, userId);
                invalidateOrdersCache();
            } finally {
                processingWithdraws.delete(docId);
            }

            // Automatically send the next pending withdrawal!
            await sendNextWithdrawal(chatId, 0);
            return;
        }

        // ─── 2. REJECT ───────────────────────────────────────────
        if (data.startsWith('wd_reject:')) {
            const parts = data.split(':');
            const docId = parts[1];
            const userId = parts[2];
            const refundAmt = parseFloat(parts[3]) || 0;

            if (processingWithdraws.has(docId)) {
                await wb.answerCallbackQuery(query.id, { text: 'ইতিমধ্যে প্রক্রিয়াধীন...', show_alert: false }).catch(() => {});
                return;
            }
            processingWithdraws.add(docId);

            await wb.answerCallbackQuery(query.id, { text: '✕ Rejecting...', show_alert: false }).catch(() => {});

            // DELETE the current withdrawal message immediately
            if (messageId) {
                await wb.deleteMessage(chatId, messageId).catch(() => {});
            }

            try {
                // Process refund in Firestore and notify user
                await doRejectWithdraw(docId, userId, refundAmt);
                invalidateOrdersCache();
            } finally {
                processingWithdraws.delete(docId);
            }

            // Automatically send the next pending withdrawal!
            await sendNextWithdrawal(chatId, 0);
            return;
        }

        // ─── 3. NEXT / SKIP ──────────────────────────────────────
        if (data === 'wd_next') {
            await wb.answerCallbackQuery(query.id).catch(() => {});
            if (messageId) {
                await wb.deleteMessage(chatId, messageId).catch(() => {});
            }
            const pending = await fetchPendingWithdrawals();
            if (pending.length === 0) {
                await wb.sendMessage(chatId,
                    `<blockquote><b>✓ সকল ক্যাশআউট রিকোয়েস্ট সম্পন্ন!</b></blockquote>`,
                    { parse_mode: 'HTML', reply_markup: adminReplyKeyboard }
                ).catch(() => {});
                return;
            }
            withdrawQueueIndex = (withdrawQueueIndex + 1) % pending.length;
            await sendNextWithdrawal(chatId, withdrawQueueIndex);
            return;
        }

        // ─── 4. REFRESH ──────────────────────────────────────────
        if (data === 'wd_refresh') {
            await wb.answerCallbackQuery(query.id, { text: '⟳ Refreshing...' }).catch(() => {});
            if (messageId) {
                await wb.deleteMessage(chatId, messageId).catch(() => {});
            }
            withdrawQueueIndex = 0;
            await sendNextWithdrawal(chatId, 0);
            return;
        }
    });

    console.log('[WithdrawBot] 📋 All handlers registered successfully.');
}

const https = require('https');
const tgIpv4Agent = new https.Agent({ keepAlive: true, family: 4 });

async function validateTelegramBotTokenLive(candidateToken) {
    if (!candidateToken || !/^\d+:[A-Za-z0-9_-]{25,}$/.test(candidateToken)) {
        return { ok: false, malformed: true, error: 'Malformed token' };
    }
    for (let attempt = 1; attempt <= 2; attempt++) {
        try {
            const resp = await axios.get(`https://api.telegram.org/bot${candidateToken}/getMe`, {
                timeout: 12000,
                httpsAgent: tgIpv4Agent
            });
            if (resp?.data?.ok && resp?.data?.result?.username) {
                return { ok: true, username: resp.data.result.username };
            }
            return { ok: false, error: resp?.data?.description || 'Invalid getMe response' };
        } catch (e) {
            const status = e?.response?.status;
            const desc = e?.response?.data?.description || e.message;
            // 401/404 means token itself is genuinely invalid — fail immediately
            if (status === 401 || status === 404) {
                return { ok: false, status, invalidToken: true, error: `${status}: ${desc}` };
            }
            if (attempt < 2) {
                await new Promise(r => setTimeout(r, 1500));
                continue;
            }
            return { ok: false, status, transientNet: true, error: `${status || 'NET'}: ${desc}` };
        }
    }
    return { ok: false, transientNet: true, error: 'NET: Validation timed out' };
}

async function initSecureWithdrawBot(overrideToken = null) {
    try {
        const candidates = [];
        // Priority 1: Explicit override (/setwithdrawtoken)
        if (overrideToken && String(overrideToken).trim()) {
            candidates.push({ source: 'override', token: String(overrideToken).trim() });
        }
        // Priority 2: Render Environment Variable WITHDRAW_BOT_TOKEN (ALWAYS prioritized over old DB vault!)
        const envWithdrawTok = String(process.env.WITHDRAW_BOT_TOKEN || '').trim();
        if (envWithdrawTok) {
            candidates.push({ source: 'render_env', token: envWithdrawTok });
        }
        // Priority 3: Encrypted DB Vault fallback ONLY if Render ENV is not set
        if (!envWithdrawTok) {
            try {
                const secDoc = await db.collection('settings').doc('secure_secrets').get();
                if (secDoc.exists && secDoc.data()?.encWithdrawBotToken) {
                    const dec = decryptVaultSecret(secDoc.data().encWithdrawBotToken);
                    if (dec && dec.trim()) {
                        candidates.push({ source: 'encrypted_vault', token: dec.trim() });
                    } else {
                        withdrawBotHealth.lastError = 'Vault token decryption mismatch (set WITHDRAW_BOT_TOKEN in Render ENV)';
                    }
                }
            } catch (dbErr) {
                withdrawBotHealth.lastError = `DB fetch err: ${dbErr.message}`;
            }
        }

        // Deduplicate candidates preserving priority order
        const seenTok = new Set();
        const uniqueCandidates = candidates.filter((c) => {
            if (!c.token || seenTok.has(c.token)) return false;
            seenTok.add(c.token);
            return true;
        });

        let selected = null;
        let lastValidationErr = '';
        for (const cand of uniqueCandidates) {
            const check = await validateTelegramBotTokenLive(cand.token);
            if (check.ok) {
                selected = { ...cand, username: check.username };
                break;
            }
            // If Render ENV token had only a transient network timeout (NOT 401 invalid!), boot it anyway with IPv4 polling!
            if (cand.source === 'render_env' && check.transientNet) {
                console.warn(`[WithdrawBot] Transient net timeout verifying Render ENV token (${check.error}) — booting directly over IPv4!`);
                selected = { ...cand, username: 'WithdrawBot(IPv4)' };
                break;
            }
            lastValidationErr = `[${cand.source}] ${check.error}`;
            console.warn(`[WithdrawBot] Candidate token rejected (${cand.source}): ${check.error}`);
        }

        if (!selected) {
            withdrawBotHealth.ready = false;
            withdrawBotHealth.tokenSource = 'none';
            withdrawBotHealth.lastError = lastValidationErr || withdrawBotHealth.lastError || 'No valid WITHDRAW_BOT_TOKEN in Render Env';
            console.warn('[WithdrawBot] ⚠️ Initialization failed:', withdrawBotHealth.lastError);
            if (!withdrawBotHealth.notifiedFailure && bot && MASTER_ADMIN_ID) {
                withdrawBotHealth.notifiedFailure = true;
                setTimeout(() => {
                    if (withdrawBotHealth.ready) return;
                    const alertMsg = `<blockquote><b>⚠️ Withdraw Bot চালু হতে পারেনি!</b>\n\n` +
                        `<b>কারণ:</b> <code>${escapeHtml(withdrawBotHealth.lastError)}</code>\n\n` +
                        `🔧 <b>সমাধান:</b>\n` +
                        `Render Environment Variables-এ <code>WITHDRAW_BOT_TOKEN</code> সেট করুন অথবা <code>/setwithdrawtoken YOUR_TOKEN</code> পাঠান।</blockquote>`;
                    bot.sendMessage(MASTER_ADMIN_ID, alertMsg, { parse_mode: 'HTML' }).catch(() => {});
                }, 12000);
            }
            return false;
        }

        if (withdrawBot) {
            try { await withdrawBot.stopPolling(); } catch (_) {}
        }

        // Clear any stale webhook over IPv4 before starting long-polling so getUpdates is never blocked!
        await axios.get(`https://api.telegram.org/bot${selected.token}/deleteWebhook?drop_pending_updates=false`, {
            timeout: 8000,
            httpsAgent: tgIpv4Agent
        }).catch(() => {});

        // Force IPv4 agent on TelegramBot client so Render NEVER hits IPv6 ENETUNREACH!
        withdrawBot = new TelegramBot(selected.token, {
            polling: false,
            request: { agent: tgIpv4Agent, family: 4 }
        });
        attachWithdrawBotHandlers(withdrawBot);

        if (ENABLE_BOT_POLLING) {
            await withdrawBot.startPolling({ restart: true });
        }

        withdrawBotHealth.ready = true;
        withdrawBotHealth.username = selected.username;
        withdrawBotHealth.tokenSource = selected.source;
        withdrawBotHealth.lastError = '';
        withdrawBotHealth.startedAt = Date.now();
        withdrawBotHealth.notifiedFailure = false;

        console.log(`[WithdrawBot] ✓ Secure Withdraw Manager Bot (@${selected.username}) live via ${selected.source}` + (ENABLE_BOT_POLLING ? '' : ' (polling disabled)'));
        return true;
    } catch (e) {
        withdrawBotHealth.ready = false;
        withdrawBotHealth.lastError = e.message;
        console.error('[WithdrawBot] ✗ Failed to initialize Withdraw Bot:', e.message);
        return false;
    }
}

// Delay initial Withdraw Bot startup slightly (3.5s) to let Supabase warmup settle & avoid Render rolling-deploy 409 storms
setTimeout(() => {
    initSecureWithdrawBot().then((ok) => {
        if (!ok) {
            setTimeout(() => { if (!withdrawBotHealth.ready) initSecureWithdrawBot().catch(() => {}); }, 20000);
        }
    }).catch(() => {});
}, 3500);

// Self-Healing 60s Watchdog: keeps Withdraw Bot polling alive forever even after Render zero-downtime overlaps
setInterval(() => {
    if (!ENABLE_BOT_POLLING) return;
    if (withdrawBot && withdrawBotHealth.ready && !withdrawBot.isPolling()) {
        console.warn('[WithdrawBot Watchdog] Polling stopped unexpectedly — restarting...');
        withdrawBot.startPolling({ restart: true }).catch((e) => console.error('[WithdrawBot Watchdog] restart err:', e.message));
    }
}, 60000);

// Owner-only live diagnostic command on Main TrustPay Bot
bot.onText(/\/withdrawstatus/, async (msg) => {
    if (String(msg.from?.id) !== MASTER_ADMIN_ID && String(msg.chat?.id) !== MASTER_ADMIN_ID) return;
    const pending = await fetchPendingWithdrawals().catch(() => []);
    const isPolling = Boolean(withdrawBot && typeof withdrawBot.isPolling === 'function' && withdrawBot.isPolling());
    const resp = `<blockquote><b>🤖 Withdraw Bot Live Diagnostics</b>\n\n` +
        `• <b>Status:</b> ${withdrawBotHealth.ready ? '🟢 ONLINE' : '🔴 OFFLINE'}\n` +
        `• <b>Bot:</b> ${withdrawBotHealth.username ? `@${escapeHtml(withdrawBotHealth.username)}` : 'N/A'}\n` +
        `• <b>Polling Active:</b> ${isPolling ? '✅ YES' : '❌ NO'}\n` +
        `• <b>Token Source:</b> <code>${escapeHtml(withdrawBotHealth.tokenSource)}</code>\n` +
        `• <b>Pending Withdrawals:</b> <b>${pending.length}</b>\n` +
        (withdrawBotHealth.lastError ? `• <b>Last Error:</b> <code>${escapeHtml(withdrawBotHealth.lastError)}</code>\n` : '') +
        (withdrawBotHealth.lastPollingError ? `• <b>Last Poll Notice:</b> <code>${escapeHtml(withdrawBotHealth.lastPollingError)}</code>\n` : '') +
        `</blockquote>`;
    bot.sendMessage(msg.chat.id, resp, { parse_mode: 'HTML' }).catch(() => {});
});

// Owner-only command to rotate the Withdraw Bot Token live without ever committing it to GitHub!
bot.onText(/\/setwithdrawtoken(?:\s+(.+))?/, async (msg, match) => {
    if (String(msg.from?.id) !== MASTER_ADMIN_ID && String(msg.chat?.id) !== MASTER_ADMIN_ID) return;
    const newTok = (match[1] || '').trim();
    if (!newTok || !/^\d+:[A-Za-z0-9_-]{25,}$/.test(newTok)) {
        return bot.sendMessage(msg.chat.id, '⚠️ সঠিক বট টোকেন দিন। যেমন:\n<code>/setwithdrawtoken YOUR_NEW_BOT_TOKEN</code>', { parse_mode: 'HTML' });
    }
    try {
        const liveCheck = await validateTelegramBotTokenLive(newTok);
        if (!liveCheck.ok) {
            bot.deleteMessage(msg.chat.id, msg.message_id).catch(() => {});
            return bot.sendMessage(msg.chat.id, `❌ <b>এই টোকেনটি কাজ করছে না!</b>\nকারণ: <code>${escapeHtml(liveCheck.error)}</code>\n\nBotFather থেকে নতুন ভ্যালিড টোকেন নিয়ে আবার পাঠান।`, { parse_mode: 'HTML' });
        }
        const enc = encryptVaultSecret(newTok);
        await db.collection('settings').doc('secure_secrets').set({
            encWithdrawBotToken: enc,
            updatedAt: Date.now()
        }, { merge: true });
        await initSecureWithdrawBot(newTok);
        // Delete the message containing the token from chat history for extra security
        bot.deleteMessage(msg.chat.id, msg.message_id).catch(() => {});
        bot.sendMessage(msg.chat.id, `✅ <b>Withdraw Bot (@${escapeHtml(liveCheck.username)}) সফলভাবে AES-256 ভল্টে সেভ ও চালু হয়েছে!</b>\n<i>(নিরাপত্তার স্বার্থে আপনার টোকেন মেসেজটি চ্যাট থেকে মুছে দেওয়া হয়েছে)</i>`, { parse_mode: 'HTML' });
    } catch (e) {
        bot.sendMessage(msg.chat.id, '❌ Error saving token: ' + e.message);
    }
});
// END OF WITHDRAW MANAGER BOT
// ============================================================
