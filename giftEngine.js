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

function hashGiftPassword(password, salt) {
    return crypto
        .createHmac('sha256', `${salt}:${getPasswordPepper()}`)
        .update(String(password || ''))
        .digest('hex');
}

function verifyGiftPasswordSafe(inputPassword, salt, storedHash) {
    if (!salt || !storedHash) return false;
    try {
        const computed = hashGiftPassword(inputPassword, salt);
        const a = Buffer.from(computed, 'hex');
        const b = Buffer.from(String(storedHash), 'hex');
        if (a.length !== b.length || a.length === 0) return false;
        return crypto.timingSafeEqual(a, b);
    } catch (_) {
        return false;
    }
}

function generateGiftCode() {
    // Cryptographically random, URL-safe, unguessable 12-char code prefixed with TPG
    const raw = crypto.randomBytes(8).toString('hex').toUpperCase().slice(0, 10);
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

function normalizeChannelInput(raw) {
    const s = String(raw || '').trim();
    if (!s) return { ok: false, error: 'চ্যানেল বা গ্রুপের @username অথবা লিংক দিন।' };
    if (/t\.me\/(\+|joinchat\/)/i.test(s)) {
        return {
            ok: false,
            error: 'প্রাইভেট ইনভাইট লিংক কাজ করবে না। পাবলিক চ্যানেল/গ্রুপের @username (যেমন: @MyChannel) অথবা চ্যানেল ID (-100...) দিন।'
        };
    }
    if (/^-100\d{6,16}$/.test(s)) {
        return { ok: true, ref: s, isNumericId: true };
    }
    // Extract username from https://t.me/username or @username or username
    const urlMatch = s.match(/(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([a-zA-Z0-9_]{4,35})(?:[/?#].*)?$/i);
    let uname = urlMatch ? urlMatch[1] : s.replace(/^@+/, '');
    if (!/^[a-zA-Z][a-zA-Z0-9_]{3,34}$/.test(uname)) {
        return {
            ok: false,
            error: 'সঠিক টেলিগ্রাম চ্যানেল বা গ্রুপের @username দিন (যেমন: @TrustPay_official)।'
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
        .replace(/>/g, '&gt;');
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
    getWebAppUrl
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

    async function verifyBotIsChannelAdmin(rawChannel) {
        const parsed = normalizeChannelInput(rawChannel);
        if (!parsed.ok) return parsed;
        if (!bot || typeof bot.getChat !== 'function') {
            return { ok: false, error: 'টেলিগ্রাম বট সার্ভিস সাময়িকভাবে পাওয়া যাচ্ছে না।' };
        }
        try {
            const botId = await resolveBotId();
            const botUname = typeof getBotUsername === 'function' ? getBotUsername() : 'TrustPay_app';
            if (!botId) {
                return { ok: false, error: 'বট আইডি ভেরিফাই করা যায়নি, আবার চেষ্টা করুন।' };
            }
            const chat = await bot.getChat(parsed.ref);
            if (!chat || !chat.id) {
                return { ok: false, error: 'চ্যানেল বা গ্রুপটি খুঁজে পাওয়া যায়নি।' };
            }
            const chatType = String(chat.type || '').toLowerCase();
            if (!['channel', 'supergroup', 'group'].includes(chatType)) {
                return { ok: false, error: 'শুধুমাত্র টেলিগ্রাম চ্যানেল বা গ্রুপ যুক্ত করা যাবে।' };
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
                    error: `আগে @${botUname} বটকে "${chat.title || parsed.ref}" চ্যানেল/গ্রুপের Admin বানান, তারপর আবার ভেরিফাই করুন।`
                };
            }
            const uname = chat.username || parsed.username || '';
            const inviteUrl = uname
                ? `https://t.me/${uname}`
                : (chat.invite_link || '');
            if (!inviteUrl) {
                return {
                    ok: false,
                    error: 'এই চ্যানেল/গ্রুপের পাবলিক @username অথবা Invite Link নেই। পাবলিক চ্যানেল ব্যবহার করুন।'
                };
            }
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
            if (msg.includes('chat not found')) {
                return {
                    ok: false,
                    error: `চ্যানেলটি পাওয়া যায়নি! সঠিক @username দিন এবং আগে @${botUname} কে Admin বানান।`
                };
            }
            return {
                ok: false,
                notAdmin: true,
                error: `চ্যানেল ভেরিফাই করা যায়নি। আগে @${botUname} কে চ্যানেলের Admin বানিয়ে আবার চেষ্টা করুন।`
            };
        }
    }

    async function verifyUserJoinedChatStrict(chatId, numericUid) {
        if (!bot || typeof bot.getChatMember !== 'function') {
            return { joined: false, error: 'Bot unavailable' };
        }
        const isActive = (info) => {
            const st = String(info?.status || '').toLowerCase();
            return ['creator', 'administrator', 'member'].includes(st) || (st === 'restricted' && info?.is_member === true);
        };
        try {
            const info = await bot.getChatMember(chatId, numericUid);
            if (isActive(info)) return { joined: true };
            // 700ms retry for Telegram DC sync right after user clicks Join
            await new Promise((r) => setTimeout(r, 700));
            const infoRetry = await bot.getChatMember(chatId, numericUid);
            return { joined: isActive(infoRetry) };
        } catch (err) {
            console.warn(`[GiftEngine] Strict join check failed (${chatId}, uid=${numericUid}):`, err?.message || err);
            return { joined: false, error: err?.message || 'Verification failed' };
        }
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
        return {
            code: g.code || g.id,
            creatorId: String(g.creatorId || ''),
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
        const { userId, channel } = req.body || {};
        const strUid = String(userId || '').trim();
        if (!strUid || !/^\d+$/.test(strUid)) {
            return res.status(400).json({ success: false, error: 'অবৈধ ইউজার আইডি।' });
        }
        if (!checkRateLimit(`gift_vchan_${strUid}`, 20, 60000)) {
            return res.status(429).json({ success: false, error: 'অনেকবার চেষ্টা করা হয়েছে। একটু অপেক্ষা করুন।' });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: 'অননুমোদিত রিকোয়েস্ট।' });
        }
        const result = await verifyBotIsChannelAdmin(channel);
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
        const { userId, totalAmount, maxUsers, password, note, tasks } = req.body || {};
        const strUid = String(userId || '').trim();
        if (!strUid || !/^\d+$/.test(strUid)) {
            return res.status(400).json({ success: false, error: 'অবৈধ ইউজার আইডি।' });
        }
        if (!checkRateLimit(`gift_create_${strUid}`, 8, 60000)) {
            return res.status(429).json({ success: false, error: 'অল্প সময়ে অনেক গিফট তৈরি করেছেন। ১ মিনিট পর চেষ্টা করুন।' });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: 'অননুমোদিত রিকোয়েস্ট (Identity verification failed)।' });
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
                error: `মোট গিফট অ্যামাউন্ট ৳${MIN_TOTAL_POOL_BDT} থেকে ৳${MAX_TOTAL_POOL_BDT.toLocaleString()} এর মধ্যে হতে হবে।`
            });
        }
        if (!Number.isInteger(parsedUsers) || parsedUsers < MIN_USERS || parsedUsers > MAX_USERS) {
            return res.status(400).json({
                success: false,
                error: `ইউজার সংখ্যা ${MIN_USERS} থেকে ${MAX_USERS} এর মধ্যে হতে হবে।`
            });
        }

        const perUserBdt = Math.floor((parsedTotal * 100) / parsedUsers) / 100;
        if (perUserBdt < MIN_PER_USER_BDT) {
            return res.status(400).json({
                success: false,
                error: `প্রত্যেক ইউজারের ভাগে কমপক্ষে ৳${MIN_PER_USER_BDT.toFixed(2)} পড়তে হবে। অ্যামাউন্ট বাড়ান বা ইউজার সংখ্যা কমান।`
            });
        }
        const effectivePoolBdt = round2(perUserBdt * parsedUsers);

        const cleanPassword = String(password || '').trim();
        if (cleanPassword && (cleanPassword.length < 2 || cleanPassword.length > 32)) {
            return res.status(400).json({
                success: false,
                error: 'পাসওয়ার্ড ২ থেকে ৩২ অক্ষরের মধ্যে হতে হবে।'
            });
        }
        const cleanNote = sanitizeText(note, 90);

        const rawTasks = Array.isArray(tasks) ? tasks.filter((t) => String(t?.channel || t?.username || t?.url || t || '').trim()) : [];
        if (rawTasks.length > MAX_TASKS) {
            return res.status(400).json({
                success: false,
                error: `সর্বোচ্চ ${MAX_TASKS}টি চ্যানেল/গ্রুপ টাস্ক যুক্ত করা যাবে।`
            });
        }

        // Pre-verify creator balance BEFORE calling Telegram API if tasks are attached
        const taskFeeBdt = round2(rawTasks.length * TASK_FEE_BDT);
        const totalCostBdt = round2(effectivePoolBdt + taskFeeBdt);

        if (!acquireUserFinancialLock(strUid, 15000)) {
            return res.status(429).json({ success: false, error: 'আপনার আগের লেনদেন প্রক্রিয়াধীন আছে। ২ সেকেন্ড পর চেষ্টা করুন।' });
        }

        try {
            const preUserSnap = await db.collection('users').doc(strUid).get();
            const preUser = preUserSnap.exists ? (preUserSnap.data() || {}) : {};
            const preBal = round2(preUser.balance || 0);

            if (rawTasks.length > 0 && preBal < TASK_CREATOR_MIN_BALANCE_BDT) {
                return res.status(400).json({
                    success: false,
                    error: `টাস্কসহ গিফট বানাতে আপনার একাউন্টে কমপক্ষে ৳${TASK_CREATOR_MIN_BALANCE_BDT} ব্যালেন্স থাকতে হবে।`
                });
            }
            if (preBal < totalCostBdt) {
                return res.status(400).json({
                    success: false,
                    error: `অপর্যাপ্ত ব্যালেন্স! মোট প্রয়োজন ৳${totalCostBdt.toFixed(2)} (গিফট ৳${effectivePoolBdt.toFixed(2)}${taskFeeBdt > 0 ? ` + টাস্ক ফি ৳${taskFeeBdt.toFixed(2)}` : ''})।`
                });
            }

            // Strictly verify every task channel/group on Telegram (Bot MUST be Admin!)
            const verifiedTasks = [];
            const seenChatIds = new Set();
            for (let i = 0; i < rawTasks.length; i++) {
                const rawRef = typeof rawTasks[i] === 'string'
                    ? rawTasks[i]
                    : (rawTasks[i].channel || rawTasks[i].username || rawTasks[i].url || rawTasks[i].chatId || '');
                const check = await verifyBotIsChannelAdmin(rawRef);
                if (!check.ok) {
                    return res.status(400).json({
                        success: false,
                        failedTaskIndex: i,
                        notAdmin: Boolean(check.notAdmin),
                        error: `টাস্ক #${i + 1}: ${check.error}`
                    });
                }
                if (seenChatIds.has(check.chatId)) {
                    return res.status(400).json({
                        success: false,
                        error: 'একই চ্যানেল/গ্রুপ দুইবার যুক্ত করা যাবে না।'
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

            const giftCode = generateGiftCode();
            const passwordSalt = cleanPassword ? crypto.randomBytes(16).toString('hex') : '';
            const passwordHash = cleanPassword ? hashGiftPassword(cleanPassword, passwordSalt) : '';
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
                tasks: verifiedTasks,
                createdAt: nowMs,
                updatedAt: nowMs
            };

            let newBalance = 0;
            await db.runTransaction(async (tx) => {
                const userRef = db.collection('users').doc(strUid);
                const uSnap = await tx.get(userRef);
                const uData = uSnap.exists ? (uSnap.data() || {}) : {};
                const curBal = round2(uData.balance || 0);

                if (verifiedTasks.length > 0 && curBal < TASK_CREATOR_MIN_BALANCE_BDT) {
                    throw new Error(`টাস্কসহ গিফট বানাতে একাউন্টে কমপক্ষে ৳${TASK_CREATOR_MIN_BALANCE_BDT} ব্যালেন্স থাকতে হবে।`);
                }
                if (curBal < totalCostBdt) {
                    throw new Error(`অপর্যাপ্ত ব্যালেন্স! মোট প্রয়োজন ৳${totalCostBdt.toFixed(2)}।`);
                }

                newBalance = round2(curBal - totalCostBdt);
                tx.set(userRef, {
                    balance: newBalance,
                    updatedAt: nowMs
                }, { merge: true });

                const giftRef = db.collection('tp_gifts').doc(giftCode);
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

            saveUserMasterData(strUid, { balance: newBalance });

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

    // 3. INSPECT GIFT DETAILS BY CODE OR LINK
    app.post('/api/miniapp/gifts/inspect', async (req, res) => {
        const { userId, code } = req.body || {};
        const strUid = String(userId || '').trim();
        const giftCode = extractGiftCodeFromInput(code);
        if (!giftCode) {
            return res.status(400).json({ success: false, error: 'সঠিক গিফট কোড বা লিংক দিন।' });
        }
        if (!checkRateLimit(`gift_inspect_${strUid || req.ip}`, 30, 60000)) {
            return res.status(429).json({ success: false, error: 'অনেকবার চেষ্টা করা হয়েছে। একটু অপেক্ষা করুন।' });
        }
        try {
            const snap = await db.collection('tp_gifts').doc(giftCode).get();
            if (!snap.exists) {
                return res.status(404).json({ success: false, error: 'এই কোড বা লিংকের কোনো গিফট পাওয়া যায়নি!' });
            }
            const gData = snap.data() || {};
            return res.json({
                success: true,
                gift: sanitizeGiftForClient({ ...gData, code: snap.id }, strUid)
            });
        } catch (err) {
            return res.status(500).json({ success: false, error: 'গিফট লোড করা যায়নি।' });
        }
    });

    // 4. VERIFY SINGLE GIFT TASK (Real-time Telegram Channel Membership Check)
    app.post('/api/miniapp/gifts/verify-task', async (req, res) => {
        const { userId, code, taskIndex } = req.body || {};
        const strUid = String(userId || '').trim();
        const giftCode = extractGiftCodeFromInput(code);
        const idx = Number(taskIndex);
        if (!strUid || !/^\d+$/.test(strUid) || !giftCode || !Number.isInteger(idx) || idx < 0) {
            return res.status(400).json({ success: false, error: 'অবৈধ রিকোয়েস্ট।' });
        }
        if (!checkRateLimit(`gift_vtask_${strUid}`, 25, 60000)) {
            return res.status(429).json({ success: false, error: 'একটু অপেক্ষা করে আবার চেষ্টা করুন।' });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: 'অননুমোদিত রিকোয়েস্ট।' });
        }
        try {
            const snap = await db.collection('tp_gifts').doc(giftCode).get();
            if (!snap.exists) {
                return res.status(404).json({ success: false, error: 'গিফট পাওয়া যায়নি।' });
            }
            const gData = snap.data() || {};
            const tasks = Array.isArray(gData.tasks) ? gData.tasks : [];
            const task = tasks[idx];
            if (!task || !task.chatId) {
                return res.status(400).json({ success: false, error: 'টাস্কটি পাওয়া যায়নি।' });
            }
            const check = await verifyUserJoinedChatStrict(task.chatId, Number(strUid));
            if (!check.joined) {
                return res.status(400).json({
                    success: false,
                    notJoined: true,
                    taskIndex: idx,
                    error: `আপনি এখনো "${task.title || 'চ্যানেলে'}" জয়েন করেননি! আগে জয়েন করে আবার Done চাপুন।`
                });
            }
            return res.json({ success: true, verified: true, taskIndex: idx });
        } catch (err) {
            return res.status(500).json({ success: false, error: 'ভেরিফাই করা যায়নি, আবার চেষ্টা করুন।' });
        }
    });

    // 5. CLAIM GIFT (Zero-Trust Full Task Re-Verification + Password Check + Atomic Split Credit + Bot Notify)
    app.post('/api/miniapp/gifts/claim', async (req, res) => {
        const { userId, code, password } = req.body || {};
        const strUid = String(userId || '').trim();
        const giftCode = extractGiftCodeFromInput(code);
        if (!strUid || !/^\d+$/.test(strUid) || !giftCode) {
            return res.status(400).json({ success: false, error: 'অবৈধ গিফট কোড বা ইউজার।' });
        }
        if (!checkRateLimit(`gift_claim_${strUid}`, 15, 60000)) {
            return res.status(429).json({ success: false, error: 'অনেকবার চেষ্টা করা হয়েছে। একটু পর আবার চেষ্টা করুন।' });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: 'অননুমোদিত রিকোয়েস্ট (Identity verification failed)।' });
        }

        const activeCheck = await checkUserAccountActive(strUid);
        if (!activeCheck.ok) {
            return res.status(403).json({ success: false, error: activeCheck.error });
        }

        if (!acquireUserFinancialLock(strUid, 15000)) {
            return res.status(429).json({ success: false, error: 'আপনার আগের ক্লেইম প্রক্রিয়াধীন আছে। ২ সেকেন্ড পর চেষ্টা করুন।' });
        }

        try {
            const preSnap = await db.collection('tp_gifts').doc(giftCode).get();
            if (!preSnap.exists) {
                return res.status(404).json({ success: false, error: 'এই গিফটটি খুঁজে পাওয়া যায়নি!' });
            }
            const preGift = preSnap.data() || {};

            if (preGift.status === 'cancelled') {
                return res.status(400).json({ success: false, error: 'এই গিফটটি ক্রিয়েটর বাতিল করেছেন।' });
            }
            if (preGift.status === 'completed' || Number(preGift.claimedCount || 0) >= Number(preGift.maxUsers || 1)) {
                return res.status(400).json({ success: false, fullyClaimed: true, error: 'দুঃখিত! এই গিফটের সব ক্লেইম শেষ হয়ে গেছে।' });
            }
            if (String(preGift.creatorId) === strUid) {
                return res.status(400).json({
                    success: false,
                    error: 'নিজের তৈরি গিফট নিজে ক্লেইম করা যাবে না। অবশিষ্ট টাকা ফেরত নিতে My Gifts থেকে Cancel করুন।'
                });
            }
            if (preGift.claimedUsers && preGift.claimedUsers[strUid]) {
                return res.status(400).json({
                    success: false,
                    alreadyClaimed: true,
                    error: 'আপনি ইতিমধ্যেই এই গিফটটি ক্লেইম করে ফেলেছেন!'
                });
            }

            // ZERO-TRUST: Re-verify ALL channel join tasks directly against Telegram API before payout
            const giftTasks = Array.isArray(preGift.tasks) ? preGift.tasks : [];
            if (giftTasks.length > 0) {
                const taskResults = await Promise.all(
                    giftTasks.map((t, idx) =>
                        verifyUserJoinedChatStrict(t.chatId, Number(strUid)).then((r) => ({ idx, task: t, joined: r.joined }))
                    )
                );
                const failedTask = taskResults.find((r) => !r.joined);
                if (failedTask) {
                    return res.status(400).json({
                        success: false,
                        incompleteTasks: true,
                        failedTaskIndex: failedTask.idx,
                        error: `আগে "${failedTask.task.title || 'চ্যানেলে'}" জয়েন করুন, তারপর Activate চাপুন।`
                    });
                }
            }

            // ZERO-TRUST: Password verification with brute-force lockout & constant-time HMAC check
            if (preGift.hasPassword) {
                const suppliedPw = String(password || '').trim();
                if (!suppliedPw) {
                    return res.status(400).json({
                        success: false,
                        needsPassword: true,
                        error: 'এই গিফটটি ক্লেইম করতে পাসওয়ার্ড দিন।'
                    });
                }
                if (!checkRateLimit(`gift_pw_${giftCode}_${strUid}`, 5, 5 * 60000)) {
                    return res.status(429).json({
                        success: false,
                        wrongPassword: true,
                        error: 'অনেকবার ভুল পাসওয়ার্ড দিয়েছেন! ৫ মিনিট পর আবার চেষ্টা করুন।'
                    });
                }
                const pwOk = verifyGiftPasswordSafe(suppliedPw, preGift.passwordSalt, preGift.passwordHash);
                if (!pwOk) {
                    return res.status(400).json({
                        success: false,
                        wrongPassword: true,
                        error: 'পাসওয়ার্ড ভুল হয়েছে! সঠিক পাসওয়ার্ড দিন।'
                    });
                }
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

            // STEP B: Atomic balance credit to claimer's wallet
            let newBalance = 0;
            await db.runTransaction(async (tx) => {
                const uRef = db.collection('users').doc(strUid);
                const uSnap = await tx.get(uRef);
                const uData = uSnap.exists ? (uSnap.data() || {}) : {};
                newBalance = round2((Number(uData.balance) || 0) + claimedAmount);
                tx.set(uRef, {
                    balance: newBalance,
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

            saveUserMasterData(strUid, { balance: newBalance });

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
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: 'অননুমোদিত রিকোয়েস্ট।' });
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
            await db.runTransaction(async (tx) => {
                const uRef = db.collection('users').doc(strUid);
                const uSnap = await tx.get(uRef);
                const uData = uSnap.exists ? (uSnap.data() || {}) : {};
                newBalance = round2((Number(uData.balance) || 0) + refundBdt);
                tx.set(uRef, { balance: newBalance, updatedAt: nowMs }, { merge: true });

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

            saveUserMasterData(strUid, { balance: newBalance });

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

    // 8. PREPARE TELEGRAM NATIVE PHOTO + CAPTION + "Claim Bonus" BUTTON SHARE CARD (For Channels, Groups & Chats!)
    app.post('/api/miniapp/gifts/prepare-share', async (req, res) => {
        const { userId, code } = req.body || {};
        const strUid = String(userId || '').trim();
        const numericUid = Number(strUid);
        const giftCode = extractGiftCodeFromInput(code);

        if (!strUid || !/^\d+$/.test(strUid) || !numericUid || strUid === '123456789') {
            return res.status(400).json({ success: false, error: 'অবৈধ ইউজার আইডি।' });
        }
        if (!giftCode) {
            return res.status(400).json({ success: false, error: 'সঠিক গিফট কোড দিন।' });
        }
        if (!checkRateLimit(`gift_prep_share_${strUid}`, 20, 60000)) {
            return res.status(429).json({ success: false, error: 'একটু অপেক্ষা করে আবার চেষ্টা করুন।' });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: 'অননুমোদিত রিকোয়েস্ট।' });
        }

        try {
            const snap = await db.collection('tp_gifts').doc(giftCode).get();
            if (!snap.exists) {
                return res.status(404).json({ success: false, error: 'গিফট পাওয়া যায়নি।' });
            }
            const g = snap.data() || {};
            const links = buildGiftLinks(giftCode);
            const bannerUrl = 'https://trustpay-bot.com/app/trustpay-gift-giveaway-banner.jpg?v=1';
            const maxUsers = Number(g.maxUsers || 1);
            const cleanNote = g.note ? escapeHtml(String(g.note).trim()) : '';

            const captionLines = [
                `🎁 <b>Trust Pay — Mystery Giveaway!</b>`,
                ``,
                `✨ সবার জন্য স্পেশাল সারপ্রাইজ গিভঅ্যাওয়ে গিফট বক্স!`,
                `👥 <b>Total Spots:</b> <code>${maxUsers} Users</code>`,
                cleanNote ? `💬 <i>“${cleanNote}”</i>` : null,
                g.hasPassword ? `🔐 <b>Password Protected</b>` : null,
                ``,
                `👇 <b>নিচের Claim Bonus বাটনে ক্লিক করে এখনই আপনার বোনাস ক্লেইম করুন!</b>`
            ].filter((x) => x !== null).join('\n');

            let preparedMessageId = null;
            if (axios && botToken) {
                try {
                    const prepRes = await axios.post(
                        `https://api.telegram.org/bot${botToken}/savePreparedInlineMessage`,
                        {
                            user_id: numericUid,
                            result: {
                                type: 'photo',
                                id: `gift_${giftCode}_${Date.now()}`,
                                photo_url: bannerUrl,
                                thumb_url: bannerUrl,
                                photo_width: 1280,
                                photo_height: 720,
                                title: 'Trust Pay — Mystery Giveaway',
                                description: 'Tap Claim Bonus to open your surprise BDT gift box!',
                                caption: captionLines,
                                parse_mode: 'HTML',
                                reply_markup: {
                                    inline_keyboard: [
                                        [{ text: '🎁 Claim Bonus', url: links.miniAppLink }]
                                    ]
                                }
                            },
                            allow_user_chats: true,
                            allow_bot_chats: false,
                            allow_group_chats: true,
                            allow_channel_chats: true
                        },
                        { timeout: 8000 }
                    );
                    if (prepRes.data && prepRes.data.ok && prepRes.data.result?.id) {
                        preparedMessageId = prepRes.data.result.id;
                    }
                } catch (prepErr) {
                    console.warn('[GiftEngine] savePreparedInlineMessage fallback:', prepErr?.response?.data?.description || prepErr?.message || prepErr);
                }
            }

            const plainText =
                `🎁 Trust Pay — Mystery Giveaway!\n` +
                `✨ সবার জন্য সারপ্রাইজ গিভঅ্যাওয়ে (${maxUsers} spots)\n` +
                (g.note ? `💬 "${g.note}"\n` : '') +
                `👇 Claim Bonus করতে লিংকে ক্লিক করুন:`;
            const telegramShareUrl = `https://t.me/share/url?url=${encodeURIComponent(links.miniAppLink)}&text=${encodeURIComponent(plainText)}`;

            return res.json({
                success: true,
                preparedMessageId,
                giftMiniAppLink: links.miniAppLink,
                telegramShareUrl,
                bannerUrl
            });
        } catch (err) {
            return res.status(500).json({ success: false, error: err?.message || 'শেয়ার কার্ড তৈরি করা যায়নি।' });
        }
    });

    // One-Time Official Channel Redeem Code Drop: TRUSTPAY5X20 (Max 20 users x ৳5 = ৳100 Pool -> @TrustPay_official)
    setTimeout(async () => {
        const DROP_CODE = 'TRUSTPAY5X20';
        const FLAG_DOC = 'official_redeem_drop_TRUSTPAY5X20_v1';
        try {
            const flagRef = db.collection('settings').doc(FLAG_DOC);
            const flagSnap = await flagRef.get().catch(() => null);
            if (flagSnap && flagSnap.exists && flagSnap.data()?.done) return;

            const nowMs = Date.now();
            // 1. Create the real live Redeem Code in tp_gifts (Max 20 claims, ৳5.00 BDT each)
            await db.collection('tp_gifts').doc(DROP_CODE).set({
                code: DROP_CODE,
                creatorId: '8799135330',
                creatorName: 'Trust Pay Official',
                note: 'Official Community Redeem Drop — Enjoy your ৳5 Instant Bonus!',
                status: 'active',
                totalPoolBdt: 100,
                remainingPoolBdt: 100,
                perUserBdt: 5,
                taskFeeBdt: 0,
                totalCostBdt: 100,
                maxUsers: 20,
                claimedCount: 0,
                claimedUsers: {},
                hasPassword: false,
                passwordSalt: '',
                passwordHash: '',
                tasks: [],
                isOfficialDrop: true,
                createdAt: nowMs,
                updatedAt: nowMs
            }, { merge: true });

            // Mark flag done BEFORE sending so a crash/restart can never double-post
            await flagRef.set({ done: true, code: DROP_CODE, at: nowMs });

            // 2. Post luxury banner + English spoiler/mono Redeem Code announcement to @TrustPay_official
            if (bot && typeof bot.sendPhoto === 'function') {
                const botUname = typeof getBotUsername === 'function' ? getBotUsername() : 'TrustPay_app';
                const redeemTabLink = `https://t.me/${botUname}/app?startapp=gift`;
                const bannerPath = path.join(__dirname, 'miniapp', 'public', 'trustpay-redeem-drop-banner.jpg');
                const photoSource = fs.existsSync(bannerPath)
                    ? fs.createReadStream(bannerPath)
                    : 'https://trustpay-bot.com/app/trustpay-redeem-drop-banner.jpg?v=1';

                const caption =
                    `<b>${E.gift} Official Redeem Code Drop — Trust Pay!</b> ${E.sparkles}\n\n` +
                    `A surprise community bonus is now live! Tap the hidden code below to reveal &amp; copy, then redeem it inside Trust Pay for an instant balance credit.\n\n` +
                    `<blockquote>${E.flyingCash} <b>Reward:</b> <b>৳5.00 BDT</b> per user\n` +
                    `${E.user} <b>Limit:</b> First <code>20 Users</code> only\n` +
                    `${E.sparkles} <b>Redeem Code:</b> <tg-spoiler><code>${DROP_CODE}</code></tg-spoiler>\n` +
                    `${E.globe} <b>How to Claim:</b> Open Trust Pay → Gift → Redeem</blockquote>\n\n` +
                    `${E.party} <i>Hurry up — first come, first served!</i>`;

                try {
                    await bot.sendPhoto('@TrustPay_official', photoSource, {
                        caption,
                        parse_mode: 'HTML',
                        reply_markup: {
                            inline_keyboard: [
                                [{ text: '🎁 Redeem Now (Trust Pay)', url: redeemTabLink }]
                            ]
                        }
                    });
                } catch (photoErr) {
                    const plainCaption = caption.replace(/<tg-emoji[^>]*>(.*?)<\/tg-emoji>/g, '$1');
                    const retrySource = fs.existsSync(bannerPath)
                        ? fs.createReadStream(bannerPath)
                        : 'https://trustpay-bot.com/app/trustpay-redeem-drop-banner.jpg?v=1';
                    await bot.sendPhoto('@TrustPay_official', retrySource, {
                        caption: plainCaption,
                        parse_mode: 'HTML',
                        reply_markup: {
                            inline_keyboard: [
                                [{ text: '🎁 Redeem Now (Trust Pay)', url: redeemTabLink }]
                            ]
                        }
                    });
                }
                console.log(`[GiftEngine] 🎁 Posted Official Redeem Code Drop (${DROP_CODE}) to @TrustPay_official!`);
            }
        } catch (err) {
            console.error('[GiftEngine] Official Redeem Drop dispatch error:', err?.message || err);
        }
    }, 5500);

    console.log('[GiftEngine] 🎁 Zero-Trust Multi-Cheque & Task Giveaway Engine active.');
    return {
        extractGiftCodeFromInput,
        sanitizeGiftForClient
    };
}

module.exports = { registerGiftEngine };
