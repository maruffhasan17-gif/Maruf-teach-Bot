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

async function callCompat(endpoint, apiKey, model, prompt, extraHeaders = {}, timeoutMs = 9500) {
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
                max_tokens: 240,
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

function registerNcCommunityEngine({ db, ncIntel, getBusyGuardianIds = null }) {
    const ROOM_REF = () => db.collection('settings').doc(COMMUNITY_ROOM_DOC);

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

    async function askMemberModel(member, prompt) {
        const or1 = String(process.env.OPENROUTER_API_KEY_1 || process.env.OPENROUTER_API_KEY_2 || '').trim();
        const or4 = String(process.env.OPENROUTER_API_KEY_4 || process.env.OPENROUTER_API_KEY_5 || or1).trim();
        const or7 = String(process.env.OPENROUTER_API_KEY_7 || process.env.OPENROUTER_API_KEY_8 || or1).trim();
        const groq1 = String(process.env.GROQ_API_KEY_1 || process.env.GROQ_API_KEY_2 || '').trim();
        const cer1 = String(process.env.CEREBRAS_API_KEY_1 || '').trim();

        if (member.provider === 'openrouter_attack' && or1) {
            for (const m of ['nvidia/nemotron-3-ultra-550b-a55b:free', 'google/gemma-4-31b-it:free', 'openrouter/free']) {
                const r = await callCompat('https://openrouter.ai/api/v1/chat/completions', or1, m, prompt, { 'HTTP-Referer': 'https://trustpay-bot.com', 'X-Title': 'TrustPay Boardroom' });
                if (r.ok) return r;
            }
        }
        if (member.provider === 'openrouter_fast' && or7) {
            for (const m of ['google/gemma-4-31b-it:free', 'nvidia/nemotron-3.5-lightning:free', 'openrouter/free']) {
                const r = await callCompat('https://openrouter.ai/api/v1/chat/completions', or7, m, prompt, { 'HTTP-Referer': 'https://trustpay-bot.com', 'X-Title': 'TrustPay Boardroom' });
                if (r.ok) return r;
            }
        }
        if (member.provider === 'openrouter_code' && or4) {
            for (const m of ['z-ai/glm-5.3:free', 'google/gemma-4-31b-it:free', 'openrouter/free']) {
                const r = await callCompat('https://openrouter.ai/api/v1/chat/completions', or4, m, prompt, { 'HTTP-Referer': 'https://trustpay-bot.com', 'X-Title': 'TrustPay Boardroom' });
                if (r.ok) return r;
            }
        }
        if (member.provider === 'groq' && groq1) {
            for (const m of ['openai/gpt-oss-120b', 'openai/gpt-oss-20b']) {
                const r = await callCompat('https://api.groq.com/openai/v1/chat/completions', groq1, m, prompt);
                if (r.ok) return r;
            }
        }
        if (member.provider === 'cerebras' && cer1) {
            for (const m of ['gpt-oss-120b', 'qwen-3.8-27b']) {
                const r = await callCompat('https://api.cerebras.ai/v1/chat/completions', cer1, m, prompt);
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

        // Run all seated AIs in parallel and measure exact response latency (ms) so TOP 2 fastest win Boss's Card Stage!
        const allReplies = await Promise.all(seatedMembers.map(async (m) => {
            const t0 = Date.now();
            const isTom = m.id === 'ai_tom';
            const prompt = isTom
                ? `You are "Tom", Boss Maruf's right-hand AI Assistant sitting on the Royal Side Throne right next to Boss Maruf at the TrustPay Boardroom Table. ` +
                  `Boss placed this prompt on the table: "${clean}". Reply concisely (2 sharp lines in Bengali/Banglish) backing Boss up, coordinating the seated robots politely so nobody shouts over each other (or Boss gets angry!), and guiding the Symbol Decode plan.`
                : `You are ${m.name} (${m.title}) sitting at Boss Maruf's Executive Boardroom Table. ` +
                  `STRICT DISCIPLINE: Do NOT shout or spam — Boss gets angry at noise! Only the TOP 2 fastest & sharpest replies will be shown on Boss's cards. ` +
                  `Boss placed this prompt on the table: "${clean}". Give ONE crisp, brilliant opinion/decode suggestion in 1-2 short Bengali/Banglish lines and politely raise your hand (🙋) if you want Boss's permission to write in your Decode Notepad!`;

            const aiRes = await askMemberModel(m, prompt);
            const latencyMs = Date.now() - t0;
            const fallback = isTom
                ? `জ্বি বস! আপনার কথা টেবিলে সেট করে দিয়েছি — সবাই শান্ত হয়ে উত্তর রেডি করেছে, সবচেয়ে দ্রুত ও সেরা টপ-২ রিপ্লাই আপনার সামনে কার্ডে দিলাম! 🧠👑`
                : `🙋 বস, ${m.name} প্রস্তুত! আপনার নির্দেশ নোট করেছি — আমাকে Accept করলেই আমার Decode খাতায় ইউনিক সিম্বল ডিকোড লিখে দেখাব!`;

            const text = (aiRes.ok && aiRes.text) ? aiRes.text.slice(0, 320) : fallback;
            const docId = `cm_${Date.now()}_${m.id}`;
            const msgDoc = {
                id: docId,
                memberId: m.id,
                memberName: m.name,
                headTag: m.headTag,
                title: m.title,
                emoji: m.emoji,
                accent: m.accent,
                modelUsed: aiRes.model || 'local',
                latencyMs,
                isTom,
                isTop2: false,
                text,
                createdAt: Date.now()
            };

            if (!isTom && inviteDecodeHands) {
                hands[m.id] = {
                    memberId: m.id,
                    handRaised: true,
                    status: 'hand_raised',
                    note: `🙋 বস, ডিকোড খাতায় অংশ নিতে চাই! (${latencyMs}ms)`,
                    updatedAt: Date.now()
                };
            }
            return msgDoc;
        }));

        // Separate Tom (Side Throne) from the Seated Robots -> Rank Robots by speed & pick ONLY TOP 2!
        const tomReply = allReplies.find(r => r.isTom) || null;
        const robotReplies = allReplies
            .filter(r => !r.isTom)
            .sort((a, b) => Number(a.latencyMs || 99999) - Number(b.latencyMs || 99999));

        const top2 = robotReplies.slice(0, 2);
        const top2Ids = top2.map(r => r.id);
        for (const r of allReplies) {
            r.isTop2 = top2Ids.includes(r.id);
            await db.collection(COMMUNITY_MSG_COL).doc(r.id).set(r).catch(() => {});
        }

        await ROOM_REF().set({
            currentTablePrompt: clean,
            currentTopic: clean.slice(0, 140),
            top2ReplyIds: top2Ids,
            tomReplyId: tomReply ? tomReply.id : '',
            hands,
            updatedAt: Date.now()
        }, { merge: true }).catch(() => {});

        return { ok: true, tomReply, top2Replies: top2, quietCount: Math.max(0, robotReplies.length - 2), hands };
    }

    // 4. Boss Accepts (✅) or Skips (❌) a Raised Hand -> Accepted AI Writes Globally Unique SHA-256 Symbol Decode in Notepad!
    async function handleBossHandDecision({ memberId = 'all', decision = 'accept', sampleAmount = '1000 USDT' } = {}) {
        const room = await getOrInitRoomState();
        const hands = { ...(room.hands || {}) };
        const seatedIds = Array.isArray(room.seatedIds) ? room.seatedIds : [];
        const topic = room.currentTopic || 'Symbol-Only Asymmetric Send-Amount Decode';

        if (decision === 'skip') {
            if (hands[memberId]) {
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

        const createdDecodes = await Promise.all(activeList.map(async (m) => {
            const entropyGlyphs = ['◈', '❖', '⟁', '⊕', '⊗', '⊙', '⟪', '⟫', '⟦', '⟧', '⟨', '⟩', '≈', '≡', '⧗', '⌬', '⍟', '⌘', '☍', '⟐'];
            const saltSym = Array.from({ length: 6 }, () => entropyGlyphs[crypto.randomInt(0, entropyGlyphs.length)]).join('');

            const prompt =
                `You are ${m.name} (${m.title}) accepted by Boss Maruf to write in your TrustPay Symbol-Only Decode Notepad.\n` +
                `TOPIC: "${topic}" | REQUEST: Send ${sampleAmount}\n` +
                `Create ONE 100% UNIQUE pure-symbol asymmetric decode (NO plain words like "send" or "usdt" inside the symbol string!) where outgoing send symbols look unreadable, and server auto-corrects/decodes it cleanly on receive.\n` +
                `Return ONLY compact valid JSON: {"sendPattern":"<pure symbols 16-42 chars>","receiveNormalized":"<how server auto-corrects on receive>","meaning":"<clear Bengali/English meaning for ${sampleAmount}>"}`;

            const aiRes = await askMemberModel(m, prompt);
            let sendPattern = `O}{${saltSym}}{@}{#}{%}{^}{${saltSym.slice(0, 3)}}O`;
            let receiveNormalized = `STRIP_DECOY(${saltSym.slice(0, 2)}) -> NORMALIZE -> AMOUNT(${sampleAmount})`;
            let meaning = `Send ${sampleAmount}: বাইরের O{}O ফ্রেম = খাম, ভেতরের সিম্বল = অ্যামাউন্ট ও রুট কোড; সার্ভার রিসিভ করার সময় ময়লা বাদ দিয়ে আসল মান বের করে।`;

            if (aiRes.ok && aiRes.text) {
                const match = aiRes.text.match(/\{[\s\S]*\}/);
                if (match) {
                    try {
                        const parsed = JSON.parse(match[0]);
                        if (parsed.sendPattern && String(parsed.sendPattern).trim().length >= 8) {
                            sendPattern = String(parsed.sendPattern).trim().slice(0, 90);
                        }
                        if (parsed.receiveNormalized) receiveNormalized = String(parsed.receiveNormalized).trim().slice(0, 140);
                        if (parsed.meaning) meaning = String(parsed.meaning).trim().slice(0, 240);
                    } catch (_) {}
                }
            }

            let canonicalHash = hashDecode(sendPattern);
            let retries = 0;
            while (existingHashes.has(canonicalHash) && retries < 5) {
                sendPattern += entropyGlyphs[crypto.randomInt(0, entropyGlyphs.length)] + entropyGlyphs[crypto.randomInt(0, entropyGlyphs.length)];
                canonicalHash = hashDecode(sendPattern);
                retries++;
            }
            existingHashes.add(canonicalHash);

            const hardnessScore = scoreSymbolDecodeHardness({ sendPattern, receiveRule: receiveNormalized, meaning });
            const docId = `dec_${Date.now()}_${m.id}_${crypto.randomBytes(2).toString('hex')}`;
            const decodeDoc = {
                id: docId,
                memberId: m.id,
                memberName: m.name,
                memberTitle: m.title,
                memberEmoji: m.emoji,
                topic,
                sampleAmount,
                sendPattern,
                receiveNormalized,
                meaning,
                canonicalHash,
                uniqueVerified: true,
                hardnessScore,
                isTomsHardestPick: false,
                modelUsed: aiRes.model || 'local-core',
                createdAt: Date.now()
            };
            await db.collection(COMMUNITY_DECODES_COL).doc(docId).set(decodeDoc).catch(() => {});

            hands[m.id] = {
                memberId: m.id,
                handRaised: false,
                status: 'submitted',
                note: `✅ খাতায় জমা দিয়েছে (Hardness: ${hardnessScore}/100)`,
                updatedAt: Date.now()
            };
            return decodeDoc;
        }));

        let hardest = null;
        if (createdDecodes.length > 0) {
            createdDecodes.sort((a, b) => Number(b.hardnessScore || 0) - Number(a.hardnessScore || 0));
            hardest = createdDecodes[0];
            hardest.isTomsHardestPick = true;
            await db.collection(COMMUNITY_DECODES_COL).doc(hardest.id).set({ isTomsHardestPick: true }, { merge: true }).catch(() => {});
        }

        await ROOM_REF().set({ hands, updatedAt: Date.now() }, { merge: true }).catch(() => {});
        return { ok: true, decodes: createdDecodes, tomsHardestPick: hardest, hands };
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
        const top2Replies = (Array.isArray(room.top2ReplyIds) ? room.top2ReplyIds : []).map(id => msgById.get(id)).filter(Boolean);
        const tomReply = room.tomReplyId ? (msgById.get(room.tomReplyId) || null) : null;

        const latestByMember = {};
        for (const m of messages) {
            if (m.memberId && m.memberId !== 'boss') latestByMember[m.memberId] = m;
        }

        const members = COMMUNITY_MEMBERS.map(m => ({
            ...m,
            seated: seatedSet.has(m.id),
            isBusyWorking: Boolean(m.guardianLink && busySet.has(m.guardianLink)),
            likes: Number(room.likes?.[m.id] || 0),
            hand: room.hands?.[m.id] || { handRaised: false, status: 'idle', note: '' },
            latestReply: latestByMember[m.id] || null,
            latestDecode: decodes.find(d => d.memberId === m.id) || null
        }));

        return {
            seatedIds: Array.from(seatedSet),
            tomInviteToken: room.tomInviteToken,
            currentTablePrompt: room.currentTablePrompt || '',
            currentTopic: room.currentTopic || '',
            totalUniqueDecodesInDb: decSnap?.size || decodes.length,
            members,
            top2Replies,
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
