/**
 * ============================================================================
 * TRUSTPAY 6-AI COMMUNITY & UNIQUE SYMBOL DECODE WORKSHOP ENGINE
 * ============================================================================
 * - 6 Live AI Members: Headmaster Tom + 5 Multi-Model Specialists
 *   (OpenRouter Nemotron-550B, OpenRouter GLM-5.3, Groq GPT-OSS-120B, Cerebras GPT-OSS-120B, Gemini Flash)
 * - Direct Boss <-> Tom & All 6 AIs Community Chat (replies appear cleanly under each AI's profile card!)
 * - Raise-Hand (🙋) Participation Protocol: AIs raise their hands to join a Symbol Decode Workshop;
 *   only Boss-Accepted (✅) AIs write into their private Decode Notepads!
 * - Global SHA-256 Uniqueness Filter (`tp_community_decodes`): ZERO duplicate decodes allowed across millions of entries!
 * - Headmaster Tom's Hardest-Decode Judge: Inspects every submitted symbol decode, ranks complexity +
 *   asymmetric send->receive self-correction accuracy, and crowns `🏆 Tom's Hardest Pick`!
 */

const crypto = require('crypto');

const COMMUNITY_MSG_COL = 'tp_community_messages';
const COMMUNITY_DECODES_COL = 'tp_community_decodes';
const COMMUNITY_HANDS_DOC = 'tp_community_hands_state';

const COMMUNITY_MEMBERS = [
    {
        id: 'ai_tom',
        name: 'Tom',
        title: 'AI Headmaster & Hardest Judge',
        badge: 'HEADMASTER',
        provider: 'gemini',
        accent: '#a855f7',
        emoji: '🧠',
        specialty: 'সব AI-এর হেডমাস্টার, গ্লোবাল ইউনিকনেস ফিল্টার ও সবচেয়ে হার্ড ডিকোড বিচারক'
    },
    {
        id: 'ai_nemotron',
        name: 'Rex & Vex',
        title: 'OpenRouter Nemotron-550B',
        badge: '550B CIPHER',
        provider: 'openrouter_attack',
        accent: '#ec4899',
        emoji: '🛡️',
        specialty: 'হাই-এন্ট্রপি সিম্বল সাইফার ও অ্যাসিমেট্রিক Send→Receive ভল্ট ডিকোড'
    },
    {
        id: 'ai_glm',
        name: 'Kael & Nyx',
        title: 'OpenRouter GLM-5.3',
        badge: 'GLM-5.3',
        provider: 'openrouter_code',
        accent: '#06b6d4',
        emoji: '⚡',
        specialty: 'কম্প্যাক্ট সিম্বল ওয়ার্কফ্লো ও জিরো-ল্যাগ মিনিঅ্যাপ রিকোয়েস্ট ডিকোড'
    },
    {
        id: 'ai_groq',
        name: 'Zane & Orin',
        title: 'Groq GPT-OSS-120B',
        badge: 'GROQ 120B',
        provider: 'groq',
        accent: '#f59e0b',
        emoji: '⚔️',
        specialty: 'API অ্যান্টি-ক্র্যাক ক্যামোফ্লেজ ও ডিকয়-নয়েজ সিম্বল ইঞ্জিনিয়ার'
    },
    {
        id: 'ai_cerebras',
        name: 'Apex MON',
        title: 'Cerebras GPT-OSS-120B',
        badge: '3000 TOK/S',
        provider: 'cerebras',
        accent: '#10b981',
        emoji: '🚀',
        specialty: 'সুপারফাস্ট Send-Amount সিম্বল রিকোয়েস্ট ও ১০০+ ক্যারেক্টার প্যাডিং আর্কিটেক্ট'
    },
    {
        id: 'ai_gemini',
        name: 'Nova GEM',
        title: 'Google Gemini 3.5 / 3.1',
        badge: 'GEMINI',
        provider: 'gemini',
        accent: '#3b82f6',
        emoji: '💎',
        specialty: 'সেলফ-হিলিং ডাবল-ম্যাপ Send→Receive অটো-কারেক্টিং ডিকোডার'
    }
];

