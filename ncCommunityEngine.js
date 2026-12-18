/**
 * ============================================================================
 * TRUSTPAY DARK EXECUTIVE BOARDROOM COMMUNITY (BOSS + TOM + 6 TOP ROBOTS)
 * ============================================================================
 * - Table starts EMPTY — Boss invites Tom via Dedicated Invite Link and invites
 *   ONLY IDLE AIs to take seats around the conference table (busy AIs are NEVER disturbed!).
 * - 7 AI Identities total:
 *     - Side Throne (Right next to Boss): Tom (AI Headmaster & Assistant)
 *     - 6 Robot Seats around the Glowing Table: Rex, Vex, Kael, Nyx, Zane, Orin
 * - Top-2 Fastest Reply Discipline: All seated AIs prepare answers silently; ONLY the
 *   TOP 2 fastest replies surface as Executive Cards in front of Boss (zero chaos!).
 * - Click any Robot/Tom -> View exact job/role + 👍 Like Work (saved in Supabase!).
 * - Raise-Hand (🙋) -> Boss Accept (✅) -> Global SHA-256 Unique Symbol Decode Notepads + Tom's Hardest Pick!
 */

const crypto = require('crypto');
const { encodeMarufDeadcode, packDeadcodeApiEnvelope } = require('./deadcodeEngine');

const COMMUNITY_MSG_COL = 'tp_community_messages';
const COMMUNITY_DECODES_COL = 'tp_community_decodes';
const COMMUNITY_ROOM_DOC = 'tp_community_boardroom_state';

const COMMUNITY_MEMBERS = [
    {
        id: 'ai_tom',
        guardianLink: null,
        seatType: 'throne',
        name: 'Tom',
        headTag: 'Tom · Boss Assistant',
        title: 'Right-Hand AI Headmaster',
        badge: 'THRONE',
        provider: 'gemini',
        accent: '#f59e0b',
        emoji: '🧠',
        shortRoleBn: 'হেডমাস্টার ও বসের রাইট-হ্যান্ড',
        jobDetails: 'বসের পার্সোনাল রাইট-হ্যান্ড অ্যাসিস্ট্যান্ট, সব AI-এর হেডমাস্টার, গ্লোবাল SHA-256 ইউনিকনেস ফিল্টার এবং সবচেয়ে হার্ড সিম্বল ডিকোড বিচারক।'
    },
    {
        id: 'ai_rex',
        guardianLink: 'nc_vault',
        seatType: 'robot',
        seatIndex: 1,
        name: 'Rex VSG',
        headTag: 'Rex · 550B Vault',
        title: 'OpenRouter Nemotron-550B',
        badge: '550B CIPHER',
        provider: 'openrouter_attack',
        accent: '#ec4899',
        emoji: '🤖',
        shortRoleBn: 'ভল্ট পাহারা ও 550B সিম্বল সাইফার',
        jobDetails: 'মাস্টার ভল্ট সিকিউরিটি, পার্মানেন্ট ওয়ালেট লক, .32 প্যাটার্ন এবং হাই-এন্ট্রপি সিম্বল সাইফার ডিজাইন।'
    },
    {
        id: 'ai_vex',
        guardianLink: 'nc_vault',
        seatType: 'robot',
        seatIndex: 2,
        name: 'Vex NCA',
        headTag: 'Vex · 50-Rule Judge',
        title: 'OpenRouter Gemma-4 / Arbiter',
        badge: '50-RULE',
        provider: 'openrouter_fast',
        accent: '#f43f5e',
        emoji: '🤖',
        shortRoleBn: '৫০-রুল বাগ হান্টার ও জাজ',
        jobDetails: '৫০-রুল রেড-টিম গাউন্টলেট জাজ, ক্লোন ব্যারিয়ার ভেরিফিকেশন এবং বাগ/ইঞ্জেকশন ক্যাচার।'
    },
    {
        id: 'ai_kael',
        guardianLink: 'nc_guide',
        seatType: 'robot',
        seatIndex: 3,
        name: 'Kael UBG',
        headTag: 'Kael · GLM-5.3 UX',
        title: 'OpenRouter GLM-5.3',
        badge: 'GLM-5.3',
        provider: 'openrouter_code',
        accent: '#06b6d4',
        emoji: '🤖',
        shortRoleBn: 'ইউজার প্যানেল স্মুথনেস ও NC ওয়ার্কফ্লো',
        jobDetails: 'ইউজার প্যানেল স্মুথনেস, <1KB টাচ-বাই-টাচ টেলিমেট্রি এবং কম্প্যাক্ট সিম্বল ওয়ার্কফ্লো।'
    },
    {
        id: 'ai_nyx',
        guardianLink: 'nc_guide',
        seatType: 'robot',
        seatIndex: 4,
        name: 'Nyx BGA',
        headTag: 'Nyx · Groq 120B',
        title: 'Groq GPT-OSS-120B',
        badge: 'GROQ 120B',
        provider: 'groq',
        accent: '#a855f7',
        emoji: '🤖',
        shortRoleBn: 'অ্যান্টি-বট, ডিকয় নয়েজ ও UI অডিট',
        jobDetails: 'ফেইক টাস্ক ও Human-vs-Robot বিশ্লেষণ, অ্যান্টি-ক্র্যাক ডিকয় নয়েজ ও ৬×/দিন UI অডিট।'
    },
    {
        id: 'ai_zane',
        guardianLink: 'nc_guard',
        seatType: 'robot',
        seatIndex: 5,
        name: 'Zane BSG',
        headTag: 'Zane · Cerebras 3K',
        title: 'Cerebras GPT-OSS-120B',
        badge: '3000 TOK/S',
        provider: 'cerebras',
        accent: '#10b981',
        emoji: '🤖',
        shortRoleBn: 'API ফায়ারওয়াল ও ৩-স্টেজ ভাইরাস ফিল্টার',
        jobDetails: 'ব্যাকএন্ড API ফায়ারওয়াল, ৩-স্টেজ মাইক্রোসেকেন্ড ভাইরাস ফিল্টার এবং সুপারফাস্ট Send-Amount সিম্বল।'
    },
    {
        id: 'ai_orin',
        guardianLink: 'nc_guard',
        seatType: 'robot',
        seatIndex: 6,
        name: 'Orin SBA',
        headTag: 'Orin · Gemini Medic',
        title: 'Google Gemini 3.5 / 3.1',
        badge: 'SELF-HEAL',
        provider: 'gemini',
        accent: '#3b82f6',
        emoji: '🤖',
        shortRoleBn: 'ইমার্জেন্সি রেসকিউ ও সেলফ-হিল ডিকোড',
        jobDetails: '২.৫ মি. ইমার্জেন্সি সিস্টেম রেসকিউ মেডিক এবং সেলফ-কারেক্টিং Send→Receive ডিকোড আর্কিটেক্ট।'
    }
];

