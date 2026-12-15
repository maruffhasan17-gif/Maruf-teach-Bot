/**
 * TrustPay Zero-Trust Multi-Cheque / Gift & Giveaway Engine (xRocket-Grade)
 * -------------------------------------------------------------------------
 * Features:
 *  - Multi-user BDT Gift / Cheque creation (1..1000 users, exact per-user split)
 *  - Optional Password Protection (HMAC-SHA256 + per-gift random salt + timingSafeEqual + brute-force lockout)
 *  - Optional Channel/Group Join Tasks (Max 3 tasks, ৳1 fee per task, ৳200+ creator balance requirement)
 *  - Live Telegram Bot Admin Verification (bot MUST be admin in every task channel/group)
 *  - Strict Server-Side Membership Re-Verification on Claim (zero client bypass)
 *  - Atomic Serialized Transactions (impossible to double-claim or over-distribute under 1000+ concurrent taps)
 *  - Real-time Balance Credit + Instant Telegram Bot Notifications + Unclaimed Cancel/Refund
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const MIN_TOTAL_POOL_BDT = 1;
const MAX_TOTAL_POOL_BDT = 50000;
const MIN_USERS = 1;
const MAX_USERS = 1000;
const MIN_PER_USER_BDT = 0.01;
const MAX_TASKS = 3;
const TASK_FEE_BDT = 1; // ৳1 per task (max 3 tasks = ৳3)
const TASK_CREATOR_MIN_BALANCE_BDT = 200; // Must have ৳200+ balance to attach channel tasks

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

function getPasswordPepper() {
    return String(
        process.env.ADMIN_TOKEN_SECRET ||
        process.env.WEBHOOK_SECRET ||
        process.env.BOT_TOKEN ||
        'tp_gift_pepper_v1'
    );
}

let cachedGiftPwEncKey = null;
function getGiftPasswordEncKey() {
    if (cachedGiftPwEncKey) return cachedGiftPwEncKey;
    const seed = String(
        process.env.TP_API_MASTER_KEY ||
        process.env.BOT_EVM_PRIVATE_KEY ||
        process.env.ADMIN_TOKEN_SECRET ||
        process.env.BOT_TOKEN ||
        'tp_gift_enc_fallback_v1'
    ).trim();
    cachedGiftPwEncKey = crypto.hkdfSync(
        'sha256',
        Buffer.from(seed, 'utf8'),
        Buffer.from('trustpay-gift-creator-pw-salt-v1', 'utf8'),
        Buffer.from('gift-creator-pw-aes-256-gcm', 'utf8'),
        32
    );
    return cachedGiftPwEncKey;
}

function encryptGiftCreatorPassword(plainPassword, giftCode, creatorId) {
    if (!plainPassword) return '';
    try {
        const key = getGiftPasswordEncKey();
        const iv = crypto.randomBytes(12);
        const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
        cipher.setAAD(Buffer.from(`gift_pw:${giftCode}:${creatorId}`, 'utf8'));
        const ct = Buffer.concat([cipher.update(String(plainPassword), 'utf8'), cipher.final()]);
        const tag = cipher.getAuthTag();
        return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${ct.toString('hex')}`;
    } catch (_) {
        return '';
    }
}

function decryptGiftCreatorPassword(encPayload, giftCode, creatorId) {
    if (!encPayload || typeof encPayload !== 'string' || !encPayload.startsWith('v1:')) return null;
    try {
        const parts = encPayload.split(':');
        if (parts.length !== 4) return null;
        const key = getGiftPasswordEncKey();
        const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(parts[1], 'hex'));
        decipher.setAAD(Buffer.from(`gift_pw:${giftCode}:${creatorId}`, 'utf8'));
        decipher.setAuthTag(Buffer.from(parts[2], 'hex'));
        const pt = Buffer.concat([decipher.update(Buffer.from(parts[3], 'hex')), decipher.final()]);
        return pt.toString('utf8');
    } catch (_) {
        return null;
    }
}

function hashGiftPassword(password, salt) {
    // Salted scrypt KDF (resistant to offline brute-force if DB is leaked)
    const derived = crypto.scryptSync(
        `${String(password || '')}:${getPasswordPepper()}`,
        String(salt || ''),
        32,
        { N: 16384, r: 8, p: 1 }
    );
    return `scrypt$${derived.toString('hex')}`;
}

function hashGiftPasswordLegacyHmac(password, salt) {
    return crypto
        .createHmac('sha256', `${salt}:${getPasswordPepper()}`)
        .update(String(password || ''))
        .digest('hex');
}

function verifyGiftPasswordSafe(inputPassword, salt, storedHash) {
    if (!salt || !storedHash) return false;
    try {
        const storedStr = String(storedHash);
        if (storedStr.startsWith('scrypt$')) {
            const expectedHex = storedStr.slice('scrypt$'.length);
            const computedHex = hashGiftPassword(inputPassword, salt).slice('scrypt$'.length);
            const a = Buffer.from(computedHex, 'hex');
            const b = Buffer.from(expectedHex, 'hex');
            if (a.length !== b.length || a.length === 0) return false;
            return crypto.timingSafeEqual(a, b);
        }
        // Backward-compatible verification for pre-upgrade active gifts
        const computed = hashGiftPasswordLegacyHmac(inputPassword, salt);
        const a = Buffer.from(computed, 'hex');
        const b = Buffer.from(storedStr, 'hex');
        if (a.length !== b.length || a.length === 0) return false;
        return crypto.timingSafeEqual(a, b);
    } catch (_) {
        return false;
    }
}

function generateGiftCode() {
    // 64-bit cryptographically random unguessable 19-char code prefixed with TPG
    const raw = crypto.randomBytes(8).toString('hex').toUpperCase();
    return `TPG${raw}`;
}

function extractGiftCodeFromInput(raw) {
    const str = String(raw || '').trim();
    if (!str) return '';
    // Support full links like https://t.me/TrustPay_app/app?startapp=gift_TPG... or ?start=gift_TPG...
    const matchLink = str.match(/(?:startapp|start|gift)=?(?:gift_)?([A-Z0-9]{6,24})/i);
    if (matchLink && matchLink[1]) {
        return matchLink[1].toUpperCase();
    }
    const stripped = str.replace(/^gift_/i, '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    if (/^[A-Z0-9]{6,24}$/.test(stripped)) return stripped;
    return '';
}

function getReqLang(req) {
    const raw = String(req?.headers?.['x-tp-lang'] || req?.body?.lang || req?.query?.lang || 'en').trim().toLowerCase();
    return raw === 'bn' ? 'bn' : 'en';
}

function tMsg(lang, en, bn) {
    return lang === 'bn' ? bn : en;
}

function normalizeChannelInput(raw, lang = 'en') {
    const s = String(raw || '').trim();
    if (!s) {
        return {
            ok: false,
            error: tMsg(lang, 'Please enter a channel/group @username or link.', 'চ্যানেল বা গ্রুপের @username অথবা লিংক দিন।')
        };
    }
    if (/t\.me\/(\+|joinchat\/)/i.test(s)) {
        return {
            ok: false,
            error: tMsg(
                lang,
                'Private invite links are not supported. Please enter a public @username (e.g. @MyChannel).',
                'প্রাইভেট ইনভাইট লিংক কাজ করবে না। পাবলিক চ্যানেল/গ্রুপের @username (যেমন: @MyChannel) দিন।'
            )
        };
    }
    if (/^-100\d{6,16}$/.test(s)) {
        return {
            ok: false,
            error: tMsg(
                lang,
                'Private channel IDs (-100...) are not accepted for security. Please enter a public @username.',
                'নিরাপত্তার স্বার্থে প্রাইভেট চ্যানেল ID (-100...) গ্রহণযোগ্য নয়। পাবলিক চ্যানেল/গ্রুপের @username দিন।'
            )
        };
    }
    // Extract username from https://t.me/username or @username or username
    const urlMatch = s.match(/(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([a-zA-Z0-9_]{4,35})(?:[/?#].*)?$/i);
    let uname = urlMatch ? urlMatch[1] : s.replace(/^@+/, '');
    if (!/^[a-zA-Z][a-zA-Z0-9_]{3,34}$/.test(uname)) {
        return {
            ok: false,
            error: tMsg(
                lang,
                'Please enter a valid Telegram channel/group @username (e.g. @TrustPay_official).',
                'সঠিক টেলিগ্রাম চ্যানেল বা গ্রুপের @username দিন (যেমন: @TrustPay_official)।'
            )
        };
    }
    return { ok: true, ref: `@${uname}`, username: uname, isNumericId: false };
}

function sanitizeText(str, maxLen = 100) {
    return String(str || '')
        .replace(/[<>&"'`]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, maxLen);
}

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function registerGiftEngine({
    app,
    db,
    bot,
    axios,
    botToken = '',
    PE = {},
    FieldValue,
    verifyRequestCallerIdentity,
    acquireUserFinancialLock,
    releaseUserFinancialLock,
    checkRateLimit,
    checkUserAccountActive,
    saveUserMasterData,
    getBotUsername,
    getWebAppUrl,
    getClientIp,
    getInternalGroupIds
}) {
    const E = {
        gift: PE.gift || '<tg-emoji emoji-id="5199749070830197566">🎁</tg-emoji>',
        party: PE.party || '<tg-emoji emoji-id="5436040291507247633">🎉</tg-emoji>',
        flyingCash: PE.flyingCash || '<tg-emoji emoji-id="5472030678633684592">💸</tg-emoji>',
        moneyBag: PE.moneyBag || '<tg-emoji emoji-id="5375296873982604963">💰</tg-emoji>',
        user: PE.user || '<tg-emoji emoji-id="5373012449597335010">👤</tg-emoji>',
        note: PE.note || '<tg-emoji emoji-id="5334882760735598374">📝</tg-emoji>',
        globe: PE.globe || '<tg-emoji emoji-id="5447410659077661506">🌐</tg-emoji>',
        sparkles: PE.sparkles || '<tg-emoji emoji-id="5472164874886846699">✨</tg-emoji>',
        check: PE.check || '<tg-emoji emoji-id="5427009714745517609">✅</tg-emoji>'
    };
    let cachedBotId = null;

    // Zero-Trust LRU store for custom user-uploaded Share Card banners (validated binary JPEG/PNG/WebP only, max 650KB, 6h TTL)
    const customShareBanners = new Map();
    const MAX_CUSTOM_BANNERS = 80;
    const CUSTOM_BANNER_TTL_MS = 6 * 60 * 60 * 1000;

    function pruneCustomShareBanners() {
        const now = Date.now();
        for (const [id, entry] of customShareBanners.entries()) {
            if (!entry || now - entry.ts > CUSTOM_BANNER_TTL_MS) {
                customShareBanners.delete(id);
            }
        }
        while (customShareBanners.size > MAX_CUSTOM_BANNERS) {
            const oldestKey = customShareBanners.keys().next().value;
            if (!oldestKey) break;
            customShareBanners.delete(oldestKey);
        }
    }

    function validateCustomBannerDataUrl(rawDataUrl) {
        const s = String(rawDataUrl || '').trim();
        const m = s.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\r\n]+)$/i);
        if (!m) return null;
        const buf = Buffer.from(m[2].replace(/\s+/g, ''), 'base64');
        if (buf.length < 256 || buf.length > 650 * 1024) return null;
        // Verify true binary magic bytes (blocks SVG / HTML / script polyglots 100%)
        let mime = null;
        if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
            mime = 'image/jpeg';
        } else if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
            mime = 'image/png';
        } else if (buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') {
            mime = 'image/webp';
        }
        if (!mime) return null;
        return { buf, mime };
    }

    // Serve validated custom Share Card JPEG/PNG/WebP banners (supports both /:bannerId.jpg and /:bannerId so Telegram Bot API accepts the photo URL!)
    app.get(['/api/miniapp/gifts/share-banner/:bannerId.jpg', '/api/miniapp/gifts/share-banner/:bannerId'], (req, res) => {
        const rawBid = String(req.params.bannerId || '').trim().replace(/\.(jpg|jpeg|png|webp)$/i, '');
        if (!/^gb_[a-f0-9]{24}$/.test(rawBid)) return res.status(400).end();
        const entry = customShareBanners.get(rawBid);
        if (!entry || (Date.now() - entry.ts > CUSTOM_BANNER_TTL_MS)) {
            customShareBanners.delete(rawBid);
            return res.status(404).end();
        }
        res.setHeader('Content-Type', entry.mime || 'image/jpeg');
        res.setHeader('Content-Length', String(entry.buf.length));
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Disposition', 'inline; filename="banner.jpg"');
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        res.setHeader('Cache-Control', 'public, max-age=21600');
        return res.send(entry.buf);
    });

    async function resolveBotId() {
        if (cachedBotId) return cachedBotId;
        if (bot && typeof bot.getMe === 'function') {
            const me = await bot.getMe();
            if (me && me.id) {
                cachedBotId = me.id;
                return cachedBotId;
            }
        }
        return null;
    }

    async function verifyBotIsChannelAdmin(rawChannel, requesterUid = '', lang = 'en') {
        const parsed = normalizeChannelInput(rawChannel, lang);
        if (!parsed.ok) return parsed;
        if (!bot || typeof bot.getChat !== 'function') {
            return { ok: false, error: tMsg(lang, 'Telegram bot service is temporarily unavailable.', 'টেলিগ্রাম বট সার্ভিস সাময়িকভাবে পাওয়া যাচ্ছে না।') };
        }
        try {
            const botId = await resolveBotId();
            const botUname = typeof getBotUsername === 'function' ? getBotUsername() : 'TrustPay_app';
            if (!botId) {
                return { ok: false, error: tMsg(lang, 'Could not verify bot ID. Please try again.', 'বট আইডি ভেরিফাই করা যায়নি, আবার চেষ্টা করুন।') };
            }
            const chat = await bot.getChat(parsed.ref);
            if (!chat || !chat.id) {
                return { ok: false, error: tMsg(lang, 'Channel or group not found.', 'চ্যানেল বা গ্রুপটি খুঁজে পাওয়া যায়নি।') };
            }
            // ZERO-TRUST: Never allow internal TrustPay admin/data/log groups to be probed or attached
            let internalIds = new Set();
            try {
                if (typeof getInternalGroupIds === 'function') {
                    internalIds = new Set((getInternalGroupIds() || []).map(String));
                }
            } catch (_) {}
            if (internalIds.has(String(chat.id))) {
                return { ok: false, error: tMsg(lang, 'This channel/group cannot be attached as a task.', 'এই চ্যানেল/গ্রুপটি টাস্ক হিসেবে যুক্ত করা যাবে না।') };
            }
            const chatType = String(chat.type || '').toLowerCase();
            if (!['channel', 'supergroup', 'group'].includes(chatType)) {
                return { ok: false, error: tMsg(lang, 'Only Telegram channels or groups can be added.', 'শুধুমাত্র টেলিগ্রাম চ্যানেল বা গ্রুপ যুক্ত করা যাবে।') };
            }
            // ZERO-TRUST: Require public username — NEVER leak chat.invite_link of private chats!
            const uname = String(chat.username || '').trim();
            if (!uname) {
                return {
                    ok: false,
                    error: tMsg(
                        lang,
                        'This channel/group has no public @username. Please use a public channel/group.',
                        'এই চ্যানেল/গ্রুপটির কোনো পাবলিক @username নেই। নিরাপত্তার স্বার্থে শুধু পাবলিক চ্যানেল/গ্রুপ ব্যবহার করুন।'
                    )
                };
            }
            let memberInfo = null;
            try {
                memberInfo = await bot.getChatMember(chat.id, botId);
            } catch (_) {
                memberInfo = null;
            }
            const status = String(memberInfo?.status || '').toLowerCase();
            if (status !== 'administrator' && status !== 'creator') {
                return {
                    ok: false,
                    notAdmin: true,
                    error: tMsg(
                        lang,
                        `Make @${botUname} an Admin in "${chat.title || parsed.ref}" first, then verify again.`,
                        `আগে @${botUname} বটকে "${chat.title || parsed.ref}" চ্যানেল/গ্রুপের Admin বানান, তারপর আবার ভেরিফাই করুন।`
                    )
                };
            }
            // ZERO-TRUST: Verify requester is ALSO an admin/creator of the target channel (prevents hijacking other people's channels)
            if (requesterUid && /^\d+$/.test(String(requesterUid))) {
                let reqMember = null;
                try {
                    reqMember = await bot.getChatMember(chat.id, Number(requesterUid));
                } catch (_) {
                    reqMember = null;
                }
                const reqStatus = String(reqMember?.status || '').toLowerCase();
                if (reqStatus !== 'administrator' && reqStatus !== 'creator') {
                    return {
                        ok: false,
                        notAdmin: true,
                        error: tMsg(
                            lang,
                            `You are not an Admin of "@${uname}". You can only attach channels where you are an Admin.`,
                            `আপনি নিজেই "@${uname}" চ্যানেল/গ্রুপের Admin নন। শুধুমাত্র নিজের Admin থাকা চ্যানেল যুক্ত করতে পারবেন।`
                        )
                    };
                }
            }
            const inviteUrl = `https://t.me/${uname}`;
            return {
                ok: true,
                chatId: String(chat.id),
                title: sanitizeText(chat.title || `@${uname}`, 64),
                username: uname,
                url: inviteUrl,
                chatType
            };
        } catch (err) {
            const botUname = typeof getBotUsername === 'function' ? getBotUsername() : 'TrustPay_app';
            const msg = String(err?.message || err?.response?.body?.description || '').toLowerCase();
            console.warn('[GiftEngine] verifyBotIsChannelAdmin error:', err?.message || err);
            if (msg.includes('chat not found')) {
                return {
                    ok: false,
                    error: tMsg(
                        lang,
                        `Channel not found! Enter a valid @username and make @${botUname} an Admin first.`,
                        `চ্যানেলটি পাওয়া যায়নি! সঠিক @username দিন এবং আগে @${botUname} কে Admin বানান।`
                    )
                };
            }
            return {
                ok: false,
                notAdmin: true,
                error: tMsg(
                    lang,
                    `Could not verify channel. Make @${botUname} an Admin in the channel and try again.`,
                    `চ্যানেল ভেরিফাই করা যায়নি। আগে @${botUname} কে চ্যানেলের Admin বানিয়ে আবার চেষ্টা করুন।`
                )
            };
        }
    }

    async function verifyUserJoinedChatStrict(taskOrChatId, numericUid) {
        if (!bot || typeof bot.getChatMember !== 'function') {
            return { joined: false, reason: 'api_error', error: 'Bot unavailable' };
        }
        const rawChatId = typeof taskOrChatId === 'object' && taskOrChatId !== null
            ? String(taskOrChatId.chatId || '').trim()
            : String(taskOrChatId || '').trim();
        const rawUsername = typeof taskOrChatId === 'object' && taskOrChatId !== null
            ? String(taskOrChatId.username || '').replace(/^@/, '').trim()
            : '';
        const targets = [];
        if (rawChatId) targets.push(rawChatId);
        if (rawUsername) {
            const atRef = `@${rawUsername}`;
            if (!targets.includes(atRef)) targets.push(atRef);
        }
        if (targets.length === 0) {
            return { joined: false, reason: 'api_error', error: 'Missing channel reference' };
        }

        const isActive = (info) => {
            const st = String(info?.status || '').toLowerCase();
            return ['creator', 'administrator', 'member'].includes(st) || (st === 'restricted' && info?.is_member !== false);
        };

        const queryOne = async (chatRef) => {
            try {
                const info = await bot.getChatMember(chatRef, numericUid);
                return { ok: true, info };
            } catch (err1) {
                const desc1 = String(err1?.response?.body?.description || err1?.message || '');
                // Fallback to direct Telegram HTTPS API in case node-telegram-bot-api socket had a hiccup
                if (axios && botToken && !/member list is inaccessible|chat_admin_required|user_not_participant|bot was kicked/i.test(desc1)) {
                    try {
                        const r = await axios.get(`https://api.telegram.org/bot${botToken}/getChatMember`, {
                            params: { chat_id: chatRef, user_id: numericUid },
                            timeout: 6000
                        });
                        if (r.data?.ok && r.data?.result) {
                            return { ok: true, info: r.data.result };
                        }
                    } catch (err2) {
                        const desc2 = String(err2?.response?.data?.description || err2?.message || desc1);
                        return { ok: false, error: desc2 };
                    }
                }
                return { ok: false, error: desc1 };
            }
        };

        // Up to 3 progressive attempts (0ms, +900ms, +1500ms) alternating chatId & @username to defeat Telegram DC sync lag!
        const retryDelays = [0, 900, 1500];
        let lastError = '';
        let lastStatus = '';

        for (let attempt = 0; attempt < retryDelays.length; attempt++) {
            if (retryDelays[attempt] > 0) {
                await new Promise((r) => setTimeout(r, retryDelays[attempt]));
            }
            const ref = targets[attempt % targets.length];
            const res = await queryOne(ref);
            if (res.ok && res.info) {
                lastStatus = String(res.info.status || '').toLowerCase();
                if (isActive(res.info)) {
                    return { joined: true, status: lastStatus };
                }
                // If user is explicitly kicked/banned, no need to keep retrying
                if (lastStatus === 'kicked') {
                    return { joined: false, reason: 'not_joined', status: lastStatus };
                }
            } else if (res.error) {
                lastError = res.error;
                const low = lastError.toLowerCase();
                if (low.includes('user_not_participant') || low.includes('user not found')) {
                    lastStatus = 'left';
                    continue;
                }
                // Try alternate target immediately if first target failed with chat/admin error
                if (targets.length > 1 && attempt === 0) {
                    const altRes = await queryOne(targets[1]);
                    if (altRes.ok && altRes.info && isActive(altRes.info)) {
                        return { joined: true, status: String(altRes.info.status || '').toLowerCase() };
                    }
                }
                if (low.includes('member list is inaccessible') || low.includes('chat_admin_required') || low.includes('bot was kicked') || low.includes('not enough rights')) {
                    console.warn(`[GiftEngine] Bot lacks admin rights in ${ref} (uid=${numericUid}): ${lastError}`);
                    return { joined: false, reason: 'bot_not_admin', error: lastError };
                }
            }
        }

        console.warn(`[GiftEngine] Strict join check returned not joined (chat=${targets[0]}, uid=${numericUid}, status=${lastStatus || 'none'}, err=${lastError || 'none'})`);
        if (lastError && !lastStatus) {
            return { joined: false, reason: 'api_error', error: lastError };
        }
        return { joined: false, reason: 'not_joined', status: lastStatus };
    }

    function buildGiftLinks(code) {
        const botUname = typeof getBotUsername === 'function' ? getBotUsername() : 'TrustPay_app';
        return {
            miniAppLink: `https://t.me/${botUname}/app?startapp=gift_${code}`,
            botLink: `https://t.me/${botUname}?start=gift_${code}`
        };
    }

    function sanitizeGiftForClient(giftDoc, viewerUid = '') {
        const g = giftDoc || {};
        const uid = String(viewerUid || '');
        const claimedMap = (g.claimedUsers && typeof g.claimedUsers === 'object') ? g.claimedUsers : {};
        const myClaim = uid ? claimedMap[uid] : null;
        const maxUsers = Number(g.maxUsers || 1);
        const claimedCount = Number(g.claimedCount || 0);
        const links = buildGiftLinks(g.code || g.id);
        const isCreator = Boolean(uid && String(g.creatorId) === uid);
        const alreadyClaimedByMe = Boolean(myClaim);
        const revealAmounts = isCreator || alreadyClaimedByMe;
        const creatorPassword = (isCreator && g.hasPassword && g.passwordEnc)
            ? decryptGiftCreatorPassword(g.passwordEnc, g.code || g.id, String(g.creatorId || ''))
            : null;
        return {
            code: g.code || g.id,
            creatorId: isCreator ? String(g.creatorId || '') : '',
            creatorName: g.creatorName || 'TrustPay User',
            note: g.note || '',
            status: g.status || 'active',
            mysteryAmount: !revealAmounts,
            totalPoolBdt: revealAmounts ? round2(g.totalPoolBdt || 0) : null,
            perUserBdt: revealAmounts ? round2(g.perUserBdt || 0) : null,
            remainingPoolBdt: revealAmounts ? round2(g.remainingPoolBdt || 0) : null,
            taskFeeBdt: isCreator ? round2(g.taskFeeBdt || 0) : 0,
            maxUsers,
            claimedCount,
            remainingClaims: Math.max(0, maxUsers - claimedCount),
            hasPassword: Boolean(g.hasPassword),
            creatorPassword,
            tasks: Array.isArray(g.tasks)
                ? g.tasks.map((t, idx) => ({
                    index: idx,
                    chatId: String(t.chatId || ''),
                    title: t.title || t.username || `Channel ${idx + 1}`,
                    username: t.username || '',
                    url: t.url || (t.username ? `https://t.me/${t.username}` : ''),
                    chatType: t.chatType || 'channel'
                }))
                : [],
            isCreator,
            alreadyClaimedByMe,
            myClaimedAmount: myClaim ? round2(myClaim.amount || g.perUserBdt || 0) : 0,
            createdAt: g.createdAt || 0,
            miniAppLink: links.miniAppLink,
            botLink: links.botLink
        };
    }

    // 1. LIVE CHANNEL BOT-ADMIN VERIFICATION (Before Gift Creation)
    app.post('/api/miniapp/gifts/verify-channel', async (req, res) => {
        const lang = getReqLang(req);
        const { userId, channel } = req.body || {};
        const strUid = String(userId || '').trim();
        if (!strUid || !/^\d+$/.test(strUid)) {
            return res.status(400).json({ success: false, error: tMsg(lang, 'Invalid user ID.', 'অবৈধ ইউজার আইডি।') });
        }
        if (!checkRateLimit(`gift_vchan_${strUid}`, 20, 60000)) {
            return res.status(429).json({ success: false, error: tMsg(lang, 'Too many attempts. Please wait a moment.', 'অনেকবার চেষ্টা করা হয়েছে। একটু অপেক্ষা করুন।') });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: tMsg(lang, 'Unauthorized request.', 'অননুমোদিত রিকোয়েস্ট।') });
        }
        const result = await verifyBotIsChannelAdmin(channel, strUid, lang);
        if (!result.ok) {
            return res.status(400).json({ success: false, notAdmin: Boolean(result.notAdmin), error: result.error });
        }
        return res.json({
            success: true,
            channel: {
                chatId: result.chatId,
                title: result.title,
                username: result.username,
                url: result.url,
                chatType: result.chatType
            }
        });
    });

    // 2. CREATE MULTI-USER GIFT / CHEQUE (Atomic Deduction + Zero-Trust Admin Verification)
    app.post('/api/miniapp/gifts/create', async (req, res) => {
        const lang = getReqLang(req);
        const { userId, totalAmount, maxUsers, password, note, tasks } = req.body || {};
        const strUid = String(userId || '').trim();
        if (!strUid || !/^\d+$/.test(strUid)) {
            return res.status(400).json({ success: false, error: tMsg(lang, 'Invalid user ID.', 'অবৈধ ইউজার আইডি।') });
        }
        if (!checkRateLimit(`gift_create_${strUid}`, 8, 60000)) {
            return res.status(429).json({ success: false, error: tMsg(lang, 'Too many gifts created. Please try again in 1 minute.', 'অল্প সময়ে অনেক গিফট তৈরি করেছেন। ১ মিনিট পর চেষ্টা করুন।') });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: tMsg(lang, 'Unauthorized request (Identity verification failed).', 'অননুমোদিত রিকোয়েস্ট (Identity verification failed)।') });
        }

        const activeCheck = await checkUserAccountActive(strUid);
        if (!activeCheck.ok) {
            return res.status(403).json({ success: false, error: activeCheck.error });
        }

        const parsedTotal = round2(parseFloat(totalAmount));
        const parsedUsers = Math.floor(Number(maxUsers));
        if (!Number.isFinite(parsedTotal) || parsedTotal < MIN_TOTAL_POOL_BDT || parsedTotal > MAX_TOTAL_POOL_BDT) {
            return res.status(400).json({
                success: false,
                error: tMsg(
                    lang,
                    `Total gift amount must be between ৳${MIN_TOTAL_POOL_BDT} and ৳${MAX_TOTAL_POOL_BDT.toLocaleString()}.`,
                    `মোট গিফট অ্যামাউন্ট ৳${MIN_TOTAL_POOL_BDT} থেকে ৳${MAX_TOTAL_POOL_BDT.toLocaleString()} এর মধ্যে হতে হবে।`
                )
            });
        }
        if (!Number.isInteger(parsedUsers) || parsedUsers < MIN_USERS || parsedUsers > MAX_USERS) {
            return res.status(400).json({
                success: false,
                error: tMsg(
                    lang,
                    `Number of users must be between ${MIN_USERS} and ${MAX_USERS}.`,
                    `ইউজার সংখ্যা ${MIN_USERS} থেকে ${MAX_USERS} এর মধ্যে হতে হবে।`
                )
            });
        }

        const perUserBdt = Math.floor((parsedTotal * 100) / parsedUsers) / 100;
        if (perUserBdt < MIN_PER_USER_BDT) {
            return res.status(400).json({
                success: false,
                error: tMsg(
                    lang,
                    `Each user must receive at least ৳${MIN_PER_USER_BDT.toFixed(2)}. Increase amount or reduce users.`,
                    `প্রত্যেক ইউজারের ভাগে কমপক্ষে ৳${MIN_PER_USER_BDT.toFixed(2)} পড়তে হবে। অ্যামাউন্ট বাড়ান বা ইউজার সংখ্যা কমান।`
                )
            });
        }
        const effectivePoolBdt = round2(perUserBdt * parsedUsers);

        const cleanPassword = String(password || '').trim();
        if (cleanPassword && (cleanPassword.length < 2 || cleanPassword.length > 32)) {
            return res.status(400).json({
                success: false,
                error: tMsg(lang, 'Password must be between 2 and 32 characters.', 'পাসওয়ার্ড ২ থেকে ৩২ অক্ষরের মধ্যে হতে হবে।')
            });
        }
        const cleanNote = sanitizeText(note, 90);

        const rawTasks = Array.isArray(tasks) ? tasks.filter((t) => String(t?.channel || t?.username || t?.url || t || '').trim()) : [];
        if (rawTasks.length > MAX_TASKS) {
            return res.status(400).json({
                success: false,
                error: tMsg(lang, `You can add up to ${MAX_TASKS} channel/group tasks.`, `সর্বোচ্চ ${MAX_TASKS}টি চ্যানেল/গ্রুপ টাস্ক যুক্ত করা যাবে।`)
            });
        }

        // Pre-verify creator balance and Telegram channel admin status BEFORE holding the financial mutex
        const taskFeeBdt = round2(rawTasks.length * TASK_FEE_BDT);
        const totalCostBdt = round2(effectivePoolBdt + taskFeeBdt);

        let preUser = {};
        try {
            const preUserSnap = await db.collection('users').doc(strUid).get();
            preUser = preUserSnap.exists ? (preUserSnap.data() || {}) : {};
            const preBal = round2(preUser.balance || 0);
            if (rawTasks.length > 0 && preBal < TASK_CREATOR_MIN_BALANCE_BDT) {
                return res.status(400).json({
                    success: false,
                    error: tMsg(
                        lang,
                        `You need at least ৳${TASK_CREATOR_MIN_BALANCE_BDT} balance to create a gift with channel tasks.`,
                        `টাস্কসহ গিফট বানাতে আপনার একাউন্টে কমপক্ষে ৳${TASK_CREATOR_MIN_BALANCE_BDT} ব্যালেন্স থাকতে হবে।`
                    )
                });
            }
            if (preBal < totalCostBdt) {
                return res.status(400).json({
                    success: false,
                    error: tMsg(
                        lang,
                        `Insufficient balance! Total needed: ৳${totalCostBdt.toFixed(2)} (Gift ৳${effectivePoolBdt.toFixed(2)}${taskFeeBdt > 0 ? ` + Task fee ৳${taskFeeBdt.toFixed(2)}` : ''}).`,
                        `অপর্যাপ্ত ব্যালেন্স! মোট প্রয়োজন ৳${totalCostBdt.toFixed(2)} (গিফট ৳${effectivePoolBdt.toFixed(2)}${taskFeeBdt > 0 ? ` + টাস্ক ফি ৳${taskFeeBdt.toFixed(2)}` : ''})।`
                    )
                });
            }
        } catch (_) {
            return res.status(500).json({ success: false, error: tMsg(lang, 'Could not verify user balance.', 'ইউজার ডাটা যাচাই করা যায়নি।') });
        }

        // Strictly verify every task channel/group on Telegram (Bot AND Creator MUST be Admin!) outside the financial lock
        const verifiedTasks = [];
        const seenChatIds = new Set();
        for (let i = 0; i < rawTasks.length; i++) {
            const rawRef = typeof rawTasks[i] === 'string'
                ? rawTasks[i]
                : (rawTasks[i].channel || rawTasks[i].username || rawTasks[i].url || rawTasks[i].chatId || '');
            const check = await verifyBotIsChannelAdmin(rawRef, strUid, lang);
            if (!check.ok) {
                return res.status(400).json({
                    success: false,
                    failedTaskIndex: i,
                    notAdmin: Boolean(check.notAdmin),
                    error: tMsg(lang, `Task #${i + 1}: ${check.error}`, `টাস্ক #${i + 1}: ${check.error}`)
                });
            }
            if (seenChatIds.has(check.chatId)) {
                return res.status(400).json({
                    success: false,
                    error: tMsg(lang, 'The same channel/group cannot be added twice.', 'একই চ্যানেল/গ্রুপ দুইবার যুক্ত করা যাবে না।')
                });
            }
            seenChatIds.add(check.chatId);
            verifiedTasks.push({
                chatId: check.chatId,
                title: check.title,
                username: check.username,
                url: check.url,
                chatType: check.chatType
            });
        }

        if (!acquireUserFinancialLock(strUid, 15000)) {
            return res.status(429).json({ success: false, error: 'আপনার আগের লেনদেন প্রক্রিয়াধীন আছে। ২ সেকেন্ড পর চেষ্টা করুন।' });
        }

        try {
            const giftCode = generateGiftCode();
            const passwordSalt = cleanPassword ? crypto.randomBytes(16).toString('hex') : '';
            const passwordHash = cleanPassword ? hashGiftPassword(cleanPassword, passwordSalt) : '';
            const passwordEnc = cleanPassword ? encryptGiftCreatorPassword(cleanPassword, giftCode, strUid) : '';
            const creatorName = sanitizeText(
                preUser.firstName || preUser.name || preUser.username || `User ${strUid.slice(-4)}`,
                40
            );
            const nowMs = Date.now();

            const giftDocData = {
                code: giftCode,
                creatorId: strUid,
                creatorName,
                note: cleanNote,
                status: 'active',
                totalPoolBdt: effectivePoolBdt,
                remainingPoolBdt: effectivePoolBdt,
                perUserBdt,
                taskFeeBdt,
                totalCostBdt,
                maxUsers: parsedUsers,
                claimedCount: 0,
                claimedUsers: {},
                hasPassword: Boolean(cleanPassword),
                passwordSalt,
                passwordHash,
                passwordEnc,
                tasks: verifiedTasks,
                createdAt: nowMs,
                updatedAt: nowMs
            };

            let newBalance = 0;
            await db.runTransaction(async (tx) => {
                const userRef = db.collection('users').doc(strUid);
                const giftRef = db.collection('tp_gifts').doc(giftCode);
                const [uSnap, existingGiftSnap] = await Promise.all([tx.get(userRef), tx.get(giftRef)]);
                if (existingGiftSnap.exists) {
                    throw new Error('কোড কনফ্লিক্ট হয়েছে, অনুগ্রহ করে আবার চেষ্টা করুন।');
                }
                const uData = uSnap.exists ? (uSnap.data() || {}) : {};
                const curBal = round2(uData.balance || 0);

                if (verifiedTasks.length > 0 && curBal < TASK_CREATOR_MIN_BALANCE_BDT) {
                    throw new Error(`টাস্কসহ গিফট বানাতে একাউন্টে কমপক্ষে ৳${TASK_CREATOR_MIN_BALANCE_BDT} ব্যালেন্স থাকতে হবে।`);
                }
                if (curBal < totalCostBdt) {
                    throw new Error(`অপর্যাপ্ত ব্যালেন্স! মোট প্রয়োজন ৳${totalCostBdt.toFixed(2)}।`);
                }

                newBalance = round2(curBal - totalCostBdt);
                const nextGiftCreated = round2(Number(uData.totalGiftCreatedBdt || 0) + totalCostBdt);
                tx.set(userRef, {
                    balance: newBalance,
                    totalGiftCreatedBdt: nextGiftCreated,
                    updatedAt: nowMs
                }, { merge: true });

                tx.set(giftRef, giftDocData);

                const txRef = db.collection('transactions').doc(`gift_create_${giftCode}`);
                tx.set(txRef, {
                    userId: strUid,
                    type: 'gift_create',
                    title: `Gift Created (${parsedUsers} users)`,
                    amount: totalCostBdt,
                    poolAmount: effectivePoolBdt,
                    taskFee: taskFeeBdt,
                    giftCode,
                    asset: 'BDT',
                    status: 'completed',
                    timestamp: nowMs,
                    createdAt: FieldValue.serverTimestamp()
                });
            }, `user_${strUid}`);

            saveUserMasterData(strUid, {
                balance: newBalance,
                totalGiftCreatedBdt: round2(Number(preUser.totalGiftCreatedBdt || 0) + totalCostBdt)
            });

            const clientGift = sanitizeGiftForClient(giftDocData, strUid);

            return res.json({
                success: true,
                gift: clientGift,
                newBalance
            });
        } catch (err) {
            return res.status(400).json({
                success: false,
                error: err?.message || 'গিফট তৈরি করা সম্ভব হয়নি। আবার চেষ্টা করুন।'
            });
        } finally {
            releaseUserFinancialLock(strUid);
        }
    });

    // 3. INSPECT GIFT DETAILS BY CODE OR LINK (Zero-Trust Identity-Verified Inspection)
    app.post('/api/miniapp/gifts/inspect', async (req, res) => {
        const lang = getReqLang(req);
        const { userId, code } = req.body || {};
        const strUid = String(userId || '').trim();
        const giftCode = extractGiftCodeFromInput(code);
        if (!giftCode) {
            return res.status(400).json({ success: false, error: tMsg(lang, 'Please enter a valid gift code or link.', 'সঠিক গিফট কোড বা লিংক দিন।') });
        }
        const clientIp = typeof getClientIp === 'function' ? getClientIp(req) : (req.ip || 'unknown');
        if (!checkRateLimit(`gift_inspect_${clientIp}`, 30, 60000)) {
            return res.status(429).json({ success: false, error: tMsg(lang, 'Too many attempts. Please wait a moment.', 'অনেকবার চেষ্টা করা হয়েছে। একটু অপেক্ষা করুন।') });
        }
        // ZERO-TRUST: Never trust body.userId for creator/claimer amount reveal without cryptographic Telegram initData proof!
        let effectiveUid = '';
        if (strUid && /^\d+$/.test(strUid)) {
            if (!verifyRequestCallerIdentity(req, strUid)) {
                return res.status(403).json({ success: false, error: tMsg(lang, 'Unauthorized request (Identity verification failed).', 'অননুমোদিত রিকোয়েস্ট (Identity verification failed)।') });
            }
            effectiveUid = strUid;
        }
        try {
            const snap = await db.collection('tp_gifts').doc(giftCode).get();
            if (!snap.exists) {
                return res.status(404).json({ success: false, error: tMsg(lang, 'No gift found for this code or link!', 'এই কোড বা লিংকের কোনো গিফট পাওয়া যায়নি!') });
            }
            const gData = snap.data() || {};
            return res.json({
                success: true,
                gift: sanitizeGiftForClient({ ...gData, code: snap.id }, effectiveUid)
            });
        } catch (err) {
            return res.status(500).json({ success: false, error: tMsg(lang, 'Could not load gift details.', 'গিফট লোড করা যায়নি।') });
        }
    });

    // 4. VERIFY SINGLE GIFT TASK (Real-time Telegram Channel Membership Check)
    app.post('/api/miniapp/gifts/verify-task', async (req, res) => {
        const lang = getReqLang(req);
        const { userId, code, taskIndex } = req.body || {};
        const strUid = String(userId || '').trim();
        const giftCode = extractGiftCodeFromInput(code);
        const idx = Number(taskIndex);
        if (!strUid || !/^\d+$/.test(strUid) || !giftCode || !Number.isInteger(idx) || idx < 0) {
            return res.status(400).json({ success: false, error: tMsg(lang, 'Invalid request.', 'অবৈধ রিকোয়েস্ট।') });
        }
        if (!checkRateLimit(`gift_vtask_${strUid}`, 25, 60000)) {
            return res.status(429).json({ success: false, error: tMsg(lang, 'Please wait a moment and try again.', 'একটু অপেক্ষা করে আবার চেষ্টা করুন।') });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: tMsg(lang, 'Unauthorized request.', 'অননুমোদিত রিকোয়েস্ট।') });
        }
        try {
            const snap = await db.collection('tp_gifts').doc(giftCode).get();
            if (!snap.exists) {
                return res.status(404).json({ success: false, error: tMsg(lang, 'Gift not found.', 'গিফট পাওয়া যায়নি।') });
            }
            const gData = snap.data() || {};
            const tasks = Array.isArray(gData.tasks) ? gData.tasks : [];
            const task = tasks[idx];
            if (!task || !task.chatId) {
                return res.status(400).json({ success: false, error: tMsg(lang, 'Task not found.', 'টাস্কটি পাওয়া যায়নি।') });
            }
            const check = await verifyUserJoinedChatStrict(task, Number(strUid));
            if (!check.joined) {
                if (check.reason === 'bot_not_admin') {
                    const botUname = typeof getBotUsername === 'function' ? getBotUsername() : 'TrustPay_app';
                    return res.status(400).json({
                        success: false,
                        botNotAdmin: true,
                        taskIndex: idx,
                        error: tMsg(
                            lang,
                            `@${botUname} is currently not an Admin in "${task.title || 'this channel'}". Ask the channel owner to re-add @${botUname} as Admin.`,
                            `"${task.title || 'এই চ্যানেলে'}" @${botUname} বটটি এখন Admin নেই। চ্যানেল অ্যাডমিনকে @${botUname} কে আবার Admin বানাতে বলুন।`
                        )
                    });
                }
                if (check.reason === 'api_error') {
                    return res.status(503).json({
                        success: false,
                        taskIndex: idx,
                        error: tMsg(
                            lang,
                            'Telegram verification timed out. Please tap Done again in 2 seconds.',
                            'টেলিগ্রাম ভেরিফিকেশনে সাময়িক সমস্যা হয়েছে। ২ সেকেন্ড পর আবার Done চাপুন।'
                        )
                    });
                }
                return res.status(400).json({
                    success: false,
                    notJoined: true,
                    taskIndex: idx,
                    error: tMsg(
                        lang,
                        `You haven't joined "${task.title || 'the channel'}" yet! Join first, then tap Done.`,
                        `আপনি এখনো "${task.title || 'চ্যানেলে'}" জয়েন করেননি! আগে জয়েন করে আবার Done চাপুন।`
                    )
                });
            }
            return res.json({ success: true, verified: true, taskIndex: idx });
        } catch (err) {
            return res.status(500).json({ success: false, error: tMsg(lang, 'Could not verify membership. Please try again.', 'ভেরিফাই করা যায়নি, আবার চেষ্টা করুন।') });
        }
    });

    // 5. CLAIM GIFT (Zero-Trust Full Task Re-Verification + Password Check + Optional verifyOnly Pre-Unlock + Atomic Split Credit + Bot Notify)
    app.post('/api/miniapp/gifts/claim', async (req, res) => {
        const lang = getReqLang(req);
        const { userId, code, password, verifyOnly } = req.body || {};
        const isVerifyOnly = Boolean(verifyOnly);
        const strUid = String(userId || '').trim();
        const giftCode = extractGiftCodeFromInput(code);
        if (!strUid || !/^\d+$/.test(strUid) || !giftCode) {
            return res.status(400).json({ success: false, error: tMsg(lang, 'Invalid gift code or user.', 'অবৈধ গিফট কোড বা ইউজার।') });
        }
        if (!checkRateLimit(`gift_claim_${strUid}`, 15, 60000)) {
            return res.status(429).json({ success: false, error: tMsg(lang, 'Too many attempts. Please try again shortly.', 'অনেকবার চেষ্টা করা হয়েছে। একটু পর আবার চেষ্টা করুন।') });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: tMsg(lang, 'Unauthorized request (Identity verification failed).', 'অননুমোদিত রিকোয়েস্ট (Identity verification failed)।') });
        }

        const activeCheck = await checkUserAccountActive(strUid);
        if (!activeCheck.ok) {
            return res.status(403).json({ success: false, error: activeCheck.error });
        }

        if (!acquireUserFinancialLock(strUid, 15000)) {
            return res.status(429).json({ success: false, error: tMsg(lang, 'Your previous claim is still processing. Retry in 2 seconds.', 'আপনার আগের ক্লেইম প্রক্রিয়াধীন আছে। ২ সেকেন্ড পর চেষ্টা করুন।') });
        }

        try {
            const preSnap = await db.collection('tp_gifts').doc(giftCode).get();
            if (!preSnap.exists) {
                return res.status(404).json({ success: false, error: tMsg(lang, 'This gift could not be found!', 'এই গিফটটি খুঁজে পাওয়া যায়নি!') });
            }
            const preGift = preSnap.data() || {};

            if (preGift.status === 'cancelled') {
                return res.status(400).json({ success: false, error: tMsg(lang, 'This gift was cancelled by its creator.', 'এই গিফটটি ক্রিয়েটর বাতিল করেছেন।') });
            }
            if (preGift.status === 'completed' || Number(preGift.claimedCount || 0) >= Number(preGift.maxUsers || 1)) {
                return res.status(400).json({ success: false, fullyClaimed: true, error: tMsg(lang, 'Sorry! All spots for this gift have been claimed.', 'দুঃখিত! এই গিফটের সব ক্লেইম শেষ হয়ে গেছে।') });
            }
            if (String(preGift.creatorId) === strUid) {
                return res.status(400).json({
                    success: false,
                    error: tMsg(
                        lang,
                        'You cannot claim your own gift. Cancel it from My Gifts to refund remaining funds.',
                        'নিজের তৈরি গিফট নিজে ক্লেইম করা যাবে না। অবশিষ্ট টাকা ফেরত নিতে My Gifts থেকে Cancel করুন।'
                    )
                });
            }
            if (preGift.claimedUsers && preGift.claimedUsers[strUid]) {
                return res.status(400).json({
                    success: false,
                    alreadyClaimed: true,
                    error: tMsg(lang, 'You have already claimed this gift!', 'আপনি ইতিমধ্যেই এই গিফটটি ক্লেইম করে ফেলেছেন!')
                });
            }

            // ZERO-TRUST: Re-verify ALL channel join tasks directly against Telegram API before payout
            const giftTasks = Array.isArray(preGift.tasks) ? preGift.tasks : [];
            if (giftTasks.length > 0) {
                const taskResults = await Promise.all(
                    giftTasks.map((t, idx) =>
                        verifyUserJoinedChatStrict(t, Number(strUid)).then((r) => ({ idx, task: t, joined: r.joined, reason: r.reason }))
                    )
                );
                const failedTask = taskResults.find((r) => !r.joined);
                if (failedTask) {
                    const botUname = typeof getBotUsername === 'function' ? getBotUsername() : 'TrustPay_app';
                    return res.status(400).json({
                        success: false,
                        incompleteTasks: true,
                        failedTaskIndex: failedTask.idx,
                        error: failedTask.reason === 'bot_not_admin'
                            ? tMsg(
                                lang,
                                `@${botUname} is not an Admin in "${failedTask.task.title || 'the channel'}" right now.`,
                                `"${failedTask.task.title || 'চ্যানেলে'}" @${botUname} বটটি এখন Admin নেই।`
                            )
                            : tMsg(
                                lang,
                                `Please join "${failedTask.task.title || 'the channel'}" first, then tap Activate.`,
                                `আগে "${failedTask.task.title || 'চ্যানেলে'}" জয়েন করুন, তারপর Activate চাপুন।`
                            )
                    });
                }
            }

            // ZERO-TRUST: Password verification with brute-force lockout & constant-time check
            if (preGift.hasPassword) {
                const suppliedPw = String(password || '').trim();
                if (!suppliedPw) {
                    return res.status(400).json({
                        success: false,
                        needsPassword: true,
                        error: tMsg(lang, 'Please enter the password to claim this gift.', 'এই গিফটটি ক্লেইম করতে পাসওয়ার্ড দিন।')
                    });
                }
                if (!checkRateLimit(`gift_pw_${giftCode}_${strUid}`, 5, 5 * 60000) ||
                    !checkRateLimit(`gift_pw_global_${giftCode}`, 20, 10 * 60000)) {
                    return res.status(429).json({
                        success: false,
                        wrongPassword: true,
                        error: tMsg(lang, 'Too many wrong password attempts! Please try again later.', 'অনেকবার ভুল পাসওয়ার্ড চেষ্টা করা হয়েছে! কিছুক্ষণ পর আবার চেষ্টা করুন।')
                    });
                }
                const pwOk = verifyGiftPasswordSafe(suppliedPw, preGift.passwordSalt, preGift.passwordHash);
                if (!pwOk) {
                    return res.status(400).json({
                        success: false,
                        wrongPassword: true,
                        error: tMsg(lang, 'Incorrect password! Please enter the right password.', 'পাসওয়ার্ড ভুল হয়েছে! সঠিক পাসওয়ার্ড দিন।')
                    });
                }
            }

            // PRE-UNLOCK MODE: All tasks & password verified! Let the user physically tap the 3D Gift Box
            // BEFORE crediting BDT or sending the Telegram Bot notification (zero spoiler!)
            if (isVerifyOnly) {
                return res.json({
                    success: true,
                    verifiedToOpen: true,
                    giftCode
                });
            }

            // Fetch claimer name for ledger
            const claimerSnap = await db.collection('users').doc(strUid).get();
            const claimerData = claimerSnap.exists ? (claimerSnap.data() || {}) : {};
            const claimerName = sanitizeText(
                claimerData.firstName || claimerData.name || claimerData.username || `User ${strUid.slice(-4)}`,
                40
            );
            const nowMs = Date.now();

            // STEP A: Atomic serialized claim reservation on tp_gifts/<code> (1000-concurrency safe!)
            let claimedAmount = 0;
            let nextClaimedCount = 0;
            let maxUsers = 1;
            let justCompleted = false;
            let creatorId = '';
            let creatorName = '';
            let giftNote = '';

            await db.runTransaction(async (tx) => {
                const gRef = db.collection('tp_gifts').doc(giftCode);
                const gSnap = await tx.get(gRef);
                if (!gSnap.exists) throw new Error('গিফট পাওয়া যায়নি।');
                const g = gSnap.data() || {};

                if (g.status !== 'active') {
                    throw new Error(g.status === 'cancelled' ? 'গিফটটি বাতিল করা হয়েছে।' : 'এই গিফটের সব ক্লেইম শেষ হয়ে গেছে।');
                }
                maxUsers = Number(g.maxUsers || 1);
                const curClaimed = Number(g.claimedCount || 0);
                if (curClaimed >= maxUsers) {
                    throw new Error('দুঃখিত! এই গিফটের সব ক্লেইম শেষ হয়ে গেছে।');
                }
                const claimedMap = (g.claimedUsers && typeof g.claimedUsers === 'object') ? { ...g.claimedUsers } : {};
                if (claimedMap[strUid]) {
                    throw new Error('আপনি ইতিমধ্যেই এই গিফটটি ক্লেইম করে ফেলেছেন!');
                }

                claimedAmount = round2(g.perUserBdt || 0);
                const curRemaining = round2(g.remainingPoolBdt || 0);
                if (claimedAmount <= 0 || curRemaining + 0.001 < claimedAmount) {
                    throw new Error('এই গিফটের ফান্ড শেষ হয়ে গেছে।');
                }

                nextClaimedCount = curClaimed + 1;
                const nextRemaining = round2(Math.max(0, curRemaining - claimedAmount));
                justCompleted = nextClaimedCount >= maxUsers;
                creatorId = String(g.creatorId || '');
                creatorName = g.creatorName || 'TrustPay User';
                giftNote = g.note || '';

                claimedMap[strUid] = {
                    amount: claimedAmount,
                    name: claimerName,
                    at: nowMs
                };

                tx.set(gRef, {
                    claimedCount: nextClaimedCount,
                    remainingPoolBdt: nextRemaining,
                    claimedUsers: claimedMap,
                    status: justCompleted ? 'completed' : 'active',
                    updatedAt: nowMs
                }, { merge: true });
            }, `gift_${giftCode}`);

            // STEP B: Atomic balance credit to claimer's wallet (including ledger provenance counter)
            let newBalance = 0;
            let nextGiftClaimedTotal = 0;
            await db.runTransaction(async (tx) => {
                const uRef = db.collection('users').doc(strUid);
                const uSnap = await tx.get(uRef);
                const uData = uSnap.exists ? (uSnap.data() || {}) : {};
                newBalance = round2((Number(uData.balance) || 0) + claimedAmount);
                nextGiftClaimedTotal = round2((Number(uData.totalGiftClaimedBdt) || 0) + claimedAmount);
                tx.set(uRef, {
                    balance: newBalance,
                    totalGiftClaimedBdt: nextGiftClaimedTotal,
                    updatedAt: nowMs
                }, { merge: true });

                const txRef = db.collection('transactions').doc(`gift_claim_${giftCode}_${strUid}`);
                tx.set(txRef, {
                    userId: strUid,
                    type: 'gift_claim',
                    title: `Gift Claimed from ${creatorName}`,
                    amount: claimedAmount,
                    giftCode,
                    creatorId,
                    creatorName,
                    note: giftNote,
                    asset: 'BDT',
                    status: 'completed',
                    timestamp: nowMs,
                    createdAt: FieldValue.serverTimestamp()
                });
            }, `user_${strUid}`);

            saveUserMasterData(strUid, { balance: newBalance, totalGiftClaimedBdt: nextGiftClaimedTotal });

            // STEP C: Premium TrustPay Animated Telegram Bot Notifications (Claimer + Creator if 100% finished)
            if (bot && typeof bot.sendMessage === 'function') {
                const webAppUrl = typeof getWebAppUrl === 'function' ? getWebAppUrl() : 'https://trustpay-bot.com/app/';
                const appOpenOpts = {
                    parse_mode: 'HTML',
                    reply_markup: {
                        inline_keyboard: [[{ text: '🚀 ওপেন অ্যাপ (Trust Pay)', web_app: { url: webAppUrl } }]]
                    }
                };

                const claimerMsg =
                    `<b>${E.gift} গিফট ক্লেইম সফল! (Gift Claimed!)</b>\n\n` +
                    `<blockquote>${E.flyingCash} <b>প্রাপ্ত টাকা (Received):</b> <b>+৳${claimedAmount.toFixed(2)} BDT</b>\n` +
                    `${E.user} <b>প্রেরক (From):</b> <code>${escapeHtml(creatorName)}</code>\n` +
                    (giftNote ? `${E.note} <b>বার্তা (Note):</b> <i>${escapeHtml(giftNote)}</i>\n` : '') +
                    `${E.moneyBag} <b>নতুন ব্যালেন্স (New Balance):</b> <code>৳${newBalance.toFixed(2)} BDT</code>\n` +
                    `${E.globe} <b>Status:</b> <code>Completed Instantly</code></blockquote>\n\n` +
                    `${E.party} <i>অভিনন্দন! আপনার গিফট বক্সের টাকা সরাসরি Trust Pay ব্যালেন্সে যোগ হয়েছে।</i>`;
                bot.sendMessage(Number(strUid), claimerMsg, appOpenOpts).catch(() => {});

                if (justCompleted && creatorId && /^\d+$/.test(creatorId)) {
                    const creatorMsg =
                        `<b>${E.gift} আপনার গিফট ১০০% ক্লেইম সম্পন্ন!</b>\n\n` +
                        `<blockquote>${E.check} <b>Gift Code:</b> <code>${giftCode}</code>\n` +
                        `${E.user} <b>Total Claimed:</b> <code>${maxUsers} / ${maxUsers} Users</code>\n` +
                        `${E.globe} <b>Status:</b> <code>All Shares Claimed</code></blockquote>\n\n` +
                        `${E.sparkles} <i>TrustPay Gift ব্যবহার করার জন্য ধন্যবাদ!</i>`;
                    bot.sendMessage(Number(creatorId), creatorMsg, appOpenOpts).catch(() => {});
                }
            }

            return res.json({
                success: true,
                claimedAmount,
                newBalance,
                giftCode,
                claimedCount: nextClaimedCount,
                maxUsers
            });
        } catch (err) {
            return res.status(400).json({
                success: false,
                error: err?.message || 'গিফট ক্লেইম করা সম্ভব হয়নি।'
            });
        } finally {
            releaseUserFinancialLock(strUid);
        }
    });

    // 6. LIST MY CREATED GIFTS
    app.get('/api/miniapp/gifts/my/:userId', async (req, res) => {
        const strUid = String(req.params.userId || '').trim();
        if (!strUid || !/^\d+$/.test(strUid)) {
            return res.status(400).json({ success: false, error: 'অবৈধ ইউজার আইডি।' });
        }
        if (!checkRateLimit(`gift_my_${strUid}`, 15, 60000)) {
            return res.status(429).json({ success: false, error: 'অনেকবার রিকোয়েস্ট পাঠানো হয়েছে। একটু অপেক্ষা করুন।' });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: 'অননুমোদিত রিকোয়েস্ট।' });
        }
        try {
            const snap = await db.collection('tp_gifts').where('creatorId', '==', strUid).get();
            const items = [];
            snap.forEach((doc) => {
                items.push(sanitizeGiftForClient({ ...(doc.data() || {}), code: doc.id }, strUid));
            });
            items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
            return res.json({ success: true, gifts: items.slice(0, 50) });
        } catch (err) {
            return res.status(500).json({ success: false, gifts: [], error: 'গিফট তালিকা লোড করা যায়নি।' });
        }
    });

    // 7. CANCEL ACTIVE GIFT & ATOMICALLY REFUND UNCLAIMED POOL (Task fees are non-refundable)
    app.post('/api/miniapp/gifts/cancel', async (req, res) => {
        const { userId, code } = req.body || {};
        const strUid = String(userId || '').trim();
        const giftCode = extractGiftCodeFromInput(code);
        if (!strUid || !/^\d+$/.test(strUid) || !giftCode) {
            return res.status(400).json({ success: false, error: 'অবৈধ রিকোয়েস্ট।' });
        }
        if (!checkRateLimit(`gift_cancel_${strUid}`, 10, 60000)) {
            return res.status(429).json({ success: false, error: 'অনেকবার চেষ্টা করা হয়েছে। একটু অপেক্ষা করুন।' });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: 'অননুমোদিত রিকোয়েস্ট।' });
        }
        const activeCheck = await checkUserAccountActive(strUid);
        if (!activeCheck.ok) {
            return res.status(403).json({ success: false, error: activeCheck.error });
        }
        if (!acquireUserFinancialLock(strUid, 15000)) {
            return res.status(429).json({ success: false, error: 'আগের লেনদেন চলছে। একটু অপেক্ষা করুন।' });
        }
        try {
            let refundBdt = 0;
            const nowMs = Date.now();
            await db.runTransaction(async (tx) => {
                const gRef = db.collection('tp_gifts').doc(giftCode);
                const gSnap = await tx.get(gRef);
                if (!gSnap.exists) throw new Error('গিফট পাওয়া যায়নি।');
                const g = gSnap.data() || {};
                if (String(g.creatorId) !== strUid) throw new Error('শুধুমাত্র গিফট ক্রিয়েটর এটি বাতিল করতে পারবেন।');
                if (g.status !== 'active') throw new Error('এই গিফটটি ইতিমধ্যেই বন্ধ বা সম্পূর্ণ হয়ে গেছে।');

                refundBdt = round2(g.remainingPoolBdt || 0);
                tx.set(gRef, {
                    status: 'cancelled',
                    remainingPoolBdt: 0,
                    refundedBdt: refundBdt,
                    cancelledAt: nowMs,
                    updatedAt: nowMs
                }, { merge: true });
            }, `gift_${giftCode}`);

            let newBalance = 0;
            let nextGiftRefundedTotal = 0;
            await db.runTransaction(async (tx) => {
                const uRef = db.collection('users').doc(strUid);
                const uSnap = await tx.get(uRef);
                const uData = uSnap.exists ? (uSnap.data() || {}) : {};
                newBalance = round2((Number(uData.balance) || 0) + refundBdt);
                nextGiftRefundedTotal = round2((Number(uData.totalGiftRefundedBdt) || 0) + refundBdt);
                tx.set(uRef, {
                    balance: newBalance,
                    totalGiftRefundedBdt: nextGiftRefundedTotal,
                    updatedAt: nowMs
                }, { merge: true });

                if (refundBdt > 0) {
                    const txRef = db.collection('transactions').doc(`gift_refund_${giftCode}`);
                    tx.set(txRef, {
                        userId: strUid,
                        type: 'gift_refund',
                        title: `Gift Cancelled Refund (${giftCode})`,
                        amount: refundBdt,
                        giftCode,
                        asset: 'BDT',
                        status: 'completed',
                        timestamp: nowMs,
                        createdAt: FieldValue.serverTimestamp()
                    });
                }
            }, `user_${strUid}`);

            saveUserMasterData(strUid, { balance: newBalance, totalGiftRefundedBdt: nextGiftRefundedTotal });

            return res.json({
                success: true,
                refundedBdt: refundBdt,
                newBalance
            });
        } catch (err) {
            return res.status(400).json({ success: false, error: err?.message || 'গিফট বাতিল করা যায়নি।' });
        } finally {
            releaseUserFinancialLock(strUid);
        }
    });

    // 7B. PERMANENTLY DELETE COMPLETED OR CANCELLED GIFT HISTORY CARD (Creator-only, Irreversible!)
    app.post('/api/miniapp/gifts/delete', async (req, res) => {
        const lang = getReqLang(req);
        const { userId, code } = req.body || {};
        const strUid = String(userId || '').trim();
        const giftCode = extractGiftCodeFromInput(code);
        if (!strUid || !/^\d+$/.test(strUid) || !giftCode) {
            return res.status(400).json({ success: false, error: tMsg(lang, 'Invalid request.', 'অবৈধ রিকোয়েস্ট।') });
        }
        if (!checkRateLimit(`gift_del_${strUid}`, 20, 60000)) {
            return res.status(429).json({ success: false, error: tMsg(lang, 'Too many requests. Please wait a moment.', 'অনেকবার চেষ্টা করা হয়েছে। একটু অপেক্ষা করুন।') });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: tMsg(lang, 'Unauthorized request.', 'অননুমোদিত রিকোয়েস্ট।') });
        }
        if (!acquireUserFinancialLock(strUid, 10000)) {
            return res.status(429).json({ success: false, error: tMsg(lang, 'Another action is in progress. Please wait.', 'আগের কাজ প্রক্রিয়াধীন আছে। একটু অপেক্ষা করুন।') });
        }
        try {
            await db.runTransaction(async (tx) => {
                const gRef = db.collection('tp_gifts').doc(giftCode);
                const gSnap = await tx.get(gRef);
                if (!gSnap.exists) {
                    throw new Error(tMsg(lang, 'Gift record not found.', 'গিফটটি পাওয়া যায়নি।'));
                }
                const g = gSnap.data() || {};
                if (String(g.creatorId) !== strUid) {
                    throw new Error(tMsg(lang, 'Only the gift creator can permanently delete this record.', 'শুধুমাত্র গিফট ক্রিয়েটর এটি ডিলিট করতে পারবেন।'));
                }
                if (g.status === 'active') {
                    throw new Error(tMsg(lang, 'Active gifts cannot be deleted. Refund & cancel it first.', 'অ্যাক্টিভ গিফট ডিলিট করা যাবে না। আগে Refund করে বন্ধ করুন।'));
                }
                tx.delete(gRef);
            }, `gift_${giftCode}`);

            return res.json({ success: true, deletedCode: giftCode });
        } catch (err) {
            return res.status(400).json({
                success: false,
                error: err?.message || tMsg(lang, 'Could not delete gift history.', 'গিফট হিস্টোরি ডিলিট করা যায়নি।')
            });
        } finally {
            releaseUserFinancialLock(strUid);
        }
    });

    // 8. PREPARE TELEGRAM NATIVE PHOTO + CAPTION + BUTTON SHARE CARD (Default OR Custom Designer!)
    app.post('/api/miniapp/gifts/prepare-share', async (req, res) => {
        const lang = getReqLang(req);
        const { userId, code, custom } = req.body || {};
        const strUid = String(userId || '').trim();
        const numericUid = Number(strUid);
        const giftCode = extractGiftCodeFromInput(code);

        if (!strUid || !/^\d+$/.test(strUid) || !numericUid || strUid === '123456789') {
            return res.status(400).json({ success: false, error: tMsg(lang, 'Invalid user ID.', 'অবৈধ ইউজার আইডি।') });
        }
        if (!giftCode) {
            return res.status(400).json({ success: false, error: tMsg(lang, 'Invalid gift code.', 'সঠিক গিফট কোড দিন।') });
        }
        if (!checkRateLimit(`gift_prep_share_${strUid}`, 20, 60000)) {
            return res.status(429).json({ success: false, error: tMsg(lang, 'Too many requests. Please wait a moment.', 'একটু অপেক্ষা করে আবার চেষ্টা করুন।') });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: tMsg(lang, 'Unauthorized request.', 'অননুমোদিত রিকোয়েস্ট।') });
        }

        try {
            const snap = await db.collection('tp_gifts').doc(giftCode).get();
            if (!snap.exists) {
                return res.status(404).json({ success: false, error: tMsg(lang, 'Gift not found.', 'গিফট পাওয়া যায়নি।') });
            }
            const g = snap.data() || {};
            if (g.status !== 'active') {
                return res.status(400).json({ success: false, error: tMsg(lang, 'Only active gifts can be shared.', 'শুধুমাত্র অ্যাক্টিভ গিফট শেয়ার করা যাবে।') });
            }
            const links = buildGiftLinks(giftCode);
            // Use direct Render origin first for dynamic custom banners so Cloudflare Bot Fight Mode NEVER blocks Telegram's image fetcher!
            const directOrigin = String(
                process.env.RENDER_EXTERNAL_URL ||
                'https://maruf-teach-bot.onrender.com'
            ).replace(/\/+$/, '');
            const publicBase = String(process.env.PUBLIC_URL || 'https://trustpay-bot.com').replace(/\/+$/, '');
            const PRESET_BANNERS = {
                giveaway: `${publicBase}/app/trustpay-gift-giveaway-banner.jpg?v=1`,
                redeem: `${publicBase}/app/trustpay-redeem-drop-banner.jpg?v=1`
            };
            const DIRECT_PRESET_BANNERS = {
                giveaway: `${directOrigin}/app/trustpay-gift-giveaway-banner.jpg?v=1`,
                redeem: `${directOrigin}/app/trustpay-redeem-drop-banner.jpg?v=1`
            };

            const maxUsers = Number(g.maxUsers || 1);
            const cleanNote = g.note ? escapeHtml(String(g.note).trim()) : '';

            let bannerUrl = PRESET_BANNERS.giveaway;
            let fallbackBannerUrl = DIRECT_PRESET_BANNERS.giveaway;
            let buttonLabel = '🎁 Claim Bonus';
            let captionLines = '';
            let plainText = '';

            if (custom && typeof custom === 'object') {
                // Validate custom uploaded image or preset banner
                if (custom.customImageDataUrl) {
                    const validatedImg = validateCustomBannerDataUrl(custom.customImageDataUrl);
                    if (!validatedImg) {
                        return res.status(400).json({
                            success: false,
                            error: tMsg(lang, 'Invalid image format or size (use JPG/PNG/WebP under 650KB).', 'ছবির ফরম্যাট বা সাইজ সঠিক নয় (৬৫০ KB এর নিচে JPG/PNG/WebP দিন)।')
                        });
                    }
                    pruneCustomShareBanners();
                    const bid = `gb_${crypto.randomBytes(12).toString('hex')}`;
                    customShareBanners.set(bid, { buf: validatedImg.buf, mime: validatedImg.mime, ts: Date.now() });
                    bannerUrl = `${directOrigin}/api/miniapp/gifts/share-banner/${bid}.jpg`;
                    fallbackBannerUrl = `${publicBase}/api/miniapp/gifts/share-banner/${bid}.jpg`;
                } else if (custom.presetBanner && PRESET_BANNERS[custom.presetBanner]) {
                    bannerUrl = PRESET_BANNERS[custom.presetBanner];
                    fallbackBannerUrl = DIRECT_PRESET_BANNERS[custom.presetBanner];
                }

                const rawTitle = String(custom.title || '').replace(/\r/g, '').trim().slice(0, 90);
                const rawBody = String(custom.body || '').replace(/\r/g, '').trim().slice(0, 520);
                const rawBtn = String(custom.buttonText || '').replace(/[\r\n]/g, ' ').trim().slice(0, 36);
                const showSpots = custom.showSpots !== false;
                const showPwBadge = custom.showPasswordBadge !== false && Boolean(g.hasPassword);

                const safeTitle = escapeHtml(rawTitle || '🎁 Trust Pay — Mystery Giveaway!');
                const safeBody = rawBody ? escapeHtml(rawBody) : '';
                buttonLabel = rawBtn || '🎁 Claim Bonus';

                const parts = [
                    `<b>${safeTitle}</b>`,
                    safeBody ? `\n${safeBody}` : null,
                    (showSpots || showPwBadge) ? '' : null,
                    showSpots ? `👥 <b>Total Spots:</b> <code>${maxUsers} Users</code>` : null,
                    showPwBadge ? `🔐 <b>Password Protected</b>` : null
                ].filter((x) => x !== null);
                captionLines = parts.join('\n').slice(0, 1000);

                plainText = [
                    rawTitle || '🎁 Trust Pay — Mystery Giveaway!',
                    rawBody || '',
                    showSpots ? `👥 Total Spots: ${maxUsers} Users` : ''
                ].filter(Boolean).join('\n');
            } else {
                captionLines = [
                    `🎁 <b>Trust Pay — Mystery Giveaway!</b>`,
                    ``,
                    `✨ সবার জন্য স্পেশাল সারপ্রাইজ গিভঅ্যাওয়ে গিফট বক্স!`,
                    `👥 <b>Total Spots:</b> <code>${maxUsers} Users</code>`,
                    cleanNote ? `💬 <i>“${cleanNote}”</i>` : null,
                    g.hasPassword ? `🔐 <b>Password Protected</b>` : null,
                    ``,
                    `👇 <b>নিচের Claim Bonus বাটনে ক্লিক করে এখনই আপনার বোনাস ক্লেইম করুন!</b>`
                ].filter((x) => x !== null).join('\n');

                plainText =
                    `🎁 Trust Pay — Mystery Giveaway!\n` +
                    `✨ সবার জন্য সারপ্রাইজ গিভঅ্যাওয়ে (${maxUsers} spots)\n` +
                    (g.note ? `💬 "${g.note}"\n` : '') +
                    `👇 Claim Bonus করতে লিংকে ক্লিক করুন:`;
            }

            let preparedMessageId = null;
            if (axios && botToken) {
                const trySavePrepared = async (photoUrlCandidate) => {
                    const prepRes = await axios.post(
                        `https://api.telegram.org/bot${botToken}/savePreparedInlineMessage`,
                        {
                            user_id: numericUid,
                            result: {
                                type: 'photo',
                                id: `gift_${giftCode}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
                                photo_url: photoUrlCandidate,
                                thumbnail_url: photoUrlCandidate,
                                thumb_url: photoUrlCandidate,
                                photo_width: 1280,
                                photo_height: 720,
                                title: 'Trust Pay — Mystery Giveaway',
                                description: 'Tap to open your surprise BDT gift box!',
                                caption: captionLines,
                                parse_mode: 'HTML',
                                reply_markup: {
                                    inline_keyboard: [
                                        [{ text: buttonLabel, url: links.miniAppLink }]
                                    ]
                                }
                            },
                            allow_user_chats: true,
                            allow_bot_chats: false,
                            allow_group_chats: true,
                            allow_channel_chats: true
                        },
                        { timeout: 12000 }
                    );
                    return prepRes.data?.ok ? (prepRes.data.result?.id || null) : null;
                };

                const candidates = Array.from(new Set([bannerUrl, fallbackBannerUrl, PRESET_BANNERS.giveaway].filter(Boolean)));
                for (const urlCandidate of candidates) {
                    try {
                        const pid = await trySavePrepared(urlCandidate);
                        if (pid) {
                            preparedMessageId = pid;
                            bannerUrl = urlCandidate;
                            break;
                        }
                    } catch (prepErr) {
                        console.warn(`[GiftEngine] savePreparedInlineMessage retry (${urlCandidate}):`, prepErr?.response?.data?.description || prepErr?.message || prepErr);
                    }
                }
            }

            const telegramShareUrl = `https://t.me/share/url?url=${encodeURIComponent(links.miniAppLink)}&text=${encodeURIComponent(plainText)}`;

            return res.json({
                success: true,
                preparedMessageId,
                giftMiniAppLink: links.miniAppLink,
                telegramShareUrl,
                bannerUrl
            });
        } catch (err) {
            return res.status(500).json({ success: false, error: err?.message || tMsg(lang, 'Could not prepare share card.', 'শেয়ার কার্ড তৈরি করা যায়নি।') });
        }
    });

    console.log('[GiftEngine] 🎁 Zero-Trust Multi-Cheque & Task Giveaway Engine active.');
    return {
        extractGiftCodeFromInput,
        sanitizeGiftForClient
    };
}

module.exports = { registerGiftEngine };