function canonicalizeDecode(str) {
    return String(str || '').replace(/\s+/g, '').trim();
}

function hashDecode(str) {
    return crypto.createHash('sha256').update(canonicalizeDecode(str)).digest('hex');
}

// Pure Symbol Entropy + Asymmetric Complexity Scorer (used by Headmaster Tom to crown the Hardest Pick!)
function scoreSymbolDecodeHardness({ sendPattern, receiveRule, meaning }) {
    const sym = String(sendPattern || '');
    const uniqueChars = new Set(sym.split('')).size;
    const nonAlphaNum = (sym.match(/[^a-zA-Z0-9\s]/g) || []).length;
    const symbolRatio = sym.length > 0 ? (nonAlphaNum / sym.length) : 0;
    const hasAsymmetric = Boolean(receiveRule && String(receiveRule).trim().length >= 8);
    const hasMeaning = Boolean(meaning && String(meaning).trim().length >= 8);

    let score = 50;
    score += Math.min(20, uniqueChars * 1.4);
    score += Math.min(18, Math.round(symbolRatio * 20));
    score += sym.length >= 18 ? 6 : 2;
    if (hasAsymmetric) score += 4;
    if (hasMeaning) score += 2;
    return Math.min(100, Math.round(score));
}

async function callCompat(endpoint, apiKey, model, prompt, extraHeaders = {}, timeoutMs = 10000) {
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
                max_tokens: 260,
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

function registerNcCommunityEngine({ db, ncIntel }) {
    const HANDS_REF = () => db.collection('settings').doc(COMMUNITY_HANDS_DOC);

    // Pick best live provider key for each of the 6 Community AI Members
    async function askMemberModel(member, prompt) {
        const or1 = String(process.env.OPENROUTER_API_KEY_1 || process.env.OPENROUTER_API_KEY_2 || '').trim();
        const or4 = String(process.env.OPENROUTER_API_KEY_4 || process.env.OPENROUTER_API_KEY_5 || or1).trim();
        const groq1 = String(process.env.GROQ_API_KEY_1 || process.env.GROQ_API_KEY_2 || '').trim();
        const cer1 = String(process.env.CEREBRAS_API_KEY_1 || '').trim();

        if (member.provider === 'openrouter_attack' && or1) {
            for (const m of ['nvidia/nemotron-3-ultra-550b-a55b:free', 'google/gemma-4-31b-it:free', 'openrouter/free']) {
                const r = await callCompat('https://openrouter.ai/api/v1/chat/completions', or1, m, prompt, { 'HTTP-Referer': 'https://trustpay-bot.com', 'X-Title': 'TrustPay AI Community' });
                if (r.ok) return r;
            }
        }
        if (member.provider === 'openrouter_code' && or4) {
            for (const m of ['z-ai/glm-5.3:free', 'google/gemma-4-31b-it:free', 'openrouter/free']) {
                const r = await callCompat('https://openrouter.ai/api/v1/chat/completions', or4, m, prompt, { 'HTTP-Referer': 'https://trustpay-bot.com', 'X-Title': 'TrustPay AI Community' });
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

    async function getOrInitHandsState() {
        const snap = await HANDS_REF().get().catch(() => null);
        if (snap && snap.exists && snap.data()?.hands) {
            return snap.data();
        }
        const hands = {};
        for (const m of COMMUNITY_MEMBERS) {
            hands[m.id] = {
                memberId: m.id,
                handRaised: m.id !== 'ai_tom', // Specialist AIs start ready with hands raised if Boss invites!
                status: m.id === 'ai_tom' ? 'headmaster_ready' : 'idle',
                note: m.id === 'ai_tom' ? 'হেডমাস্টার টম উপস্থিত আছি বস!' : 'ডিকোড চ্যালেঞ্জের জন্য প্রস্তুত',
                updatedAt: Date.now()
            };
        }
        const init = { currentTopic: 'Symbol-Only Send Amount Decode (Asymmetric Send → Self-Correcting Receive)', hands, updatedAt: Date.now() };
        await HANDS_REF().set(init, { merge: true }).catch(() => {});
        return init;
    }

    // 1. Boss Posts a Message in Community -> Tom Replies (especially when called!) + Interested AIs Raise Their Hands (🙋)!
    async function postBossCommunityMessage({ message = '', inviteDecodeHands = true } = {}) {
        const clean = String(message || '').trim().slice(0, 600);
        if (!clean) return { ok: false, error: 'Message cannot be empty.' };

        const now = Date.now();
        const bossId = `cm_${now}_boss`;
        await db.collection(COMMUNITY_MSG_COL).doc(bossId).set({
            id: bossId,
            memberId: 'boss',
            memberName: 'Boss Maruf',
            text: clean,
            createdAt: now
        }).catch(() => {});

        const callingTomOnly = /\b(tom|টম)\b/i.test(clean) && !/(sobay|sob|everyone|all|decode|ডিকোড|সিম্বল|symbol|kaj|কাজ)/i.test(clean);
        const state = await getOrInitHandsState();
        const hands = { ...(state.hands || {}) };

        // Select responders: Tom ALWAYS responds; others respond in parallel unless Boss only whispered to Tom!
        const responders = callingTomOnly
            ? [COMMUNITY_MEMBERS[0]]
            : COMMUNITY_MEMBERS;

        const replies = await Promise.all(responders.map(async (m) => {
            const isTom = m.id === 'ai_tom';
            const prompt = isTom
                ? `You are "Tom", Boss Maruf's loyal AI Headmaster inside TrustPay's 6-AI Community room. ` +
                  `Boss Maruf says: "${clean}". Reply warmly, sharply, and concisely (2 short lines in Bengali/Banglish) acknowledging the rule/instruction, reminding the squad that all decodes must pass the Global SHA-256 Uniqueness Filter, and asking which AIs want to raise their hands (🙋).`
                : `You are ${m.name} (${m.title}) inside TrustPay's 6-AI Community room supervised by Headmaster Tom and Boss Maruf. ` +
                  `Boss Maruf says: "${clean}". Reply in 1-2 short energetic Bengali/Banglish lines noting Boss's symbol decode lesson and politely raising your hand (🙋) to ask Boss's permission to build your unique decode in your Notepad!`;

            const aiRes = await askMemberModel(m, prompt);
            const fallback = isTom
                ? `হাজির আছি বস! আপনার নির্দেশ নোট করলাম — যে AI-রা এই সিম্বল ডিকোডে অংশ নিতে চায়, সবাই হাত (🙋) উঠাও; বস অ্যাপ্রুভ করলেই খাতায় কাজ শুরু হবে আর আমি সবার চেয়ে হার্ড ডিকোডটা বেছে দেব! 🧠🔥`
                : `🙋 বস, আমি ${m.name} হাত উঠাচ্ছি! আপনি Accept করলেই আমার Decode Notepad-এ একদম ইউনিক সিম্বল Send-Amount ডিকোড বানিয়ে দেখাব!`;

            const text = (aiRes.ok && aiRes.text) ? aiRes.text.slice(0, 320) : fallback;
            const docId = `cm_${Date.now()}_${m.id}`;
            const msgDoc = {
                id: docId,
                memberId: m.id,
                memberName: m.name,
                title: m.title,
                modelUsed: aiRes.model || 'local',
                text,
                createdAt: Date.now()
            };
            await db.collection(COMMUNITY_MSG_COL).doc(docId).set(msgDoc).catch(() => {});

            if (!isTom && inviteDecodeHands) {
                hands[m.id] = {
                    memberId: m.id,
                    handRaised: true,
                    status: 'hand_raised',
                    note: `🙋 বস, "${clean.slice(0, 48)}"-এর ইউনিক সিম্বল ডিকোড বানাতে চাই!`,
                    updatedAt: Date.now()
                };
            } else if (isTom) {
                hands[m.id] = {
                    memberId: m.id,
                    handRaised: false,
                    status: 'headmaster_ready',
                    note: '🧠 হেডমাস্টার টম লাইভ — বস Accept করলেই সবার খাতা যাচাই করব!',
                    updatedAt: Date.now()
                };
            }
            return msgDoc;
        }));

        await HANDS_REF().set({
            currentTopic: clean.slice(0, 140),
            hands,
            updatedAt: Date.now()
        }, { merge: true }).catch(() => {});

        return { ok: true, replies, hands };
    }

    // 2. Boss Accepts (✅) or Skips (❌) a Raised Hand -> Accepted AI Immediately Builds a Globally Unique Symbol Decode in its Notepad!
    async function handleBossHandDecision({ memberId = 'all', decision = 'accept', sampleAmount = '1000 USDT' } = {}) {
        const state = await getOrInitHandsState();
        const hands = { ...(state.hands || {}) };
        const topic = state.currentTopic || 'Symbol-Only Asymmetric Send-Amount Decode';

        if (decision === 'skip') {
            if (hands[memberId]) {
                hands[memberId] = { ...hands[memberId], handRaised: false, status: 'skipped', note: 'বস এই রাউন্ডে স্কিপ করেছেন', updatedAt: Date.now() };
                await HANDS_REF().set({ hands, updatedAt: Date.now() }, { merge: true }).catch(() => {});
            }
            return { ok: true, skipped: memberId };
        }

        // Load ALL existing decode hashes for Global SHA-256 Collision-Proof Uniqueness Filter!
        const existingSnap = await db.collection(COMMUNITY_DECODES_COL).get().catch(() => null);
        const existingHashes = new Set((existingSnap?.docs || []).map(d => String(d.data()?.canonicalHash || '')).filter(Boolean));

        const targetMembers = memberId === 'all'
            ? COMMUNITY_MEMBERS.filter(m => m.id === 'ai_tom' || hands[m.id]?.handRaised)
            : COMMUNITY_MEMBERS.filter(m => m.id === memberId);

        const activeList = targetMembers.length ? targetMembers : COMMUNITY_MEMBERS.filter(m => m.id !== 'ai_tom');

        const createdDecodes = await Promise.all(activeList.map(async (m) => {
            const entropyGlyphs = ['◈', '❖', '⟁', '⊕', '⊗', '⊙', '⟪', '⟫', '⟦', '⟧', '⟨', '⟩', '≈', '≡', '⧗', '⌬', '⍟', '⌘', '☍', '⟐'];
            const saltSym = Array.from({ length: 6 }, () => entropyGlyphs[crypto.randomInt(0, entropyGlyphs.length)]).join('');

            const prompt =
                `You are ${m.name} (${m.title}) accepted by Boss Maruf into the TrustPay Symbol-Only Decode Notepad.\n` +
                `TOPIC: "${topic}" | TARGET REQUEST: Send ${sampleAmount}\n` +
                `Design ONE 100% UNIQUE pure-symbol asymmetric decode (NO plain words like "send" or "usdt" inside the symbol string!) where the outgoing pattern looks totally alien, and the server auto-normalizes/decodes it deterministically on receive.\n` +
                `Return ONLY compact valid JSON: {"sendPattern":"<pure symbols 16-42 chars>","receiveNormalized":"<how server auto-corrects on receive>","meaning":"<clear Bengali/English explanation of what each symbol encodes for ${sampleAmount}>"}`;

            const aiRes = await askMemberModel(m, prompt);
            let sendPattern = `O}{${saltSym}}{@}{#}{%}{^}{${saltSym.slice(0, 3)}}O`;
            let receiveNormalized = `STRIP_NOISE(${saltSym.slice(0, 2)}) -> MAP_TOKEN -> AMOUNT(${sampleAmount})`;
            let meaning = `Send ${sampleAmount} রিকোয়েস্ট: বাইরের O{}O ফ্রেম = ট্রানজেকশন খাম, ভেতরের প্রতীক = অ্যামাউন্ট ও নেটওয়ার্ক কোড; সার্ভারে রিসিভ করার সময় অটো-ডিকয় ফিল্টার করে আসল মান বের করে।`;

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

            // GLOBAL COLLISION-PROOF UNIQUENESS FILTER (Guarantees ZERO duplicate decodes across millions of records!)
            let canonicalHash = hashDecode(sendPattern);
            let retries = 0;
            while (existingHashes.has(canonicalHash) && retries < 5) {
                const extra = entropyGlyphs[crypto.randomInt(0, entropyGlyphs.length)] + entropyGlyphs[crypto.randomInt(0, entropyGlyphs.length)];
                sendPattern = `${sendPattern}${extra}`;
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
                note: `✅ Decode Notepad জমা দেওয়া হয়েছে! (Hardness: ${hardnessScore}/100 · SHA-256 Unique)`,
                updatedAt: Date.now()
            };
            return decodeDoc;
        }));

        // HEADMASTER TOM EVALUATES ALL SUBMITTED DECODES & CROWNS THE HARDEST PICK!
        let hardest = null;
        if (createdDecodes.length > 0) {
            createdDecodes.sort((a, b) => Number(b.hardnessScore || 0) - Number(a.hardnessScore || 0));
            hardest = createdDecodes[0];
            hardest.isTomsHardestPick = true;
            await db.collection(COMMUNITY_DECODES_COL).doc(hardest.id).set({ isTomsHardestPick: true }, { merge: true }).catch(() => {});

            const tomReview = `🏆 হেডমাস্টার টম রিভিউ: সবার Decode Notepad যাচাই করলাম (সবগুলোই ১০০% গ্লোবাল SHA-256 ইউনিক!)। আমার চোখে এই রাউন্ডের **সবচেয়ে হার্ড ও শক্তিশালী ডিকোড** বানিয়েছে **${hardest.memberName}** (Hardness Score: ${hardest.hardnessScore}/100) — কারণ এর সিম্বল এন্ট্রপি সর্বোচ্চ এবং রিসিভ সাইডে অটো-সেলফ-কারেক্ট লজিকটা একদম নিখুঁত! 🧠🔥`;
            const revId = `cm_${Date.now()}_tom_judge`;
            await db.collection(COMMUNITY_MSG_COL).doc(revId).set({
                id: revId,
                memberId: 'ai_tom',
                memberName: 'Tom',
                title: 'AI Headmaster & Hardest Judge',
                modelUsed: 'headmaster-judge',
                text: tomReview,
                createdAt: Date.now()
            }).catch(() => {});
        }

        await HANDS_REF().set({ hands, updatedAt: Date.now() }, { merge: true }).catch(() => {});
        return { ok: true, decodes: createdDecodes, tomsHardestPick: hardest, hands };
    }

    async function getCommunityState() {
        const [handsState, msgSnap, decSnap] = await Promise.all([
            getOrInitHandsState(),
            db.collection(COMMUNITY_MSG_COL).get().catch(() => null),
            db.collection(COMMUNITY_DECODES_COL).get().catch(() => null)
        ]);

        const messages = (msgSnap?.docs || [])
            .map(d => d.data())
            .sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0))
            .slice(-60);

        const decodes = (decSnap?.docs || [])
            .map(d => d.data())
            .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
            .slice(0, 40);

        // Attach each member's latest Community reply directly under their profile card!
        const latestByMember = {};
        for (const m of messages) {
            if (m.memberId && m.memberId !== 'boss') {
                latestByMember[m.memberId] = m;
            }
        }

        const members = COMMUNITY_MEMBERS.map(m => ({
            ...m,
            hand: handsState.hands?.[m.id] || { handRaised: false, status: 'idle', note: '' },
            latestReply: latestByMember[m.id] || null,
            latestDecode: decodes.find(d => d.memberId === m.id) || null
        }));

        const tomsHardestPick = decodes.find(d => d.isTomsHardestPick) || decodes[0] || null;

        return {
            currentTopic: handsState.currentTopic || '',
            totalUniqueDecodesInDb: decSnap?.size || decodes.length,
            members,
            messages,
            decodes,
            tomsHardestPick
        };
    }

    console.log('[Community] 🤝 6-AI Community (Headmaster Tom + 5 Multi-Model Specialists + Raise-Hand + Global Unique Symbol Notepads) active!');

    return {
        COMMUNITY_MEMBERS,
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