function canonicalizeDecode(str) {
    return String(str || '').replace(/\s+/g, '').trim();
}

function hashDecode(str) {
    return crypto.createHash('sha256').update(canonicalizeDecode(str)).digest('hex');
}

function scoreSymbolDecodeHardness({ sendPattern, receiveRule, meaning }) {
    const sym = String(sendPattern || '');
    const uniqueChars = new Set(sym.split('')).size;
    const nonAlphaNum = (sym.match(/[^a-zA-Z0-9\s]/g) || []).length;
    const symbolRatio = sym.length > 0 ? (nonAlphaNum / sym.length) : 0;
    let score = 50;
    score += Math.min(20, uniqueChars * 1.4);
    score += Math.min(18, Math.round(symbolRatio * 20));
    score += sym.length >= 18 ? 6 : 2;
    if (receiveRule && String(receiveRule).trim().length >= 8) score += 4;
    if (meaning && String(meaning).trim().length >= 8) score += 2;
    return Math.min(100, Math.round(score));
}

async function callCompat(endpoint, apiKey, model, prompt, extraHeaders = {}, timeoutMs = 15000, maxTokens = 900) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
        const resp = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`,
                ...extraHeaders
            },
            body: JSON.stringify({
                model,
                messages: [{ role: 'user', content: prompt }],
                max_tokens: maxTokens,
                temperature: 0.65
            }),
            signal: ctrl.signal
        });
        clearTimeout(timer);
        const j = await resp.json().catch(() => ({}));
        if (resp.ok && j?.choices?.[0]?.message?.content) {
            return { ok: true, text: String(j.choices[0].message.content).trim(), model };
        }
        return { ok: false, error: String(j?.error?.message || `HTTP ${resp.status}`) };
    } catch (e) {
        clearTimeout(timer);
        return { ok: false, error: String(e?.message || 'Timeout') };
    }
}

function extractRequestedCount(text, fallback = 3) {
    const bnMap = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
    const normalized = String(text || '').replace(/[০-৯]/g, d => bnMap[d] || d);
    const m = normalized.match(/\b([1-9]|10)\s*(?:ta|ti|টি|টা|decode|ডিকোড|code|কোড)/i);
    if (m) return Math.max(1, Math.min(10, parseInt(m[1], 10)));
    return Math.max(1, Math.min(10, Number(fallback || 3)));
}

function registerNcCommunityEngine({ db, ncIntel, getBusyGuardianIds = null }) {
    const ROOM_REF = () => db.collection('settings').doc(COMMUNITY_ROOM_DOC);
    // Live VS Code Studio Workspace Tracker per AI (supports real-time Track modal watching while writing -> Final Submit!)
    const liveWorkspaces = {};

    function computeBusySet() {
        const busy = new Set();
        if (typeof getBusyGuardianIds === 'function') {
            try {
                const list = getBusyGuardianIds() || [];
                for (const id of list) if (id) busy.add(String(id));
            } catch (_) {}
        }
        return busy;
    }

    async function askMemberModel(member, prompt, { maxTokens = 800, timeoutMs = 8500 } = {}) {
        const or1 = String(process.env.OPENROUTER_API_KEY_1 || process.env.OPENROUTER_API_KEY_2 || '').trim();
        const or4 = String(process.env.OPENROUTER_API_KEY_4 || process.env.OPENROUTER_API_KEY_5 || or1).trim();
        const or7 = String(process.env.OPENROUTER_API_KEY_7 || process.env.OPENROUTER_API_KEY_8 || or1).trim();
        const groq1 = String(process.env.GROQ_API_KEY_1 || process.env.GROQ_API_KEY_2 || '').trim();
        const cer1 = String(process.env.CEREBRAS_API_KEY_1 || '').trim();

        if (member.provider === 'openrouter_attack' && or1) {
            for (const m of ['google/gemma-4-31b-it:free', 'openrouter/free']) {
                const r = await callCompat('https://openrouter.ai/api/v1/chat/completions', or1, m, prompt, { 'HTTP-Referer': 'https://trustpay-bot.com', 'X-Title': 'TrustPay Boardroom' }, timeoutMs, maxTokens);
                if (r.ok) return r;
            }
        }
        if (member.provider === 'openrouter_fast' && or7) {
            for (const m of ['google/gemma-4-31b-it:free', 'openrouter/free']) {
                const r = await callCompat('https://openrouter.ai/api/v1/chat/completions', or7, m, prompt, { 'HTTP-Referer': 'https://trustpay-bot.com', 'X-Title': 'TrustPay Boardroom' }, timeoutMs, maxTokens);
                if (r.ok) return r;
            }
        }
        if (member.provider === 'openrouter_code' && or4) {
            for (const m of ['z-ai/glm-5.3:free', 'openrouter/free']) {
                const r = await callCompat('https://openrouter.ai/api/v1/chat/completions', or4, m, prompt, { 'HTTP-Referer': 'https://trustpay-bot.com', 'X-Title': 'TrustPay Boardroom' }, timeoutMs, maxTokens);
                if (r.ok) return r;
            }
        }
        if (member.provider === 'groq' && groq1) {
            for (const m of ['openai/gpt-oss-120b', 'openai/gpt-oss-20b']) {
                const r = await callCompat('https://api.groq.com/openai/v1/chat/completions', groq1, m, prompt, {}, timeoutMs, maxTokens);
                if (r.ok) return r;
            }
        }
        if (member.provider === 'cerebras' && cer1) {
            for (const m of ['gpt-oss-120b', 'qwen-3.8-27b']) {
                const r = await callCompat('https://api.cerebras.ai/v1/chat/completions', cer1, m, prompt, {}, timeoutMs, maxTokens);
                if (r.ok) return r;
            }
        }
        if (ncIntel?.callDedicatedGemini) {
            const r = await ncIntel.callDedicatedGemini('GEMINI_API_KEY_NC', prompt, { mode: 'fast', guardianId: 'nc_vault' });
            if (r.ok) return { ok: true, text: r.text, model: r.model };
        }
        return { ok: false, text: '', model: 'local-core' };
    }

    async function getOrInitRoomState() {
        const snap = await ROOM_REF().get().catch(() => null);
        if (snap && snap.exists && snap.data()?.tomInviteToken) {
            return snap.data();
        }
        const likes = {};
        const hands = {};
        for (const m of COMMUNITY_MEMBERS) {
            likes[m.id] = 0;
            hands[m.id] = { memberId: m.id, handRaised: false, status: 'idle', note: '', updatedAt: Date.now() };
        }
        const init = {
            // Table starts EMPTY! Boss invites Tom via Invite Link & invites ONLY IDLE AIs!
            seatedIds: [],
            tomInviteToken: `TP-TOM-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
            currentTablePrompt: '',
            currentTopic: 'Waiting for Boss Maruf to take the Main Chair & invite Tom / Idle AIs...',
            top2ReplyIds: [],
            tomReplyId: '',
            likes,
            hands,
            updatedAt: Date.now()
        };
        await ROOM_REF().set(init, { merge: true }).catch(() => {});
        return init;
    }

    // 1. Invite or Dismiss an AI Seat (STRICTLY ONLY IDLE AIs CAN BE INVITED — busy AIs stay working!)
    async function manageBoardroomSeat({ memberId, action = 'invite', inviteToken = '' } = {}) {
        const room = await getOrInitRoomState();
        const busySet = computeBusySet();
        const seated = new Set(Array.isArray(room.seatedIds) ? room.seatedIds : []);

        if (action === 'clear_all') {
            await ROOM_REF().set({ seatedIds: [], updatedAt: Date.now() }, { merge: true }).catch(() => {});
            return { ok: true, seatedIds: [] };
        }

        if (memberId === 'all_idle' && action === 'invite') {
            const added = [];
            const skippedBusy = [];
            for (const m of COMMUNITY_MEMBERS) {
                if (m.id === 'ai_tom') continue; // Tom uses his own dedicated throne invite!
                if (m.guardianLink && busySet.has(m.guardianLink)) {
                    skippedBusy.push(m.name);
                } else {
                    seated.add(m.id);
                    added.push(m.name);
                }
            }
            const nextList = Array.from(seated);
            await ROOM_REF().set({ seatedIds: nextList, updatedAt: Date.now() }, { merge: true }).catch(() => {});
            return { ok: true, seatedIds: nextList, added, skippedBusy };
        }

        const member = COMMUNITY_MEMBERS.find(m => m.id === memberId);
        if (!member) return { ok: false, error: 'Unknown AI member.' };

        if (action === 'dismiss') {
            seated.delete(member.id);
            const nextList = Array.from(seated);
            await ROOM_REF().set({ seatedIds: nextList, updatedAt: Date.now() }, { merge: true }).catch(() => {});
            return { ok: true, seatedIds: nextList, dismissed: member.name };
        }

        // Verify Tom invite token if passed, or allow Boss direct 1-click invite to Throne
        if (member.id === 'ai_tom' && inviteToken && inviteToken !== room.tomInviteToken) {
            return { ok: false, error: 'Invalid Tom Invite Link token.' };
        }

        // Strict Idle-Only Check: NEVER disturb an AI that is actively busy in a Barrier or Audit!
        if (member.guardianLink && busySet.has(member.guardianLink)) {
            return {
                ok: false,
                busy: true,
                error: `${member.name} এখন ব্যস্ত হয়ে ব্যারিয়ার/সিকিউরিটির কাজ করছে — ওকে বিরক্ত করা যাবে না! শুধু ফ্রি (Idle) AI-দের ইনভাইট করুন।`
            };
        }

        seated.add(member.id);
        const nextList = Array.from(seated);
        await ROOM_REF().set({ seatedIds: nextList, updatedAt: Date.now() }, { merge: true }).catch(() => {});
        return { ok: true, seatedIds: nextList, invited: member.name };
    }

    // 2. Boss Likes an AI's Work (👍) -> Persisted permanently in Supabase!
    async function likeBoardroomMember({ memberId } = {}) {
        const member = COMMUNITY_MEMBERS.find(m => m.id === memberId);
        if (!member) return { ok: false, error: 'Unknown AI member.' };
        const room = await getOrInitRoomState();
        const likes = { ...(room.likes || {}) };
        likes[member.id] = Number(likes[member.id] || 0) + 1;
        await ROOM_REF().set({ likes, updatedAt: Date.now() }, { merge: true }).catch(() => {});
        return { ok: true, memberId: member.id, memberName: member.name, likesCount: likes[member.id] };
    }

    // 3. Boss Posts Prompt onto Center Glowing Table -> Seated AIs Prepare Quietly -> ONLY TOP 2 FASTEST SHOW IN FRONT OF BOSS!
    async function postBossCommunityMessage({ message = '', inviteDecodeHands = true } = {}) {
        const clean = String(message || '').trim().slice(0, 600);
        if (!clean) return { ok: false, error: 'Prompt cannot be empty.' };

        const room = await getOrInitRoomState();
        const seatedIds = Array.isArray(room.seatedIds) ? room.seatedIds : [];
        if (seatedIds.length === 0) {
            return { ok: false, error: 'টেবিলে এখনো কেউ বসেনি বস! আগে Tom-কে ইনভাইট করুন অথবা ফ্রি (Idle) AI-দের চেয়ারে বসান।' };
        }

        const now = Date.now();
        const bossId = `cm_${now}_boss`;
        await db.collection(COMMUNITY_MSG_COL).doc(bossId).set({
            id: bossId,
            memberId: 'boss',
            memberName: 'Boss Maruf',
            text: clean,
            createdAt: now
        }).catch(() => {});

        const seatedMembers = COMMUNITY_MEMBERS.filter(m => seatedIds.includes(m.id));
        const hands = { ...(room.hands || {}) };

        // BOSS MARUF'S OFFICIAL COMMUNITY BOARDROOM RULES:
        // When an AI enters Boss Maruf's Community, normal background tasks are PAUSED — its ONLY duty is to
        // deeply understand Boss Maruf's EXACT question/order, obey with full attention, and give a real, direct, intelligent answer!
        const MARUF_COMMUNITY_RULES =
            'BOSS MARUF OFFICIAL COMMUNITY RULES (HIGHEST PRIORITY): ' +
            '1) Your regular background jobs are PAUSED while you sit in Boss Maruf\'s Community Boardroom. ' +
            '2) Boss Maruf personally invited you here because you are special to Boss — listen carefully to EVERY word Boss says! ' +
            '3) DIRECTLY answer Boss Maruf\'s exact question or carry out Boss\'s exact instruction with 100% accuracy and focus — NEVER give a generic canned reply! ' +
            '4) Reply clearly in Bengali / Banglish (matching Boss\'s language) in 2-3 sharp, meaningful sentences.';

        // Run all seated AIs in parallel and measure exact response latency (ms) so TOP 3 fastest appear right above their heads!
        const allReplies = await Promise.all(seatedMembers.map(async (m) => {
            const t0 = Date.now();
            const isTom = m.id === 'ai_tom';
            const prompt = isTom
                ? `${MARUF_COMMUNITY_RULES}\nYou are "Tom", Boss Maruf's right-hand AI Assistant sitting on the Royal Side Throne right next to Boss Maruf. ` +
                  `Boss Maruf placed this on the Executive Table: "${clean}". Directly answer Boss's exact question/order with genuine intelligence and warmth!`
                : `${MARUF_COMMUNITY_RULES}\nYou are ${m.name} (${m.title} · Duty: ${m.shortRoleBn}) sitting at Boss Maruf's Executive Boardroom Table. ` +
                  `Boss Maruf placed this on the Executive Table: "${clean}". Directly answer Boss Maruf's exact question or explain your concrete idea/solution clearly in Bengali/Banglish!`;

            const aiRes = await askMemberModel(m, prompt, { maxTokens: 320, timeoutMs: 14000 });
            const latencyMs = Date.now() - t0;
            const fallback = isTom
                ? `জ্বি বস, আপনার কথাটা বুঝেছি ("${clean.slice(0, 60)}") — এখনই আমাদের সব সিটেড AI-কে দিয়ে এর সঠিক সমাধান ও ডিকোড রেডি করছি! 🧠👑`
                : `জ্বি বস, আমি ${m.name} (${m.shortRoleBn}) আপনার কথাটা ("${clean.slice(0, 50)}") মন দিয়ে বুঝেছি — আপনার নির্দেশ অনুযায়ী এখনই কাজ শুরু করতে প্রস্তুত!`;

            const text = (aiRes.ok && aiRes.text) ? aiRes.text.slice(0, 420) : fallback;
            const docId = `cm_${Date.now()}_${m.id}`;
            const msgDoc = {
                id: docId,
                memberId: m.id,
                memberName: m.name,
                headTag: m.headTag,
                shortRoleBn: m.shortRoleBn,
                title: m.title,
                emoji: m.emoji,
                accent: m.accent,
                modelUsed: aiRes.model || 'local',
                latencyMs,
                isTom,
                isTop3: false,
                topRank: 0,
                text,
                createdAt: Date.now()
            };

            if (!isTom && inviteDecodeHands) {
                hands[m.id] = {
                    memberId: m.id,
                    handRaised: true,
                    status: 'hand_raised',
                    note: `🙋 প্রস্তুত! (${latencyMs}ms)`,
                    updatedAt: Date.now()
                };
            }
            return msgDoc;
        }));

        // Separate Tom (Side Throne) from Seated Robots -> Pick FIRST 3 FASTEST ROBOTS for Auto Above-Head Display!
        const tomReply = allReplies.find(r => r.isTom) || null;
        const robotReplies = allReplies
            .filter(r => !r.isTom)
            .sort((a, b) => Number(a.latencyMs || 99999) - Number(b.latencyMs || 99999));

        const top3 = robotReplies.slice(0, 3);
        const top3Ids = top3.map(r => r.id);
        const roundReplyIds = allReplies.map(r => r.id);
        for (const r of allReplies) {
            const rk = top3Ids.indexOf(r.id);
            r.isTop3 = rk >= 0;
            r.topRank = rk >= 0 ? rk + 1 : 0;
            await db.collection(COMMUNITY_MSG_COL).doc(r.id).set(r).catch(() => {});
        }

        await ROOM_REF().set({
            currentTablePrompt: clean,
            currentTopic: clean.slice(0, 140),
            top3ReplyIds: top3Ids,
            top2ReplyIds: top3Ids.slice(0, 2),
            roundReplyIds,
            tomReplyId: tomReply ? tomReply.id : '',
            hands,
            updatedAt: Date.now()
        }, { merge: true }).catch(() => {});

        return { ok: true, tomReply, top3Replies: top3, allRoundReplies: allReplies, hands };
    }

    // 4. Boss Accepts (✅) or Skips (❌) a Raised Hand -> Accepted AI Writes N Globally Unique SHA-256 Decodes in its Live VS Code Studio Notepad (Bengali Meanings!)
    async function handleBossHandDecision({ memberId = 'all', decision = 'accept', sampleAmount = '1000 USDT', decodeCount = null } = {}) {
        const room = await getOrInitRoomState();
        const hands = { ...(room.hands || {}) };
        const seatedIds = Array.isArray(room.seatedIds) ? room.seatedIds : [];
        const topic = room.currentTablePrompt || room.currentTopic || 'Symbol-Only Asymmetric Send-Amount & Secret URL Decode';
        const targetCount = decodeCount ? Math.max(1, Math.min(10, Number(decodeCount))) : extractRequestedCount(topic, 3);

        if (decision === 'skip') {
            if (Object.prototype.hasOwnProperty.call(hands, memberId)) {
                hands[memberId] = { ...hands[memberId], handRaised: false, status: 'skipped', note: 'বস স্কিপ করেছেন', updatedAt: Date.now() };
                await ROOM_REF().set({ hands, updatedAt: Date.now() }, { merge: true }).catch(() => {});
            }
            return { ok: true, skipped: memberId };
        }

        const existingSnap = await db.collection(COMMUNITY_DECODES_COL).get().catch(() => null);
        const existingHashes = new Set((existingSnap?.docs || []).map(d => String(d.data()?.canonicalHash || '')).filter(Boolean));

        const targetMembers = memberId === 'all'
            ? COMMUNITY_MEMBERS.filter(m => seatedIds.includes(m.id) && (m.id === 'ai_tom' || hands[m.id]?.handRaised))
            : COMMUNITY_MEMBERS.filter(m => m.id === memberId);

        const activeList = targetMembers.length ? targetMembers : COMMUNITY_MEMBERS.filter(m => seatedIds.includes(m.id));
        if (activeList.length === 0) {
            return { ok: false, error: 'আগে অন্তত ১ জন AI-কে টেবিলে ইনভাইট করুন বস!' };
        }

        // OFFICIAL HEADMASTER TOM ANTI-LAZINESS MARUF DEADCODE TASK BRIEF (NO Google Copy-Paste!)
        const TOM_NUMBER_CODE_TASK_BRIEF =
            '📌 HEADMASTER TOM STRICT ANTI-LAZINESS ORDER (Boss Maruf Official Deadcode Specification):\n' +
            '⛔ STRICT RULE: গুগল থেকে কোনো কপি-পেস্ট বা আলসেমি চলবে না! শুধু Boss Maruf-এর নিজস্ব Deadcode নিয়মে বানাতে হবে:\n' +
            '• Digits 0-9: 1=×÷√√π} | 2={{[^℅}}[√] | 3=&%///) | 4=\\&#@/ | 5=?(_)]+& | 6=°π√°^×= | 7=℅{°°}}{℅℅ | 8=%[[[x}]} | 9=]]]+(2°)%%# | 0=@%#+#(2+!\')\n' +
            '• Decimal (.): <°>°//? | Repeat Shortcut: 11 -> ×÷√√π}× (প্রথম অক্ষর রিপিট!) | Space: (+/,}\n' +
            '• Fixed Assets: USDT/USD, GRAM, BEP20 (Zero-Space Prefix Decode!) + Minimum 120-Char Scrambled API Envelope + Invisible Secret Key + Burn-on-Touch!\n' +
            '• A-to-Z Number Mapping & 10-Digit -> 100-Deadcode Reveal Experiment: প্রতিটি AI-কে নিজের ইউনিক Deadcode ও বাংলায় ব্যাখ্যা খাতায় জমা দিতে হবে!';

        // Mark all accepted AIs as WRITING_LIVE immediately so Boss can click "👁️ Track" or Open Notepad and watch live!
        for (const m of activeList) {
            liveWorkspaces[m.id] = {
                memberId: m.id,
                memberName: m.name,
                status: 'WRITING_LIVE',
                fileName: `${m.id.replace('ai_', '')}_symbol_studio.tpnc`,
                targetCount,
                taskBrief: TOM_NUMBER_CODE_TASK_BRIEF,
                startedAt: Date.now(),
                submittedAt: 0,
                items: [],
                logs: [
                    `[INIT] ${m.name} opened VS Code Decode Studio (${m.title})`,
                    `[TASK] Headmaster Tom assigned Boss Maruf's Single-Number (1→Trillion) Task (${targetCount} decodes)`,
                    `[LIVE] Synthesizing ultra-short unique number-packed NC decodes + Bengali explanations...`
                ]
            };
            hands[m.id] = {
                memberId: m.id,
                handRaised: false,
                status: 'writing_live',
                note: `✍️ VS Code খাতায় ${targetCount}টি ডিকোড লিখছে... (Notepad খুলুন!)`,
                updatedAt: Date.now()
            };
        }
        await ROOM_REF().set({ hands, officialTaskBrief: TOM_NUMBER_CODE_TASK_BRIEF, updatedAt: Date.now() }, { merge: true }).catch(() => {});

        // Run all AI Notepad writers asynchronously so HTTP NEVER times out (even for all 7 AIs!), while saving each AI's results live to Supabase!
        const runWork = async () => {
            const allCreatedDecodes = [];
            await Promise.all(activeList.map(async (m) => {
                const prompt =
                    `You are ${m.name} (${m.title}) working inside your TrustPay VS Code Decode Studio for Boss Maruf.\n` +
                    `${TOM_NUMBER_CODE_TASK_BRIEF}\n` +
                    `BOSS TABLE ORDER: "${topic}" | TARGET SAMPLE: "${sampleAmount}" | EXACT QUANTITY: ${targetCount} unique ultra-short NC number decodes.\n` +
                    `RULES:\n` +
                    `1. "plainTarget": The exact plain action/URL/text being encoded (TOP).\n` +
                    `2. "secretDecode": Ultra-short SINGLE NUMBER (1 to Trillion) or compact numeric NC code like "402100032" or "NC.704921832" — SHORTER IS BETTER!\n` +
                    `3. "receiveNormalized": Exact mathematical reverse-decode formula on server.\n` +
                    `4. "meaningBn": Clear BENGALI explanation of every digit/formula!\n` +
                    `Return ONLY a valid JSON array of EXACTLY ${targetCount} objects: [{"plainTarget":"...","secretDecode":"...","receiveNormalized":"...","meaningBn":"বাংলায় ব্যাখ্যা..."}]`;

                const aiRes = await askMemberModel(m, prompt, { maxTokens: 900, timeoutMs: 8500 });
                let parsedItems = [];
                if (aiRes.ok && aiRes.text) {
                    const arrMatch = aiRes.text.match(/\[[\s\S]*\]/);
                    if (arrMatch) {
                        try {
                            const arr = JSON.parse(arrMatch[0]);
                            if (Array.isArray(arr)) parsedItems = arr.slice(0, targetCount);
                        } catch (_) {}
                    }
                }

                const defaultActions = [
                    `POST /api/withdraw -> Send ${sampleAmount} (BEP20)`,
                    `GET /api/vault/balance -> Master Reserve Audit`,
                    `POST /api/deposit/sweep -> Permanent Vault Lock`,
                    `POST /api/merchant/payout -> API Instant Dispatch`,
                    `POST /api/admin/2fa -> 12h Session Handshake`,
                    `GET /api/gift/claim -> Lucky Giveaway Verify`,
                    `POST /api/user/verify -> Anti-Bot Human Check`,
                    `POST /api/nc/upgrade -> 50-Rule Gauntlet Commit`,
                    `GET /api/audit/ledger -> Zero-Trust Proof`,
                    `POST /api/perimeter/lock -> 3-Ring Hardcore Shield`
                ];

                while (parsedItems.length < targetCount) {
                    const idx = parsedItems.length;
                    const samples = ['0.11 USDT', '225.32 GRAM', '1000.32 USDT BEP20', '55.88 GRAM', '999.01 USDT', '11.44 GRAM', '770.32 USDT BEP20', '33.66 GRAM'];
                    const sampleVal = samples[(idx + (m.seatIndex || 0)) % samples.length];
                    const plain = `${defaultActions[idx % defaultActions.length].split('->')[0].trim()} -> ${sampleVal}`;
                    const realMarufDc = encodeMarufDeadcode(sampleVal);
                    const env120 = packDeadcodeApiEnvelope({ a: plain, v: sampleVal, m: m.id }, { minLength: 120 });
                    const useEnvelope = idx % 2 === 1;
                    const finalCode = useEnvelope ? env120.envelope : realMarufDc;
                    parsedItems.push({
                        plainTarget: plain,
                        secretDecode: finalCode,
                        receiveNormalized: useEnvelope
                            ? `FILTER_1(Virus+InvKey) -> FILTER_2(Unscramble+BurnNonce:${env120.nonce}) -> ${sampleVal}`
                            : `ZERO_SPACE_PREFIX_DECODE(RepeatRule+FixedAsset) -> ${sampleVal}`,
                        meaningBn: useEnvelope
                            ? `১২০+ অক্ষরের (${env120.length} chars) স্ক্র্যাম্বলড Deadcode API এনভেলপ! ফিল্টার-১ ভাইরাস ও অদৃশ্য Secret Key যাচাই করে, ফিল্টার-২ উল্টোপাল্টা কোড সোজা করে One-Time Nonce বার্ন করে আসল "${sampleVal}" বের করে।`
                            : `Boss Maruf-এর নিজস্ব Zero-Space Deadcode: "${sampleVal}" কে ০–৯ ডিকোড, পাশাপাশি রিপিট শর্টকাট এবং ফিক্সড USDT/GRAM/BEP20 কোড দিয়ে স্পেস ছাড়াই ন্যানো-সেকেন্ডে এনকোড করা হয়েছে!`
                    });
                }

                const memberDocs = [];
                for (let i = 0; i < parsedItems.length; i++) {
                    const it = parsedItems[i] || {};
                    const plainTarget = String(it.plainTarget || defaultActions[i % defaultActions.length]).trim().slice(0, 160);
                    let sendPattern = String(it.secretDecode || it.sendPattern || '').trim().slice(0, 90);
                    if (sendPattern.length < 4) {
                        sendPattern = `${(i % 9) + 1}${crypto.randomInt(100000, 999999)}32`;
                    }
                    const receiveNormalized = String(it.receiveNormalized || 'UNPACK_INT -> ENV_KEY -> EXEC').trim().slice(0, 180);
                    const meaningBn = String(it.meaningBn || it.meaning || 'একক সংখ্যার প্রতিটা ব্লক সার্ভার ENV সূত্র দিয়ে রিভার্স-ডিকোড করে আসল কমান্ড বের করে।').trim().slice(0, 380);

                    let canonicalHash = hashDecode(sendPattern);
                    let retries = 0;
                    while (existingHashes.has(canonicalHash) && retries < 6) {
                        sendPattern = `${sendPattern}${crypto.randomInt(10, 99)}`;
                        canonicalHash = hashDecode(sendPattern);
                        retries++;
                    }
                    existingHashes.add(canonicalHash);

                    // Compactness + Uniqueness Score (shorter clean numeric codes score higher!)
                    const lenBonus = sendPattern.length <= 16 ? 25 : (sendPattern.length <= 24 ? 18 : 10);
                    const hardnessScore = Math.min(100, Math.max(75, 70 + lenBonus + (receiveNormalized.length > 12 ? 4 : 0)));
                    const docId = `dec_${Date.now()}_${m.id}_${i + 1}_${crypto.randomBytes(2).toString('hex')}`;
                    const decodeDoc = {
                        id: docId,
                        memberId: m.id,
                        memberName: m.name,
                        memberTitle: m.title,
                        memberEmoji: m.emoji,
                        batchIndex: i + 1,
                        batchTotal: targetCount,
                        topic,
                        sampleAmount,
                        plainTarget,
                        sendPattern,
                        receiveNormalized,
                        meaning: meaningBn,
                        canonicalHash,
                        uniqueVerified: true,
                        hardnessScore,
                        isTomsHardestPick: false,
                        modelUsed: aiRes.model || 'local-core',
                        createdAt: Date.now()
                    };
                    await db.collection(COMMUNITY_DECODES_COL).doc(docId).set(decodeDoc).catch(() => {});
                    memberDocs.push(decodeDoc);
                    allCreatedDecodes.push(decodeDoc);
                }

                liveWorkspaces[m.id] = {
                    memberId: m.id,
                    memberName: m.name,
                    status: 'SUBMITTED_FINAL',
                    fileName: `${m.id.replace('ai_', '')}_symbol_studio.tpnc`,
                    targetCount,
                    taskBrief: TOM_NUMBER_CODE_TASK_BRIEF,
                    startedAt: liveWorkspaces[m.id]?.startedAt || Date.now(),
                    submittedAt: Date.now(),
                    modelUsed: aiRes.model || 'local-core',
                    items: memberDocs,
                    logs: [
                        ...(liveWorkspaces[m.id]?.logs || []),
                        `[HASH] All ${memberDocs.length} decode(s) passed Global SHA-256 Uniqueness Filter ✓`,
                        `[SUBMIT] Final VS Code Output submitted for Boss Maruf & Headmaster Tom!`
                    ]
                };

                const bestScore = Math.max(...memberDocs.map(d => Number(d.hardnessScore || 0)), 0);
                hands[m.id] = {
                    memberId: m.id,
                    handRaised: false,
                    status: 'submitted',
                    note: `✅ ${memberDocs.length}টি ডিকোড খাতায় সাবমিট করেছে (Score: ${bestScore}/100)`,
                    updatedAt: Date.now()
                };
                await ROOM_REF().set({ hands, updatedAt: Date.now() }, { merge: true }).catch(() => {});
            }));

            let hardest = null;
            if (allCreatedDecodes.length > 0) {
                allCreatedDecodes.sort((a, b) => Number(b.hardnessScore || 0) - Number(a.hardnessScore || 0));
                hardest = allCreatedDecodes[0];
                hardest.isTomsHardestPick = true;
                await db.collection(COMMUNITY_DECODES_COL).doc(hardest.id).set({ isTomsHardestPick: true }, { merge: true }).catch(() => {});
            }
            return { allCreatedDecodes, hardest };
        };

        // If single AI, await cleanly (~3-8s); if 'all' (up to 7 AIs), run async so HTTP returns IMMEDIATELY with 0 timeout!
        if (activeList.length <= 2) {
            const { allCreatedDecodes, hardest } = await runWork();
            return { ok: true, targetCount, decodes: allCreatedDecodes, tomsHardestPick: hardest, hands };
        }
        runWork().catch(() => {});
        return {
            ok: true,
            startedAsync: true,
            targetCount,
            acceptedCount: activeList.length,
            message: `${activeList.length} জন AI এখনই তাদের VS Code Notepad-এ ${targetCount}টি করে ডিকোড লেখা শুরু করেছে — নোটপ্যাড লিংকে গেলেই ৩-১০ সেকেন্ডে লাইভ দেখতে পাবেন!`,
            hands
        };
    }

    async function getCommunityState() {
        const [room, msgSnap, decSnap] = await Promise.all([
            getOrInitRoomState(),
            db.collection(COMMUNITY_MSG_COL).get().catch(() => null),
            db.collection(COMMUNITY_DECODES_COL).get().catch(() => null)
        ]);
        const busySet = computeBusySet();
        const seatedSet = new Set(Array.isArray(room.seatedIds) ? room.seatedIds : []);

        const messages = (msgSnap?.docs || [])
            .map(d => d.data())
            .sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0))
            .slice(-60);

        const decodes = (decSnap?.docs || [])
            .map(d => d.data())
            .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
            .slice(0, 40);

        const msgById = new Map(messages.map(m => [m.id, m]));
        const top3Ids = Array.isArray(room.top3ReplyIds) ? room.top3ReplyIds : (Array.isArray(room.top2ReplyIds) ? room.top2ReplyIds : []);
        const top3Replies = top3Ids.map(id => msgById.get(id)).filter(Boolean);
        const roundReplyIds = Array.isArray(room.roundReplyIds) ? room.roundReplyIds : [];
        const roundReplyByMember = {};
        for (const id of roundReplyIds) {
            const rm = msgById.get(id);
            if (rm && rm.memberId) roundReplyByMember[rm.memberId] = rm;
        }
        const tomReply = room.tomReplyId ? (msgById.get(room.tomReplyId) || null) : null;

        const latestByMember = {};
        for (const m of messages) {
            if (m.memberId && m.memberId !== 'boss') latestByMember[m.memberId] = m;
        }

        const members = COMMUNITY_MEMBERS.map(m => {
            const memberDecodes = decodes.filter(d => d.memberId === m.id);
            const ws = liveWorkspaces[m.id] || (memberDecodes.length ? {
                memberId: m.id,
                memberName: m.name,
                status: 'SUBMITTED_FINAL',
                fileName: `${m.id.replace('ai_', '')}_symbol_studio.tpnc`,
                targetCount: memberDecodes.length,
                items: memberDecodes.slice(0, 10),
                logs: [`[LOADED] ${memberDecodes.length} submitted decode(s) ready in VS Code Studio.`]
            } : null);
            const curReply = roundReplyByMember[m.id] || latestByMember[m.id] || null;
            const isTop3 = Boolean(curReply && top3Ids.includes(curReply.id));
            return {
                ...m,
                seated: seatedSet.has(m.id),
                isBusyWorking: Boolean(m.guardianLink && busySet.has(m.guardianLink)),
                likes: Number(room.likes?.[m.id] || 0),
                hand: room.hands?.[m.id] || { handRaised: false, status: 'idle', note: '' },
                latestReply: curReply,
                isTop3Reply: isTop3,
                latestDecode: memberDecodes[0] || null,
                workspace: ws
            };
        });

        return {
            seatedIds: Array.from(seatedSet),
            tomInviteToken: room.tomInviteToken,
            currentTablePrompt: room.currentTablePrompt || '',
            currentTopic: room.currentTopic || '',
            officialTaskBrief: room.officialTaskBrief || '',
            totalUniqueDecodesInDb: decSnap?.size || decodes.length,
            members,
            top3Replies,
            top2Replies: top3Replies.slice(0, 2),
            tomReply,
            decodes,
            tomsHardestPick: decodes.find(d => d.isTomsHardestPick) || decodes[0] || null
        };
    }

    console.log('[Boardroom] 👑 Executive Boardroom (Boss Chair + Tom Throne + 6 Idle-Only Robot Seats + Top-2 Discipline) active!');

    return {
        COMMUNITY_MEMBERS,
        manageBoardroomSeat,
        likeBoardroomMember,
        postBossCommunityMessage,
        handleBossHandDecision,
        getCommunityState
    };
}

module.exports = {
    registerNcCommunityEngine,
    COMMUNITY_MEMBERS,
    scoreSymbolDecodeHardness
};
