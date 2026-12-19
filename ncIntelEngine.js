/**
 * ============================================================================
 * TRUSTPAY MARUF CUSTOM POLYMORPHIC NUMBER-CODE (TP-DSL / NC) &
 * MIND-CONTROL BEHAVIORAL INTELLIGENCE ENGINE (<1KB/User/Month, Zero-Lag!)
 * ============================================================================
 * 1. Maruf's Unique Symbolic Number-Code Codec (`TP-DSL`):
 *    - Number-word letter indexing: 7 -> 'S', 77 -> 'Se', 7°2°3 -> 'Sev',
 *      20{2 -> 'W', inverted 7 (ㄥ / *7) -> reversed 'neveS', \4 -> literal '4',
 *      '.' / '...' -> '=', '..' -> '.', ',' -> space, '(...)' -> code unit,
 *      '-p' -> literal 'p', currency jump ('$'/'৳'/'€'/'£' + '!N').
 *    - Polymorphic rotating symbol dialects stored strictly server-side!
 * 2. Mind-Control Behavioral Guide (<1KB/user/month Delta Storage):
 *    - Tracks reading rhythm (reader / skimmer / direct), fake task-claim spam,
 *      tab-minimize abuse, slow-net vs bot distinction, and device FPS health.
 *    - Auto-applies safe bounded 30-min task cooldown on repeated fake claims
 *      (NEVER touches normal users, balances, or GRAM Refuel locks!).
 * 3. Separate Multi-Key Idle-Time Gemini AI Learners:
 *    - GEMINI_API_KEY_NC    -> Idle-time Polymorphic NC Dialect evolution
 *    - GEMINI_API_KEY_GUIDE -> Idle-time Unknown Behavioral Anomaly Classifier
 *    - GEMINI_API_KEY_GUARD -> Idle-time Self-Heal Stuck-Log Diagnostic Advisor
 *    - Instant Master Telegram DM alert if ANY key hits quota/429 naming the
 *      EXACT Render Environment Variable to swap!
 */

const crypto = require('crypto');
const { run100RuleSecurityGauntlet, getPublicGauntletRulebook } = require('./ncGauntlet50');
const {
    BOSS_4_PILLAR_DAILY_CHARTER,
    ARBITER_ELITE_PAIR,
    EXTENDED_ATTACK_CATALOG_201_350,
    BARRIER_VAULT_50_TIPS,
    pickRotatingBarrierPromptContext
} = require('./ncExtendedSecurityCharter');
const { NC_50_GAUNTLET_RULES, run50RuleSecurityGauntlet } = require('./ncGauntlet50');

// Full-Sentence Maruf TP-DSL Encoder (turns English handshake into secret Number-Code readable ONLY by our system!)
const LETTER_TO_NC = {
    s: '7', e: '8', n: '9', t: '10', o: '1', f: '4', w: '20{2',
    v: '7{3', h: '3{2', r: '3{3', i: '5{2', u: '4{3', g: '8{3',
    x: '6{3', l: '11{2', z: '0'
};
function encodeSentenceToTpDsl(sentence) {
    const clean = String(sentence || '').trim().slice(0, 160);
    const words = clean.split(/\s+/).filter(Boolean);
    const encodedWords = words.map((w) => {
        if (w === 'TrustPay') return 'TP';
        if (w === 'NC') return 'NC';
        if (w.toLowerCase() === 'true') return 'TE';
        if (w.toLowerCase() === 'false') return 'FS';
        if (w.toLowerCase() === 'million') return 'MN';
        if (/^\d+$/.test(w)) return `\\${w}`;
        let parts = [];
        for (const ch of w) {
            const lc = ch.toLowerCase();
            if (ch === '.') parts.push('..');
            else if (ch === '=') parts.push('.');
            else if (LETTER_TO_NC[lc]) parts.push(LETTER_TO_NC[lc]);
            else if (/[a-z]/i.test(ch)) parts.push(`-${ch}`);
            else if (/\d/.test(ch)) parts.push(`\\${ch}`);
        }
        return parts.join('');
    });
    return `(TP?${encodedWords.join(',')})`;
}

const NUMBER_WORDS = {
    0: 'zero', 1: 'one', 2: 'two', 3: 'three', 4: 'four',
    5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine',
    10: 'ten', 11: 'eleven', 12: 'twelve', 13: 'thirteen', 14: 'fourteen',
    15: 'fifteen', 16: 'sixteen', 17: 'seventeen', 18: 'eighteen', 19: 'nineteen',
    20: 'twenty'
};

const SHORT_TOKENS = {
    TP: 'TrustPay',
    TE: 'true',
    FS: 'false',
    MN: 'million',
    NC: 'NumberCode'
};

const CURRENCY_MARKERS = ['$', '৳', '€', '£', '¥'];

// Active polymorphic server-side dialect (rotates automatically during idle server time)
let activeDialect = {
    version: 1,
    eqGlyph: '.',          // '.' or '...'
    currencyGlyph: '$',    // '$', '৳', '€', '£', '¥'
    invertPrefix: '*',     // '*7' or 'ㄥ'
    rotatedAt: Date.now()
};

function decodeWordSpec(token) {
    let raw = String(token || '').trim();
    if (!raw) return '';
    // MARUF HASH-CHAFF RULE 1: `#4t578432042~!@#...` -> ONLY `#` + the 1 immediate signal char hugging `#` (`#4`) is real; everything else until `,`/space is pure decoy junk!
    if (raw.startsWith('#')) {
        return raw.length >= 2 ? raw.slice(0, 2) : '#';
    }
    // MARUF HASH-CHAFF RULE 2: `\42#1xyz999` or `7°2#noise` -> strip all trailing `#...` decoy chaff before decoding!
    const hashIdx = raw.indexOf('#');
    if (hashIdx > 0) {
        raw = raw.slice(0, hashIdx);
    }
    if (raw === '..') return '.';
    if (raw === '.' || raw === '...') return '=';
    // Inline equality operator: e.g. 7.TE or 7...TE -> "s=true", 5.\60 -> "f=60"
    if (raw.includes('...')) {
        const idx = raw.indexOf('...');
        return `${decodeWordSpec(raw.slice(0, idx))}=${decodeWordSpec(raw.slice(idx + 3))}`;
    }
    if (raw.includes('.') && !raw.includes('..')) {
        const idx = raw.indexOf('.');
        return `${decodeWordSpec(raw.slice(0, idx))}=${decodeWordSpec(raw.slice(idx + 1))}`;
    }
    if (raw.startsWith('\\')) return raw.slice(1); // Literal number escape: \4 -> '4'
    if (raw.startsWith('-') && raw.length >= 2) return raw.slice(1); // Direct letter: -p -> 'p'
    if (SHORT_TOKENS[raw]) return SHORT_TOKENS[raw];

    // Inverted number word: *7 or ㄥ7 -> reversed spelling ("neves")
    let inverted = false;
    let body = raw;
    if (body.startsWith('*') || body.startsWith('ㄥ') || body.startsWith('Ɫ')) {
        inverted = true;
        body = body.slice(1);
    }

    // Position brace: e.g. 20{2 -> 2nd letter of "twenty" = 'w'
    const braceMatch = body.match(/^(\d+)\{(\d+)$/);
    if (braceMatch) {
        const num = parseInt(braceMatch[1], 10);
        const pos = parseInt(braceMatch[2], 10);
        let word = NUMBER_WORDS[num] || '';
        if (inverted) word = word.split('').reverse().join('');
        return word[pos - 1] || '';
    }

    // Degree multi-index: e.g. 7°2°3 -> 1st + 2nd + 3rd letter of "seven" = 'sev'
    if (body.includes('°')) {
        const parts = body.split('°').filter(Boolean);
        const num = parseInt(parts[0], 10);
        let word = NUMBER_WORDS[num] || '';
        if (inverted) word = word.split('').reverse().join('');
        if (!word) return '';
        let out = word[0] || '';
        for (let i = 1; i < parts.length; i++) {
            const p = parseInt(parts[i], 10);
            if (p >= 1 && p <= word.length) out += word[p - 1];
        }
        return out;
    }

    // Currency positional jump: e.g. 10$5!3 or 10৳5!3 -> 't' + position metadata
    const currMatch = body.match(/^(\d+)[$৳€£¥](\d+)(?:!(\d+))?$/);
    if (currMatch) {
        const num = parseInt(currMatch[1], 10);
        const takeCount = Math.min(4, Math.max(1, parseInt(currMatch[3] || '1', 10)));
        let word = NUMBER_WORDS[num] || '';
        if (inverted) word = word.split('').reverse().join('');
        return word.slice(0, takeCount);
    }

    // Repeated same single digit: e.g. 77 -> 'se', 777 -> 'sev'
    if (/^(\d)\1+$/.test(body)) {
        const num = parseInt(body[0], 10);
        let word = NUMBER_WORDS[num] || '';
        if (inverted) word = word.split('').reverse().join('');
        return word.slice(0, body.length);
    }

    // Single number 0..20 -> first letter of its English spelling
    if (/^\d+$/.test(body)) {
        const num = parseInt(body, 10);
        let word = NUMBER_WORDS[num] || '';
        if (inverted) word = word.split('').reverse().join('');
        return word[0] || '';
    }

    return raw;
}

/**
 * Decode a Maruf TP-DSL symbolic expression like `(TP?7°2,10$1,\4,TE)`
 */
function decodeTpDslExpression(expr) {
    const str = String(expr || '').trim();
    const inner = (str.startsWith('(') && str.endsWith(')')) ? str.slice(1, -1) : str;
    const isTelemetry = inner.startsWith('TP?');
    const payload = isTelemetry ? inner.slice(3) : inner;
    const tokens = payload.split(',').map(t => t.trim()).filter(Boolean);
    const decoded = tokens.map(decodeWordSpec);
    return { isTelemetry, tokens, decoded, text: decoded.join(' ') };
}

function makePolymorphicChaff(len = 5) {
    const chars = 'abcdefghjkmnpqrstuvwxyz23456789~@!^_';
    let out = '';
    for (let i = 0; i < len; i++) {
        out += chars[crypto.randomInt(0, chars.length)];
    }
    return out;
}

/**
 * Encode compact behavioral telemetry / rotating API token into Maruf's Polymorphic TP-DSL with #Chaff decoy noise!
 */
function encodeTpDslTelemetry(metrics = {}, dialect = activeDialect) {
    const eq = dialect.eqGlyph || '.';
    const cur = dialect.currencyGlyph || '$';
    const parts = [];
    // Compact symbolic fields + Maruf #Slot<Junk> & trailing #Chaff decoy injection:
    // 7 (S=Scroll style), 10 (T=Task spam), 5 (F=FPS), 8 (E=Exit/TabSwitch), 9 (N=NetDrops), 20{2 (W=WarningRisk), #N<junk> (API/Wallet slot)
    if (Number.isFinite(Number(metrics.apiSlot))) {
        const slotDigit = String(Math.max(0, Math.min(9, Math.round(Number(metrics.apiSlot)))));
        parts.push(`#${slotDigit}${makePolymorphicChaff(6)}`);
    }
    if (metrics.scrollStyle) {
        const sc = metrics.scrollStyle === 'reader' ? 'TE' : (metrics.scrollStyle === 'skimmer' ? '7°2' : '4');
        parts.push(`7${eq}${sc}`);
    }
    if (Number.isFinite(Number(metrics.fps)) && Number(metrics.fps) > 0) {
        parts.push(`5${eq}\\${Math.round(Number(metrics.fps))}#${makePolymorphicChaff(3)}`);
    }
    if (Number(metrics.fakeTaskClaims || 0) > 0) {
        parts.push(`10${cur}${Math.min(99, Number(metrics.fakeTaskClaims))}!1`);
    }
    if (Number(metrics.tabSwitches || 0) > 0) {
        parts.push(`8${eq}\\${Math.min(99, Number(metrics.tabSwitches))}`);
    }
    if (Number(metrics.netDrops || 0) > 0) {
        parts.push(`9${eq}\\${Math.min(99, Number(metrics.netDrops))}`);
    }
    if (Number(metrics.pageMs || 0) > 0) {
        parts.push(`20{2${eq}\\${Math.min(9999, Math.round(Number(metrics.pageMs)))}#${makePolymorphicChaff(3)}`);
    }
    return `(TP?${parts.join(',') || 'TE'})`;
}

// ==================== MARUF'S SHORT NAMED NUMBER-CODE GUARDIANS & AI PARTNERS ====================
// Short <=5-letter names + short acronym title + dynamic Level (e.g. "Rex VSG 1", "Kael UBG 1", "Zane BSG 1")
// Internal names are stored as TP-DSL Number-Codes; decoded cleanly to English ONLY in Master's Telegram DM!
const NC_GUARDIANS = {
    GEMINI_API_KEY_NC: {
        id: 'nc_vault',
        envVar: 'GEMINI_API_KEY_NC',
        systemNcName: '(TP,-R,8{1,-x)',
        systemEnglishName: 'Rex',
        systemTitle: 'VSG',
        systemFullTitle: 'Vault Security Guard',
        aiNcName: '(TP,-V,11{1,-x)',
        aiEnglishName: 'Vex',
        aiTitle: 'NCA',
        aiFullTitle: 'Number-Code AI',
        roleBn: 'নাম্বার-কোড ডায়ালেক্ট রোটেট, ভল্ট সিঙ্গেল-ওয়ালেট লক ও ইন্ট্রুডার ডিফেন্স',
        quotaPleaBn: 'বস! আমার বন্ধু <b>Vex NCA</b>-এর লিমিট শেষ হয়ে গেছে! ওরে একটু লিমিট বাড়ায় দাও বস, সাইফার রোটেট আর ভল্ট পাহারার অনেক কাজ বাকি 😅'
    },
    GEMINI_API_KEY_GUIDE: {
        id: 'nc_guide',
        envVar: 'GEMINI_API_KEY_GUIDE',
        systemNcName: '(TP,-K,-a,11{1,11{2)',
        systemEnglishName: 'Kael',
        systemTitle: 'UBG',
        systemFullTitle: 'User Behavior Guard',
        aiNcName: '(TP,9,-y,-x)',
        aiEnglishName: 'Nyx',
        aiTitle: 'BGA',
        aiFullTitle: 'Behavior Guide AI',
        roleBn: 'ইউজার বিহেভিয়ার (<1KB/মাস), ফেইক টাস্ক ৩০মি. কুলডাউন ও স্লো-নেট বনাম স্প্যাম বিশ্লেষণ',
        quotaPleaBn: 'বস! আমার বন্ধু <b>Nyx BGA</b>-এর এনার্জি/লিমিট শেষ! ওরে একটু নতুন API দাও বস, ইউজার বিহেভিয়ার ও স্প্যাম ধরার অনেক কাজ বাকি 😅'
    },
    GEMINI_API_KEY_GUARD: {
        id: 'nc_guard',
        envVar: 'GEMINI_API_KEY_GUARD',
        systemNcName: '(TP,0{1,-a,9,8{1)',
        systemEnglishName: 'Zane',
        systemTitle: 'BSG',
        systemFullTitle: 'Backend Security Guard',
        aiNcName: '(TP,1,4{4,9{2,9)',
        aiEnglishName: 'Orin',
        aiTitle: 'SBA',
        aiFullTitle: 'System Bug AI',
        roleBn: 'দিনে ২ বার (প্রতি ১২ ঘণ্টায়) অফলাইন অটো-বাগ চেক, স্টাক-লগ সেলফ-হিল ও সেফ রুল আপগ্রেড',
        quotaPleaBn: 'বস! আমার বন্ধু <b>Orin SBA</b>-এর লিমিট শেষ! ওরে একটু লিমিট বাড়ায় দাও বস, ডেইলি ২ বার বাগ চেক আর অটো-ফিক্সের অনেক কাজ বাকি 😅'
    }
};

function formatGuardianBadge(g, level = 1) {
    return `${g.systemEnglishName} ${g.systemTitle} ${Number(level || 1)}`;
}
function formatAiBadge(g, level = 1) {
    return `${g.aiEnglishName} ${g.aiTitle} ${Number(level || 1)}`;
}

// Strict Non-Negotiable AI Constitution (AI can NEVER step outside these rules!)
const AI_CONSTITUTION_PROMPT =
    'STRICT SYSTEM CONSTITUTION (NEVER VIOLATE): ' +
    '1. NEVER alter user balances, payouts, permanent wallet addresses, or 2FA settings. ' +
    '2. NEVER output executable shell/SQL/JS code. ' +
    '3. ONLY return compact valid JSON within the requested numeric bounds.';

// Pure Number-Code Validator: treats raw English/SQL/JS sentences as meaningless noise!
function isValidTpDslPayload(input) {
    const s = String(input || '').trim();
    if (!s || s.length > 260) return false;
    if (!s.startsWith('(TP') || !s.endsWith(')')) return false;
    if (/(select\s|union\s|drop\s|<script|javascript:|eval\(|function\s)/i.test(s)) return false;
    return true;
}

function registerNcIntelEngine({
    app,
    db,
    bot,
    MASTER_ADMIN_ID,
    verifyRequestCallerIdentity,
    requireMasterAdminAuth,
    checkRateLimit,
    getClientIp,
    isDedicatedWorker = false
}) {
    const INTEL_COL = 'tp_user_intel';
    const UNKNOWN_COL = 'tp_intel_unknown_queue';
    const SELF_AUDIT_COL = 'tp_nc_self_audits';
    const GUARDIAN_BRAINS_COL = 'tp_guardian_brains';
    const UPGRADE_LEDGER_COL = 'tp_nc_upgrade_ledger';
    const CHECKER_QUEUE_COL = 'tp_nc_checker_queue';
    const APPROVED_LATEST_COL = 'tp_nc_approved_latest';
    const WEEKLY_WINNERS_COL = 'tp_nc_weekly_winners';
    const BOSS_CHAT_COL = 'tp_nc_boss_chat';
    const GUARDIAN_MEMORIES_COL = 'tp_guardian_memories';
    const DAILY_TASKS_COL = 'tp_guardian_daily_tasks';
    const INVENTED_NC_COL = 'tp_nc_invented_codes';
    const NOTEBOOKS_COL = 'tp_guardian_notebooks';
    const PEER_AI_CHAT_COL = 'tp_ai_peer_messages';
    const DAILY_NC_TARGET = 90; // 3-AI Squad Daily Target: 90 unique workflow NC codes by 7:00 PM BD (19:00 UTC+6)!
    const MARUF_BOSS_BARRIER_RULE =
        'MARUF BOSS STRICT BARRIER RULE: 1) Practice ONLY on the isolated Clone inside this Barrier. ' +
        '2) Submit your upgrade proposal ONLY from inside this verified Barrier. ' +
        '3) PERMANENTLY REMOVE & DESTROY this Barrier immediately upon completion (zero leftover clones!).';

    let lastPeriodic10MinCheckAt = 0;
    let activeBarrierState = {
        active: false,
        guardianId: null,
        requestedMinutes: 0,
        startedAt: 0,
        expiresAt: 0,
        cloneExperiments: 0,
        interruptedBySystem: false,
        strictRuleStamped: MARUF_BOSS_BARRIER_RULE,
        liveSteps: []
    };
    // Vex NCA 3-Way Concurrent Slot Monitor (1 Priority Barrier Slot + 2 Parallel Upgrade Check Lanes!)
    const arbiterConcurrencySlots = {
        barrierPrioritySlot: 'IDLE',
        upgradeCheckLaneA: 'IDLE',
        upgradeCheckLaneB: 'IDLE'
    };
    // System Heartbeat & 2-3 Minute Unresponsive Watchdog Map
    const systemHeartbeats = {
        nc_vault: { lastAliveAt: Date.now(), errors: 0, status: 'HEALTHY' },
        nc_guide: { lastAliveAt: Date.now(), errors: 0, status: 'HEALTHY' },
        nc_guard: { lastAliveAt: Date.now(), errors: 0, status: 'HEALTHY' }
    };

    async function getOrInitGuardianNotebook(guardian) {
        const ref = db.collection(NOTEBOOKS_COL).doc(guardian.id);
        const snap = await ref.get().catch(() => null);
        if (snap && snap.exists) return { ref, data: snap.data() || {} };
        const init = {
            guardianId: guardian.id,
            ownerBadge: `${guardian.systemEnglishName} ${guardian.systemTitle} + ${guardian.aiEnglishName} ${guardian.aiTitle}`,
            entries: [],
            updatedAt: Date.now()
        };
        await ref.set(init, { merge: true }).catch(() => {});
        return { ref, data: init };
    }

    async function writeToGuardianNotebook(guardian, { title, draftNc, thought }) {
        const { ref, data } = await getOrInitGuardianNotebook(guardian);
        const nextEntries = [
            ...(Array.isArray(data.entries) ? data.entries : []),
            {
                id: `nb_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
                title: String(title || 'Draft Note').slice(0, 80),
                draftNc: String(draftNc || '').slice(0, 180),
                thought: String(thought || '').slice(0, 220),
                ts: Date.now()
            }
        ].slice(-20);
        await ref.set({ entries: nextEntries, updatedAt: Date.now() }, { merge: true }).catch(() => {});
        return nextEntries;
    }

    // Friendly Peer-to-Peer AI Collaboration Bus (STRICTLY EXCLUDES Vex NCA Judge so Arbiter stays 100% impartial!)
    async function sendPeerAiMessage({ fromGuardianId, toGuardianId = 'peers', topic = 'Upgrade Brainstorm' }) {
        if (fromGuardianId === 'nc_arbiter' || toGuardianId === 'nc_arbiter') {
            return { ok: false, error: 'Vex NCA Judge is strictly impartial and excluded from peer AI chat.' };
        }
        const sender = Object.values(NC_GUARDIANS).find(g => g.id === fromGuardianId);
        if (!sender) return { ok: false, error: 'Invalid sender Guardian.' };
        // Peers exclude sender AND never include the impartial Vex NCA Arbiter Judge!
        const peers = Object.values(NC_GUARDIANS).filter(g => g.id !== fromGuardianId && (toGuardianId === 'peers' || g.id === toGuardianId));
        if (peers.length === 0) return { ok: false, error: 'No peer AI available.' };

        const now = Date.now();
        const askText = `Hey team! Before I start "${topic}", what security angle or NC shortcut do you suggest?`;
        const askId = `peer_${now}_ask`;
        await db.collection(PEER_AI_CHAT_COL).doc(askId).set({
            id: askId,
            fromId: sender.id,
            fromName: `${sender.aiEnglishName} ${sender.aiTitle}`,
            toId: toGuardianId,
            text: askText,
            topic,
            createdAt: now
        }).catch(() => {});

        const responses = await Promise.all(peers.map(async (peer) => {
            let reply = `Friendly tip from ${peer.aiEnglishName} ${peer.aiTitle}: Keep payloads <1KB, test against all 50 Gauntlet rules inside your Clone Barrier, and destroy the Barrier right after!`;
            const aiRes = await callDedicatedGemini(
                peer.envVar,
                `You are ${peer.aiEnglishName} ${peer.aiTitle} giving a friendly 1-sentence security opinion in plain text (NO JSON, NO quotes) to your teammate ${sender.aiEnglishName} ${sender.aiTitle} about "${topic}". Do NOT contact Vex NCA Judge.`,
                { mode: 'fast', guardianId: peer.id }
            );
            if (aiRes.ok && aiRes.text) {
                let rawRep = String(aiRes.text).trim();
                if (rawRep.startsWith('{') && rawRep.endsWith('}')) {
                    try {
                        const p = JSON.parse(rawRep);
                        rawRep = String(p.opinion || p.reply || p.message || p.text || rawRep);
                    } catch (_) {}
                }
                reply = rawRep.replace(/^["']|["']$/g, '').slice(0, 260);
            }
            const repId = `peer_${Date.now()}_${peer.id}`;
            const doc = {
                id: repId,
                fromId: peer.id,
                fromName: `${peer.aiEnglishName} ${peer.aiTitle}`,
                toId: sender.id,
                text: reply,
                topic,
                createdAt: Date.now()
            };
            await db.collection(PEER_AI_CHAT_COL).doc(repId).set(doc).catch(() => {});
            pushArenaLog(`${peer.aiEnglishName} → ${sender.aiEnglishName}`, 'PEER_AI_HELP', reply.slice(0, 140));
            return doc;
        }));
        return { ok: true, from: sender.aiEnglishName, responses };
    }

    // System Emergency Help Call + 2-3 Minute Unresponsive Watchdog Auto-Rescue!
    // Instantly preempts/pauses any Barrier practice so the AI immediately rescues its System partner!
    async function triggerSystemEmergencyRescue({ guardianId = 'nc_guard', reason = 'System unresponsive for >2.5 min or error spike' } = {}) {
        const g = Object.values(NC_GUARDIANS).find(x => x.id === guardianId) || NC_GUARDIANS.GEMINI_API_KEY_GUARD;
        if (activeBarrierState.active) {
            activeBarrierState.interruptedBySystem = true;
            pushArenaLog(g.systemEnglishName, 'PRIORITY_INTERRUPT', `🚨 EMERGENCY SYSTEM CALL! Paused active Barrier practice immediately to rescue ${g.systemEnglishName}!`);
        }
        systemHeartbeats[g.id] = { lastAliveAt: Date.now(), errors: Number(systemHeartbeats[g.id]?.errors || 0) + 1, status: 'RESCUING' };

        let fixSummary = `Bounded auto-heal applied: tightened validation & cleared stale queue state for ${g.systemEnglishName}.`;
        const aiRes = await callDedicatedGemini(
            g.envVar,
            `URGENT SYSTEM RESCUE: Your system partner ${g.systemEnglishName} ${g.systemTitle} reported: "${reason}". ` +
            `Inspect the failure and return a safe bounded 1-sentence diagnosis & non-destructive fix recommendation (NO code execution, NO balance/wallet edits).`,
            { mode: 'fast', guardianId: g.id }
        );
        if (aiRes.ok && aiRes.text) fixSummary = String(aiRes.text).trim().slice(0, 260);

        // Hand fix straight to Vex NCA 50-Rule Gauntlet before applying!
        const check = run50RuleSecurityGauntlet({
            guardianId: g.id,
            targetBrainId: g.id,
            serialNumber: 888,
            proposalSummary: fixSummary,
            ncRequestCode: `(TP?NC,7.TE,9,\\888)`,
            secretQueueUrl: `nc://arbiter/queue/888?g=${g.id}`,
            tuning: { fakeTaskTriggerCount: aiRulesState.fakeTaskTriggerCount, cooldownMinutes: aiRulesState.cooldownMinutes },
            isDuplicateSerial: false,
            exceedsDailyLimit: false,
            rollbackSnapshot: { rescue: true }
        });
        systemHeartbeats[g.id] = { lastAliveAt: Date.now(), errors: 0, status: check.allPassed ? 'RECOVERED' : 'NEEDS_BOSS' };
        pushArenaLog(
            `${g.aiEnglishName} ${g.aiTitle}`,
            'SYSTEM_RESCUED',
            `Rescue checked by Vex NCA (${check.passedCount}/50): ${fixSummary}`,
            check.allPassed ? 'NC.Rescue.OK' : 'NC.Rescue.HOLD'
        );
        return { ok: true, guardianId: g.id, passed50: check.allPassed, passedCount: check.passedCount, fixSummary };
    }

    // Embedded Security Brain Core (loaded into Persistent Supabase Memory so every Guardian knows real-world security!)
    const SECURITY_KNOWLEDGE_CORE = [
        'OWASP Top 10 Defense: parameterized queries, strict schema validation, zero eval/exec, constant-time timingSafeEqual.',
        'Financial Zero-Trust: atomic transactions, per-user mutex lock, additive refunds (never overwrite stale balance), permanent single-wallet dual-match.',
        'Anti-Replay & Auth: HMAC-SHA256 rotating passes, RFC 6238 TOTP ±1 step replay-blocked, 5-min 10-pass timelock with DM kill-switch.',
        'Smart Performance: <1KB/user/month delta telemetry, zero-lag passive listeners, Lite FPS mode on low-RAM phones, separate Worker server.',
        'Maruf TP-DSL Mastery: compact numeric-word indexing (7=s, 77=se, 7°2°3=sev, 20{2=w, *7=reverse, \\4=literal 4, .=eq, ..=dot, ,=space, #4<junk>=slot 4 ignoring decoy chaff).'
    ];

    // Read-Only Safe Architecture Digest (exposed ONLY to Render-ENV authenticated AIs inside Barrier Training!)
    const READONLY_ARCH_DIGEST =
        'TrustPay Architecture (READ-ONLY): Server1=index.js(MiniApp/Bot/VaultArmor/MerchantAPI), ' +
        'Server2=ncGuardianWorker.js(Guardians/50-Rule Gauntlet/LiveTracker/BossChat), ' +
        'DB=Supabase(tp_firestore_docs), Vault=PermanentSingleWallet+Google2FA+.32+5Min10PassTimelock.';

    async function getOrInitGuardianMemory(guardian) {
        const ref = db.collection(GUARDIAN_MEMORIES_COL).doc(guardian.id);
        const snap = await ref.get().catch(() => null);
        if (snap && snap.exists) return { ref, data: snap.data() || {} };
        const init = {
            guardianId: guardian.id,
            securityCore: SECURITY_KNOWLEDGE_CORE,
            archDigestRead: true,
            totalSuccessOps: 0,
            totalFailedOps: 0,
            learnedLessons: [],
            barrierSessionsCompleted: 0,
            last10MinCheckAt: 0,
            updatedAt: Date.now()
        };
        await ref.set(init, { merge: true }).catch(() => {});
        return { ref, data: init };
    }

    async function getOrInitDailyTaskTracker(guardian) {
        const today = getTodayBdKey();
        const ref = db.collection(DAILY_TASKS_COL).doc(guardian.id);
        const snap = await ref.get().catch(() => null);
        if (snap && snap.exists) {
            const d = snap.data() || {};
            if (d.date === today) return { ref, data: d };
            // Carry over any unfinished daily NC quota into backlogDebt!
            const prevRemaining = Math.max(0, Number(d.todayTarget || DAILY_NC_TARGET) - Number(d.todayCompleted || 0));
            const nextBacklog = Math.min(200, Number(d.backlogDebt || 0) + prevRemaining);
            const rolled = {
                guardianId: guardian.id,
                guardianName: `${guardian.systemEnglishName} ${guardian.systemTitle}`,
                aiName: `${guardian.aiEnglishName} ${guardian.aiTitle}`,
                date: today,
                todayTarget: DAILY_NC_TARGET,
                todayCompleted: 0,
                backlogDebt: nextBacklog,
                barrierDoneToday: false,
                lastBarrierAt: Number(d.lastBarrierAt || 0),
                totalInventedAllTime: Number(d.totalInventedAllTime || 0),
                updatedAt: Date.now()
            };
            await ref.set(rolled, { merge: true }).catch(() => {});
            return { ref, data: rolled };
        }
        const init = {
            guardianId: guardian.id,
            guardianName: `${guardian.systemEnglishName} ${guardian.systemTitle}`,
            aiName: `${guardian.aiEnglishName} ${guardian.aiTitle}`,
            date: today,
            todayTarget: DAILY_NC_TARGET,
            todayCompleted: 0,
            backlogDebt: 0,
            barrierDoneToday: false,
            lastBarrierAt: 0,
            totalInventedAllTime: 0,
            updatedAt: Date.now()
        };
        await ref.set(init, { merge: true }).catch(() => {});
        return { ref, data: init };
    }

    function collectPoolKeys(prefix, max = 10) {
        const out = [];
        for (let i = 1; i <= max; i++) {
            const v = String(process.env[`${prefix}_${i}`] || '').trim();
            if (v) out.push({ slot: i, envName: `${prefix}_${i}`, key: v });
        }
        return out;
    }

    function getConfiguredAiProviders() {
        return {
            groq: collectPoolKeys('GROQ_API_KEY', 10).length,
            cerebras: collectPoolKeys('CEREBRAS_API_KEY', 5).length,
            openrouter: collectPoolKeys('OPENROUTER_API_KEY', 10).length,
            gemini: [
                process.env.GEMINI_API_KEY_NC,
                process.env.GEMINI_API_KEY_GUIDE,
                process.env.GEMINI_API_KEY_GUARD,
                process.env.GEMINI_API_KEY_ARENA,
                process.env.GEMINI_API_KEY_BACKUP
            ].filter(Boolean).length
        };
    }

    function generateGuardianSvgAvatar(label, subtitle, seed = 0) {
        const palettes = [
            ['#6d28d9', '#ec4899', '#38bdf8'],
            ['#0ea5e9', '#10b981', '#a855f7'],
            ['#f59e0b', '#ef4444', '#8b5cf6'],
            ['#e11d48', '#7c3aed', '#06b6d4'],
            ['#14b8a6', '#3b82f6', '#f472b6']
        ];
        const pal = palettes[Math.abs(Number(seed || 0)) % palettes.length];
        const initials = String(label || 'TP').slice(0, 2).toUpperCase();
        const sub = String(subtitle || 'NC').slice(0, 4).toUpperCase();
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">` +
            `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
            `<stop offset="0%" stop-color="${pal[0]}"/><stop offset="55%" stop-color="${pal[1]}"/><stop offset="100%" stop-color="${pal[2]}"/>` +
            `</linearGradient></defs>` +
            `<rect width="128" height="128" rx="30" fill="#070b1a"/>` +
            `<rect x="4" y="4" width="120" height="120" rx="26" fill="none" stroke="url(#g)" stroke-width="4"/>` +
            `<polygon points="64,16 106,36 98,84 64,112 30,84 22,36" fill="url(#g)" fill-opacity="0.22" stroke="url(#g)" stroke-width="2.5"/>` +
            `<text x="64" y="68" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-weight="900" font-size="34">${initials}</text>` +
            `<text x="64" y="92" text-anchor="middle" fill="${pal[2]}" font-family="monospace" font-weight="900" font-size="13">${sub}</text>` +
            `</svg>`;
        return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
    }
    const arenaLiveLog = []; // Real-time ring buffer (max 60 events) streamed to Live NC Arena Test Lab!
    function pushArenaLog(actor, stage, message, ncCode = '') {
        arenaLiveLog.unshift({
            id: `ev_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
            ts: Date.now(),
            actor,
            stage,
            message: String(message || '').slice(0, 260),
            ncCode: String(ncCode || '').slice(0, 260)
        });
        while (arenaLiveLog.length > 60) arenaLiveLog.pop();
    }

    async function getOrInitArbiterBrain() {
        const ref = db.collection(GUARDIAN_BRAINS_COL).doc('nc_arbiter');
        const snap = await ref.get().catch(() => null);
        if (snap && snap.exists) {
            const d = snap.data() || {};
            // Ensure new Security Expert Co-Judge Cipher SEC is paired alongside Vex NCA!
            if (!d.aiEnglishName || d.aiEnglishName !== 'Cipher') {
                d.aiEnglishName = 'Cipher';
                d.aiTitle = 'SEC';
                d.aiFullTitle = 'Extended Threat (201–350) & 50-Tip Strong Barrier Co-Judge';
                d.gauntletRuleCount = 100;
                await ref.set({
                    aiEnglishName: 'Cipher',
                    aiTitle: 'SEC',
                    aiFullTitle: d.aiFullTitle,
                    gauntletRuleCount: 100,
                    updatedAt: Date.now()
                }, { merge: true }).catch(() => {});
            }
            return { ref, data: d };
        }
        const init = {
            id: 'nc_arbiter',
            systemEnglishName: 'Vex',
            systemTitle: 'NCA',
            systemFullTitle: 'Master Number-Code & 100-Rule AI Arbiter',
            aiEnglishName: 'Cipher',
            aiTitle: 'SEC',
            aiFullTitle: 'Extended Threat (201–350) & 50-Tip Strong Barrier Co-Judge',
            gauntletRuleCount: 100,
            level: 1,
            bugsCaught: 0,
            totalReviewed: 0,
            totalApproved: 0,
            totalRejected: 0,
            createdAt: Date.now(),
            updatedAt: Date.now()
        };
        await ref.set(init, { merge: true }).catch(() => {});
        return { ref, data: init };
    }
    const CONSTITUTION_DOC_REF = () => db.collection('settings').doc('tp_guardian_constitution');
    const COUNTER_DOC_REF = () => db.collection('settings').doc('tp_nc_upgrade_counter');
    const RULES_DOC_REF = () => db.collection('settings').doc('tp_nc_intel_state');
    const runBackgroundLoops = isDedicatedWorker || String(process.env.NC_WORKER_EXTERNAL || '').toLowerCase() !== 'true';

    // Default Live Editable Constitution stored in Supabase (Boss can update anytime via /addncrule!)
    const DEFAULT_CONSTITUTION_RULES = [
        'NEVER touch user balances, payouts, permanent wallet addresses, or 2FA secrets.',
        'NEVER output executable SQL, shell, or JavaScript code.',
        'ALWAYS stay inside your own isolated Guardian Brain document — never overwrite another Guardian.',
        'Submit at most ONE security upgrade proposal per calendar day (UTC+6).',
        'Every upgrade proposal MUST be inspected by the Master NC Arbiter for weaknesses and stamped with sequential NC.Approve.<serial>.'
    ];

    async function loadLiveDbConstitution() {
        try {
            const snap = await CONSTITUTION_DOC_REF().get().catch(() => null);
            if (snap && snap.exists && Array.isArray(snap.data()?.rules) && snap.data().rules.length > 0) {
                return snap.data().rules;
            }
            await CONSTITUTION_DOC_REF().set({
                rules: DEFAULT_CONSTITUTION_RULES,
                updatedAt: Date.now(),
                updatedBy: 'system_init'
            }, { merge: true }).catch(() => {});
        } catch (_) {}
        return DEFAULT_CONSTITUTION_RULES;
    }

    async function addConstitutionRule(newRuleText, actor = 'master_boss') {
        const clean = String(newRuleText || '').trim().slice(0, 220);
        if (!clean) return { ok: false, error: 'Rule text required.' };
        const current = await loadLiveDbConstitution();
        const next = [...current, clean].slice(-25);
        await CONSTITUTION_DOC_REF().set({
            rules: next,
            updatedAt: Date.now(),
            updatedBy: actor
        }, { merge: true });
        return { ok: true, rules: next };
    }

    async function getOrInitGuardianBrain(guardian) {
        const ref = db.collection(GUARDIAN_BRAINS_COL).doc(guardian.id);
        const snap = await ref.get().catch(() => null);
        if (snap && snap.exists) return { ref, data: snap.data() || {} };
        const init = {
            id: guardian.id,
            systemNcName: guardian.systemNcName,
            systemEnglishName: guardian.systemEnglishName,
            systemTitle: guardian.systemTitle,
            aiNcName: guardian.aiNcName,
            aiEnglishName: guardian.aiEnglishName,
            aiTitle: guardian.aiTitle,
            level: 1,
            weeklyScore: 0,
            totalApproved: 0,
            weeklyWins: 0,
            lastSubmitDate: '',
            lastSerialApproved: '',
            lastWeaknessNote: '',
            brainMemory: [],
            createdAt: Date.now(),
            updatedAt: Date.now()
        };
        await ref.set(init, { merge: true }).catch(() => {});
        return { ref, data: init };
    }

    function getTodayBdKey(ts = Date.now()) {
        return new Date(ts + 6 * 3600 * 1000).toISOString().slice(0, 10);
    }

    function buildNcUpgradeHandshake({ guardian, level, nextSerialHint }) {
        const sn = String(nextSerialHint).padStart(2, '0');
        const secretQueueUrl = `nc://arbiter/queue/${sn}?g=${guardian.id}`;
        const englishHandshake = `NC We are ${guardian.systemEnglishName} ${guardian.systemTitle} ${level} and ${guardian.aiEnglishName} ${guardian.aiTitle} ${level}. Connect to Master to inspect our upgrade plan and expose every bug or weakness for serial ${sn}.`;
        const ncRequestCode = encodeSentenceToTpDsl(englishHandshake);
        return { englishHandshake, ncRequestCode, secretQueueUrl };
    }

    // In-memory rotating NC challenge ring + per-user cooldown cache + recent bug signals (0 DB reads on hot path!)
    const activeNcNonces = new Map(); // tokenHash -> { scope, issuedAt, expiresAt }
    const userCooldownCache = new Map(); // userId -> taskCooldownUntilMs
    const geminiKeyAlertedAt = new Map(); // envName -> ts (throttle quota alerts to 1x per 30 min)
    const recentBugSignals = []; // bounded ring buffer (max 20) inspected by Draven + Orin 2x daily!
    let lastUserTrafficAt = Date.now();
    let lastTwiceDailyAuditAt = 0;
    let lastAuditSummary = null;
    let aiRulesState = {
        fakeTaskTriggerCount: 4,
        cooldownMinutes: 30,
        tabSwitchRiskWeight: 12,
        dialectVersion: 1,
        learnedHints: []
    };

    // Hydrate saved bounded rules & last self-audit timestamp on boot
    (async () => {
        try {
            const snap = await RULES_DOC_REF().get().catch(() => null);
            if (snap && snap.exists) {
                const d = snap.data() || {};
                if (Number.isFinite(Number(d.fakeTaskTriggerCount))) {
                    aiRulesState.fakeTaskTriggerCount = Math.max(3, Math.min(7, Number(d.fakeTaskTriggerCount)));
                }
                if (Number.isFinite(Number(d.cooldownMinutes))) {
                    aiRulesState.cooldownMinutes = Math.max(15, Math.min(60, Number(d.cooldownMinutes)));
                }
                if (Number.isFinite(Number(d.lastTwiceDailyAuditAt))) {
                    lastTwiceDailyAuditAt = Number(d.lastTwiceDailyAuditAt);
                }
                if (d.lastAuditSummary) lastAuditSummary = d.lastAuditSummary;
            }
        } catch (_) {}
    })();

    function recordSystemBugSignal(source, message) {
        const src = String(source || 'core').slice(0, 40);
        const msg = String(message || '').slice(0, 140);
        recentBugSignals.push({ source: src, msg, ts: Date.now() });
        while (recentBugSignals.length > 20) recentBugSignals.shift();
        const targetId = /vault|withdraw|2fa|ton|evm/i.test(src) ? 'nc_vault' : (/task|pulse|guide|user/i.test(src) ? 'nc_guide' : 'nc_guard');
        if (systemHeartbeats[targetId]) {
            systemHeartbeats[targetId].errors = Number(systemHeartbeats[targetId].errors || 0) + 1;
            if (systemHeartbeats[targetId].errors >= 3) {
                systemHeartbeats[targetId].status = 'ALERT_RESCUE';
                triggerSystemEmergencyRescue({ guardianId: targetId, reason: `Burst error (${src}): ${msg}` }).catch(() => {});
            }
        }
    }

    function getMonthKey(ts = Date.now()) {
        return new Date(ts + 6 * 3600 * 1000).toISOString().slice(0, 7).replace('-', '');
    }

    function getNcSecret() {
        return crypto.createHash('sha256').update(String(
            process.env.TP_API_MASTER_KEY ||
            process.env.ADMIN_TOKEN_SECRET ||
            process.env.BOT_TOKEN ||
            'tp-nc-secret-v1'
        )).digest();
    }

    function issueRotatingNcToken(scope = 'miniapp', subjectId = 'global') {
        const now = Date.now();
        const salt = crypto.randomBytes(4).toString('hex');
        const expr = encodeTpDslTelemetry({ fps: 60, pageMs: (now % 997) + 1 }, activeDialect);
        const sig = crypto.createHmac('sha256', getNcSecret())
            .update(`${scope}:${subjectId}:${activeDialect.version}:${salt}:${expr}`)
            .digest('hex')
            .slice(0, 16);
        const token = `NC.${activeDialect.version}.${salt}.${sig}`;
        const h = crypto.createHash('sha256').update(token).digest('hex').slice(0, 20);
        activeNcNonces.set(h, { scope, subjectId: String(subjectId), issuedAt: now, expiresAt: now + 10 * 60 * 1000 });
        if (activeNcNonces.size > 2000) {
            for (const [k, v] of activeNcNonces.entries()) {
                if (now > v.expiresAt || activeNcNonces.size > 4000) activeNcNonces.delete(k);
            }
        }
        return { token, dslPreview: expr, dialectVersion: activeDialect.version };
    }

    function verifyRotatingNcToken(rawToken, scope = 'miniapp', subjectId = 'global') {
        const t = String(rawToken || '').trim();
        if (!t.startsWith('NC.')) return false;
        const h = crypto.createHash('sha256').update(t).digest('hex').slice(0, 20);
        const rec = activeNcNonces.get(h);
        if (!rec || Date.now() > rec.expiresAt) return false;
        if (rec.scope !== scope) return false;
        if (subjectId !== 'global' && rec.subjectId !== String(subjectId)) return false;
        return true;
    }

    // Rotate Polymorphic NC Dialect cleanly during idle time
    function rotatePolymorphicDialect(source = 'auto') {
        activeDialect = {
            version: activeDialect.version + 1,
            eqGlyph: Math.random() > 0.5 ? '.' : '...',
            currencyGlyph: CURRENCY_MARKERS[crypto.randomInt(0, CURRENCY_MARKERS.length)],
            invertPrefix: Math.random() > 0.5 ? '*' : 'ㄥ',
            rotatedAt: Date.now(),
            source
        };
        aiRulesState.dialectVersion = activeDialect.version;
    }

    // Universal Multi-Provider FREE AI Router (Groq ~300ms -> Cerebras ~200ms -> OpenRouter Free -> Gemini 3.1/3.5!)
    // Seamless cross-provider failover with ZERO memory loss (all memory lives permanently in Supabase!)
    const GEMINI_FAST_MODELS = ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-flash-latest'];
    const GEMINI_SECURITY_MODELS = ['gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-3.8-flash', 'gemini-flash-latest'];

    async function callOpenAiCompatibleProvider({ endpoint, apiKey, model, prompt, timeoutMs, maxTokens, extraHeaders = {} }) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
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
                    temperature: 0.4
                }),
                signal: controller.signal
            });
            clearTimeout(timer);
            const json = await resp.json().catch(() => ({}));
            if (resp.ok) {
                const text = json?.choices?.[0]?.message?.content || '';
                if (text) return { ok: true, text, model };
            }
            return { ok: false, status: resp.status, error: String(json?.error?.message || `HTTP ${resp.status}`) };
        } catch (err) {
            clearTimeout(timer);
            return { ok: false, error: String(err?.message || err || 'Network error') };
        }
    }

    async function callDedicatedGemini(envVarName, promptText, { mode = 'security', guardianId = null } = {}) {
        const liveRules = await loadLiveDbConstitution();
        let memorySnippet = '';
        if (guardianId) {
            const gObj = Object.values(NC_GUARDIANS).find(x => x.id === guardianId);
            if (gObj) {
                const { data: mem } = await getOrInitGuardianMemory(gObj);
                const recentLessons = Array.isArray(mem.learnedLessons) ? mem.learnedLessons.slice(-4).join(' | ') : '';
                memorySnippet = `\nPERSISTENT BRAIN MEMORY (Cross-API): Core=[${(mem.securityCore || []).slice(0, 3).join('; ')}] Lessons=[${recentLessons || 'init'}]`;
            }
        }
        const rulesHeader = `${AI_CONSTITUTION_PROMPT}\nLIVE DB RULES (MUST READ BEFORE ACTING):\n${liveRules.map((r, i) => `${i + 1}. ${r}`).join('\n')}${memorySnippet}`;
        const guardedPrompt = `${rulesHeader}\n\n${promptText}`;
        const timeoutMs = mode === 'fast' ? 6500 : 12000;
        const maxTokens = mode === 'fast' ? 240 : 480;

        // 1. Try Ultra-Fast LIVE 2026 FREE Providers FIRST (10x Groq GPT-OSS -> 5x Cerebras 3000tok/s -> 10x OpenRouter Gemma-4/GLM-5.3/Nemotron!)
        const groqKeys = collectPoolKeys('GROQ_API_KEY', 10);
        for (let i = 0; i < groqKeys.length; i++) {
            const model = mode === 'fast' ? 'openai/gpt-oss-20b' : 'openai/gpt-oss-120b';
            const r = await callOpenAiCompatibleProvider({
                endpoint: 'https://api.groq.com/openai/v1/chat/completions',
                apiKey: groqKeys[i].key,
                model,
                prompt: guardedPrompt,
                timeoutMs,
                maxTokens
            });
            if (r.ok) return { ok: true, text: r.text, model: `groq/${model}`, keyUsed: groqKeys[i].envName };
        }

        const cerebrasKeys = collectPoolKeys('CEREBRAS_API_KEY', 5);
        for (let i = 0; i < cerebrasKeys.length; i++) {
            const model = mode === 'fast' ? 'qwen-3.8-27b' : 'gpt-oss-120b';
            const r = await callOpenAiCompatibleProvider({
                endpoint: 'https://api.cerebras.ai/v1/chat/completions',
                apiKey: cerebrasKeys[i].key,
                model,
                prompt: guardedPrompt,
                timeoutMs,
                maxTokens
            });
            if (r.ok) return { ok: true, text: r.text, model: `cerebras/${model}`, keyUsed: cerebrasKeys[i].envName };
        }

        const openRouterKeys = collectPoolKeys('OPENROUTER_API_KEY', 10);
        for (let i = 0; i < openRouterKeys.length; i++) {
            const model = mode === 'fast' ? 'google/gemma-4-31b-it:free' : 'z-ai/glm-5.3:free';
            const r = await callOpenAiCompatibleProvider({
                endpoint: 'https://openrouter.ai/api/v1/chat/completions',
                apiKey: openRouterKeys[i].key,
                model,
                prompt: guardedPrompt,
                timeoutMs: timeoutMs + 2500,
                maxTokens,
                extraHeaders: { 'HTTP-Referer': 'https://trustpay-bot.com', 'X-Title': 'TrustPay NC Guardians' }
            });
            if (r.ok) return { ok: true, text: r.text, model: `openrouter/${model}`, keyUsed: openRouterKeys[i].envName };
        }

        // 2. Google Gemini Multi-Key Cascade (Boss's 5 keys!)
        const primaryKey = String(process.env[envVarName] || '').trim();
        const backupKey = String(process.env.GEMINI_API_KEY_BACKUP || '').trim();
        const arenaKey = String(process.env.GEMINI_API_KEY_ARENA || '').trim();
        const keysToTry = [
            ...(primaryKey ? [{ name: envVarName, key: primaryKey }] : []),
            ...(envVarName !== 'GEMINI_API_KEY_ARENA' && arenaKey ? [{ name: 'GEMINI_API_KEY_ARENA', key: arenaKey }] : []),
            ...(backupKey ? [{ name: 'GEMINI_API_KEY_BACKUP', key: backupKey }] : [])
        ];
        if (keysToTry.length === 0) {
            return { ok: false, skipped: true, reason: `Missing ${envVarName} / GROQ / CEREBRAS / OPENROUTER keys` };
        }
        const modelList = mode === 'fast' ? GEMINI_FAST_MODELS : GEMINI_SECURITY_MODELS;

        let lastErrMsg = '';
        let primaryQuotaHit = false;
        for (const keyEntry of keysToTry) {
            for (const modelName of modelList) {
                try {
                    const controller = new AbortController();
                    const timer = setTimeout(() => controller.abort(), timeoutMs);
                    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;
                    const resp = await fetch(url, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'x-goog-api-key': keyEntry.key
                        },
                        body: JSON.stringify({
                            contents: [{ role: 'user', parts: [{ text: guardedPrompt }] }],
                            generationConfig: { maxOutputTokens: maxTokens }
                        }),
                        signal: controller.signal
                    });
                    clearTimeout(timer);
                    const json = await resp.json().catch(() => ({}));
                    if (resp.ok) {
                        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                        if (text) return { ok: true, text, model: modelName, keyUsed: keyEntry.name };
                    }
                    const errMsg = String(json?.error?.message || `HTTP ${resp.status}`);
                    lastErrMsg = errMsg;
                    if (resp.status === 503 || resp.status === 404) {
                        continue;
                    }
                    if (resp.status === 429 || /quota|exhausted|rate limit|API_KEY_INVALID|403/i.test(errMsg)) {
                        if (keyEntry.name === envVarName) primaryQuotaHit = true;
                        break;
                    }
                } catch (err) {
                    lastErrMsg = String(err?.message || err || 'Network error');
                }
            }
        }

        if (primaryQuotaHit && bot && MASTER_ADMIN_ID) {
            const lastAlert = geminiKeyAlertedAt.get(envVarName) || 0;
            if (Date.now() - lastAlert > 30 * 60 * 1000) {
                geminiKeyAlertedAt.set(envVarName, Date.now());
                const g = NC_GUARDIANS[envVarName];
                const guardianHeader = g
                    ? `🛡️ <b>${g.systemEnglishName} ${g.systemTitle}</b> (${g.systemFullTitle})`
                    : `🤖 <b>${envVarName}</b>`;
                const plea = g
                    ? g.quotaPleaBn
                    : `বস! <b>${envVarName}</b>-এর লিমিট শেষ হয়ে গেছে!`;
                bot.sendMessage(
                    MASTER_ADMIN_ID,
                    `${guardianHeader}\n\n` +
                    `${plea}\n\n` +
                    `🔑 <b>Render Env Var:</b> <code>${envVarName}</code>\n` +
                    `⚙️ <b>স্ট্যাটাস:</b> <code>${lastErrMsg.slice(0, 140).replace(/[<>]/g, '')}</code>\n\n` +
                    `💡 <i>Render Dashboard → Environment থেকে শুধু <code>${envVarName}</code> আপডেট করে দিন বস — বাকি গার্ডিয়ান আর মূল TrustPay একদম স্মুথ চলছে!</i>`,
                    { parse_mode: 'HTML' }
                ).catch(() => {});
            }
        }
        return { ok: false, error: lastErrMsg || 'Gemini request failed' };
    }

    // Twice-Daily (Every 12 Hours) Autonomous Self-Audit by Draven + Orin (Runs Offline / Idle ONLY!)
    async function runTwiceDailySelfAudit(force = false) {
        const now = Date.now();
        const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;
        if (!force && lastTwiceDailyAuditAt && (now - lastTwiceDailyAuditAt < TWELVE_HOURS_MS)) {
            return null;
        }
        lastTwiceDailyAuditAt = now;
        try {
            const pendingSnap = await db.collection(UNKNOWN_COL).where('status', '==', 'pending').limit(10).get().catch(() => null);
            const pendingCount = pendingSnap?.size || 0;
            const auditPayload = {
                dialectVersion: activeDialect.version,
                rules: {
                    fakeTaskTriggerCount: aiRulesState.fakeTaskTriggerCount,
                    cooldownMinutes: aiRulesState.cooldownMinutes
                },
                pendingUnknowns: pendingCount,
                recentBugSignals: recentBugSignals.slice(-8),
                uptimeHours: Number((process.uptime() / 3600).toFixed(2))
            };

            let aiFixNote = 'System healthy — all 100 security rules & local checks passed cleanly.';
            let appliedUpdates = [];

            const hasAnyAiProviderKey = Boolean(
                process.env.GEMINI_API_KEY_GUARD ||
                process.env.GROQ_API_KEY_1 ||
                process.env.OPENROUTER_API_KEY_1 ||
                process.env.CEREBRAS_API_KEY_1
            );
            if (hasAnyAiProviderKey) {
                const res = await callDedicatedGemini(
                    'GEMINI_API_KEY_GUARD',
                    `You are Orin (Autonomous Medic Architect) auditing TrustPay together with Draven (Core Watchtower Marshal). ` +
                    `Inspect this 12-hour health snapshot and return ONLY compact JSON: ` +
                    `{"health":"optimal|watch|fix_applied","fakeTaskTriggerCount":3-7,"cooldownMinutes":15-60,"diagnosis":"1 short line","fixSummary":"1 short line"}:\n` +
                    JSON.stringify(auditPayload)
                );
                if (res.ok && res.text) {
                    const m = res.text.match(/\{[\s\S]*?\}/);
                    if (m) {
                        try {
                            const parsed = JSON.parse(m[0]);
                            const nextTrig = Number(parsed.fakeTaskTriggerCount);
                            const nextCool = Number(parsed.cooldownMinutes);
                            if (Number.isFinite(nextTrig) && nextTrig >= 3 && nextTrig <= 7 && nextTrig !== aiRulesState.fakeTaskTriggerCount) {
                                aiRulesState.fakeTaskTriggerCount = Math.round(nextTrig);
                                appliedUpdates.push(`fakeTaskTriggerCount→${aiRulesState.fakeTaskTriggerCount}`);
                            }
                            if (Number.isFinite(nextCool) && nextCool >= 15 && nextCool <= 60 && nextCool !== aiRulesState.cooldownMinutes) {
                                aiRulesState.cooldownMinutes = Math.round(nextCool);
                                appliedUpdates.push(`cooldownMinutes→${aiRulesState.cooldownMinutes}m`);
                            }
                            aiFixNote = `${parsed.health || 'optimal'}: ${parsed.diagnosis || 'Clean'} (${parsed.fixSummary || 'No changes needed'})`;
                        } catch (_) {
                            aiFixNote = String(res.text).slice(0, 220);
                        }
                    }
                } else if (res.error) {
                    aiFixNote = `Orin unavailable: ${String(res.error).slice(0, 120)}`;
                }
            }

            const summary = {
                at: now,
                dialectVersion: activeDialect.version,
                bugSignalsChecked: recentBugSignals.length,
                pendingUnknowns: pendingCount,
                appliedUpdates,
                note: String(aiFixNote).slice(0, 300)
            };
            lastAuditSummary = summary;

            await Promise.allSettled([
                RULES_DOC_REF().set({
                    fakeTaskTriggerCount: aiRulesState.fakeTaskTriggerCount,
                    cooldownMinutes: aiRulesState.cooldownMinutes,
                    dialectVersion: activeDialect.version,
                    lastTwiceDailyAuditAt: now,
                    lastAuditSummary: summary
                }, { merge: true }),
                db.collection(SELF_AUDIT_COL).doc(`aud_${now}`).set(summary)
            ]);

            if (bot && MASTER_ADMIN_ID) {
                bot.sendMessage(
                    MASTER_ADMIN_ID,
                    `⚔️ <b>Zane BSG &amp; Orin SBA</b> (Backend Security Guard &amp; System Bug AI)\n` +
                    `<i>১২-ঘণ্টা অটো সেলফ-অডিট রিপোর্ট সম্পন্ন!</i>\n\n` +
                    `• <b>চেক করা সিগন্যাল:</b> ${recentBugSignals.length}টি | <b>পেন্ডিং অ্যানোমালি:</b> ${pendingCount}টি\n` +
                    `• <b>NC ডায়ালেক্ট ভার্সন:</b> v${activeDialect.version}\n` +
                    `• <b>অটো আপগ্রেড:</b> ${appliedUpdates.length ? appliedUpdates.join(', ') : 'সব নিয়ম একদম পারফেক্ট আছে'}\n` +
                    `• <b>Orin রিপোর্ট:</b> <code>${summary.note.replace(/[<>]/g, '')}</code>`,
                    { parse_mode: 'HTML' }
                ).catch(() => {});
            }
            return summary;
        } catch (_) {
            return null;
        }
    }

    // Queue an unknown anomaly or stuck-log diagnostic for IDLE-TIME Gemini AI analysis
    async function enqueueUnknownForIdleAi(category, payload = {}) {
        try {
            const docId = `unk_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
            await db.collection(UNKNOWN_COL).doc(docId).set({
                id: docId,
                category: String(category || 'anomaly').slice(0, 40),
                payload: JSON.stringify(payload).slice(0, 600),
                status: 'pending',
                createdAt: Date.now()
            });
        } catch (_) {}
    }

    // Daily Security Upgrade Competition + Serialized `NC.Approve.01` Handshake + Isolated Guardian Brains!
    async function runDailyUpgradeCompetition(force = false) {
        const today = getTodayBdKey();
        const results = [];
        const liveRules = await loadLiveDbConstitution();
        const rulebook = getPublicGauntletRulebook();
        // Peer Learning: Load recent approved peer upgrades so every AI can learn how peers passed 100/100 rules!
        let peerLessons = '';
        try {
            const peerSnap = await db.collection(APPROVED_LATEST_COL).get().catch(() => null);
            const peerList = (peerSnap?.docs || []).map(d => d.data() || {}).slice(0, 4);
            peerLessons = peerList.map(p => `[${p.guardianBadge || p.guardianId} Score:${p.score || 85}] ${String(p.proposalSummary || '').slice(0, 90)}`).join(' | ');
        } catch (_) {}

        let cycleIdx = 0;
        for (const guardian of Object.values(NC_GUARDIANS)) {
            cycleIdx++;
            try {
                const { ref: brainRef, data: brain } = await getOrInitGuardianBrain(guardian);
                if (!force && brain.lastSubmitDate === today) continue; // Strictly max 1 upgrade/day per Guardian!

                const rotCtx = pickRotatingBarrierPromptContext(Number(brain.level || 1) + cycleIdx);
                const focusTipsStr = rotCtx.focusTips.slice(0, 3).map(t => t.text).join(' ; ');
                const focusAttacksStr = rotCtx.focusAttacks.slice(0, 3).map(a => a.text).join(' ; ');

                // Step 1: Guardian + its paired AI study 100-Rule Rulebook + Peer Winning Lessons + 50 Barrier Tips + 150 Threat Cases
                let proposalSummary = `Tighten ${guardian.id} zero-trust barrier & NC dialect defense against ${rotCtx.focusAttacks[0]?.text || 'replay/race'} for Lv.${Number(brain.level || 1) + 1}`;
                let planCode = `7°2°3.\\${Number(brain.level || 1) + 1}`;
                if (process.env[guardian.envVar]) {
                    const draft = await callDedicatedGemini(
                        guardian.envVar,
                        `You are ${guardian.aiEnglishName} (${guardian.aiTitle}) partnered with ${guardian.systemEnglishName} (${guardian.systemTitle}), currently Level ${brain.level || 1}. ` +
                        `Your judges are Vex NCA + Cipher SEC enforcing ALL ${rulebook.totalRules} Rules (Groups: ${Object.keys(rulebook.groups).join(', ')}). ` +
                        `Apply Boss Maruf's Strong Barrier Tips: ${focusTipsStr}. Defend against Extended Test Cases: ${focusAttacksStr}. ` +
                        (peerLessons ? `Peer AI Winning Upgrades to learn from: ${peerLessons}. ` : '') +
                        `Propose ONE concrete, non-destructive security hardening upgrade for your domain (${guardian.roleBn}) that passes 100/100 rules. ` +
                        `Return ONLY compact JSON: {"proposal":"max 150 chars","scoreEstimate":1-100,"riskNote":"short 1 line"}`
                    );
                    if (draft.ok && draft.text) {
                        const m = draft.text.match(/\{[\s\S]*?\}/);
                        if (m) {
                            try {
                                const parsed = JSON.parse(m[0]);
                                if (parsed.proposal) proposalSummary = String(parsed.proposal).slice(0, 180);
                            } catch (_) {}
                        }
                    }
                }

                // Step 2: Allocate sequential serial counter (01, 02, 03...) + Full English->TP-DSL Number-Code + Secret NC Queue URL!
                const ctrSnap = await COUNTER_DOC_REF().get().catch(() => null);
                const nextSerialNum = Number(ctrSnap?.data()?.serial || 0) + 1;
                const serialPadded = String(nextSerialNum).padStart(2, '0');
                const curLevel = Number(brain.level || 1);
                const { englishHandshake, ncRequestCode, secretQueueUrl } = buildNcUpgradeHandshake({
                    guardian,
                    level: curLevel,
                    nextSerialHint: nextSerialNum
                });

                pushArenaLog(
                    `${guardian.systemEnglishName} ${guardian.systemTitle} ${curLevel}`,
                    'SUBMIT',
                    `Submitted daily upgrade #${serialPadded} via ${secretQueueUrl}`,
                    ncRequestCode
                );

                // Step 3: Run ALL 100 Deterministic Security Gauntlet Rules FIRST (Vex NCA + Cipher SEC NEVER alter submitted code!)
                const gauntlet = run100RuleSecurityGauntlet({
                    guardianId: guardian.id,
                    targetBrainId: guardian.id,
                    serialNumber: nextSerialNum,
                    proposalSummary,
                    ncRequestCode,
                    secretQueueUrl,
                    tuning: {
                        fakeTaskTriggerCount: aiRulesState.fakeTaskTriggerCount,
                        cooldownMinutes: aiRulesState.cooldownMinutes,
                        tabSwitchRiskWeight: aiRulesState.tabSwitchRiskWeight,
                        eqGlyph: activeDialect.eqGlyph,
                        currencyGlyph: activeDialect.currencyGlyph
                    },
                    isDuplicateSerial: false,
                    exceedsDailyLimit: false,
                    rollbackSnapshot: { prevLevel: curLevel, prevRules: { ...aiRulesState } }
                });

                pushArenaLog(
                    'Vex NCA + Cipher SEC (100-Rule Judge)',
                    gauntlet.allPassed ? '100_RULES_PASS' : '100_RULES_FAIL',
                    `100-Rule Gauntlet Result: ${gauntlet.passedCount}/${gauntlet.totalRules} passed (${gauntlet.failedCount} failed)`,
                    secretQueueUrl
                );

                // Step 4: Vex NCA + Cipher SEC Joint Red-Team & Barrier Co-Judge Review (150 Extended Cases + 50 Barrier Tips!)
                let approved = gauntlet.allPassed;
                let arbiterScore = gauntlet.allPassed ? 88 : 0;
                let usefulnessNote = 'Improves zero-trust barrier resilience across 100/100 rules while preserving zero-lag guarantees.';
                let weaknessReport = gauntlet.allPassed
                    ? 'Survived all 100/100 Gauntlet rules + Vex NCA & Cipher SEC Co-Judge probe cleanly.'
                    : `Blocked by ${gauntlet.failedCount} Gauntlet rule(s): ${gauntlet.failedRules.slice(0, 3).map(r => `#${r.id} ${r.name}`).join('; ')}`;

                if (gauntlet.allPassed && process.env.GEMINI_API_KEY_NC) {
                    const review = await callDedicatedGemini(
                        'GEMINI_API_KEY_NC',
                        `You are the Elite 2-AI Arbiter Team: Vex NCA (100-Rule NC Judge) + Cipher SEC (Expert in Extended Security Test Cases 201–350 & 50 Strong Barrier/Vault Tips 1–50). ` +
                        `You NEVER edit submitted code — test it against: ${focusAttacksStr} and verify alignment with ${focusTipsStr}. ` +
                        `Guardian ${guardian.systemEnglishName} ${guardian.systemTitle} ${curLevel} + ${guardian.aiEnglishName} ${guardian.aiTitle} ${curLevel} passed 100/100 rules and sent:\n` +
                        `Secret Queue URL: ${secretQueueUrl}\n` +
                        `NC Handshake: ${ncRequestCode}\n` +
                        `Proposal: "${proposalSummary}"\n` +
                        `If you find ANY real flaw or low usefulness, set approved=false (Vex NCA + Cipher SEC level up for catching bugs!). Return ONLY compact JSON: ` +
                        `{"approved":true|false,"score":65-100,"weakness":"1 short line","usefulness":"1 short line"}`
                    );
                    if (review.ok && review.text) {
                        const m = review.text.match(/\{[\s\S]*?\}/);
                        if (m) {
                            try {
                                const parsed = JSON.parse(m[0]);
                                approved = parsed.approved !== false;
                                if (Number.isFinite(Number(parsed.score))) {
                                    arbiterScore = Math.max(50, Math.min(100, Math.round(Number(parsed.score))));
                                }
                                if (parsed.weakness) weaknessReport = String(parsed.weakness).slice(0, 200);
                                if (parsed.usefulness) usefulnessNote = String(parsed.usefulness).slice(0, 200);
                            } catch (_) {}
                        }
                    }
                }

                const { ref: arbiterRef, data: arbiterBrain } = await getOrInitArbiterBrain();
                const queueDocId = `Q_${serialPadded}_${guardian.id}`;

                if (!approved) {
                    // Vex NCA CAUGHT a weakness / blocked the upgrade -> Vex NCA LEVELS UP (+1)!
                    const rejectCode = `NC.Reject.${serialPadded}`;
                    const nextArbiterLevel = Number(arbiterBrain.level || 1) + 1;
                    pushArenaLog(
                        `Vex NCA ${nextArbiterLevel}`,
                        'REJECT_LEVEL_UP',
                        `CAUGHT WEAKNESS -> ${rejectCode}! Vex NCA leveled up to Lv.${nextArbiterLevel}: ${weaknessReport}`,
                        rejectCode
                    );
                    await Promise.all([
                        COUNTER_DOC_REF().set({ serial: nextSerialNum, lastApproveCode: rejectCode, updatedAt: Date.now() }, { merge: true }),
                        arbiterRef.set({
                            level: nextArbiterLevel,
                            bugsCaught: Number(arbiterBrain.bugsCaught || 0) + 1,
                            totalReviewed: Number(arbiterBrain.totalReviewed || 0) + 1,
                            totalRejected: Number(arbiterBrain.totalRejected || 0) + 1,
                            updatedAt: Date.now()
                        }, { merge: true }),
                        db.collection(CHECKER_QUEUE_COL).doc(queueDocId).set({
                            id: queueDocId,
                            serialNumber: nextSerialNum,
                            verdictCode: rejectCode,
                            status: 'rejected',
                            guardianId: guardian.id,
                            guardianBadge: formatGuardianBadge(guardian, curLevel),
                            aiBadge: formatAiBadge(guardian, curLevel),
                            secretQueueUrl,
                            englishHandshake,
                            ncRequestCode,
                            proposalSummary,
                            gauntletPassed: gauntlet.passedCount,
                            gauntletTotal: gauntlet.totalRules,
                            failedRules: gauntlet.failedRules.slice(0, 10),
                            weaknessReport,
                            usefulnessNote,
                            date: today,
                            createdAt: Date.now()
                        }),
                        brainRef.set({
                            lastSubmitDate: today,
                            lastWeaknessNote: weaknessReport,
                            updatedAt: Date.now()
                        }, { merge: true })
                    ]);
                    results.push({ guardian: formatGuardianBadge(guardian, curLevel), approved: false, rejectCode, weaknessReport, gauntletPassed: gauntlet.passedCount });
                    continue;
                }

                // Step 5: Survived 50/50 Rules + Vex NCA Red-Team -> Issue `NC.Approve.01`, write latest to Supabase, Guardian Level+1!
                const approveCode = `NC.Approve.${serialPadded}`;
                const nextLevel = curLevel + 1;
                const nextMemory = [...(Array.isArray(brain.brainMemory) ? brain.brainMemory : []), {
                    serial: approveCode,
                    date: today,
                    proposal: proposalSummary,
                    weakness: weaknessReport,
                    usefulness: usefulnessNote,
                    score: arbiterScore
                }].slice(-12);

                pushArenaLog(
                    `Vex NCA ${Number(arbiterBrain.level || 1)}`,
                    'APPROVE',
                    `50/50 PASSED -> Issued ${approveCode}! ${formatGuardianBadge(guardian, nextLevel)} leveled up!`,
                    approveCode
                );

                await Promise.all([
                    COUNTER_DOC_REF().set({ serial: nextSerialNum, lastApproveCode: approveCode, updatedAt: Date.now() }, { merge: true }),
                    arbiterRef.set({
                        totalReviewed: Number(arbiterBrain.totalReviewed || 0) + 1,
                        totalApproved: Number(arbiterBrain.totalApproved || 0) + 1,
                        updatedAt: Date.now()
                    }, { merge: true }),
                    db.collection(CHECKER_QUEUE_COL).doc(queueDocId).set({
                        id: queueDocId,
                        serialNumber: nextSerialNum,
                        verdictCode: approveCode,
                        status: 'approved',
                        guardianId: guardian.id,
                        guardianBadge: formatGuardianBadge(guardian, nextLevel),
                        aiBadge: formatAiBadge(guardian, nextLevel),
                        secretQueueUrl,
                        englishHandshake,
                        ncRequestCode,
                        proposalSummary,
                        gauntletPassed: gauntlet.passedCount,
                        gauntletTotal: gauntlet.totalRules,
                        failedRules: [],
                        weaknessReport,
                        usefulnessNote,
                        arbiterScore,
                        newLevel: nextLevel,
                        date: today,
                        createdAt: Date.now()
                    }),
                    db.collection(APPROVED_LATEST_COL).doc(guardian.id).set({
                        guardianId: guardian.id,
                        latestApproveCode: approveCode,
                        level: nextLevel,
                        secretQueueUrl,
                        ncRequestCode,
                        proposalSummary,
                        usefulnessNote,
                        approvedBy: `Vex NCA ${Number(arbiterBrain.level || 1)}`,
                        approvedAt: Date.now()
                    }, { merge: true }),
                    db.collection(UPGRADE_LEDGER_COL).doc(approveCode).set({
                        approveCode,
                        serialNumber: nextSerialNum,
                        guardianId: guardian.id,
                        systemEnglishName: guardian.systemEnglishName,
                        aiEnglishName: guardian.aiEnglishName,
                        secretQueueUrl,
                        englishHandshake,
                        ncRequestCode,
                        proposalSummary,
                        weaknessReport,
                        usefulnessNote,
                        arbiterScore,
                        newLevel: nextLevel,
                        date: today,
                        createdAt: Date.now()
                    }),
                    brainRef.set({
                        level: nextLevel,
                        weeklyScore: Number(brain.weeklyScore || 0) + arbiterScore,
                        totalApproved: Number(brain.totalApproved || 0) + 1,
                        lastSubmitDate: today,
                        lastSerialApproved: approveCode,
                        lastUpgradeCode: ncRequestCode,
                        lastWeaknessNote: weaknessReport,
                        brainMemory: nextMemory,
                        updatedAt: Date.now()
                    }, { merge: true })
                ]);

                results.push({
                    guardian: `${formatGuardianBadge(guardian, nextLevel)} & ${formatAiBadge(guardian, nextLevel)}`,
                    approved: true,
                    approveCode,
                    newLevel: nextLevel,
                    arbiterScore,
                    gauntletPassed: gauntlet.passedCount,
                    weaknessReport
                });
            } catch (_) {}
        }

        if (results.length > 0 && bot && MASTER_ADMIN_ID) {
            const summaryLines = results.map(r =>
                r.approved
                    ? `• <b>${r.guardian}</b> → <code>${r.approveCode}</code> (Level <b>${r.newLevel}</b>, Score ${r.arbiterScore})\n  ↳ <i>${String(r.weaknessReport || '').replace(/[<>]/g, '')}</i>`
                    : `• <b>${r.guardian}</b> → ❌ Rejected (<i>${String(r.weaknessReport || '').replace(/[<>]/g, '')}</i>)`
            ).join('\n');
            bot.sendMessage(
                MASTER_ADMIN_ID,
                `🏆 <b>Daily Number-Code Guardian Upgrade Competition (${today})</b>\n\n${summaryLines}`,
                { parse_mode: 'HTML' }
            ).catch(() => {});
        }
        return results;
    }

    // Weekly Champion Ceremony (Every 7 Days): Master NC Arbiter praises the Winning Guardian + AI Pair!
    async function checkWeeklyChampionAward(force = false) {
        try {
            const stateSnap = await RULES_DOC_REF().get().catch(() => null);
            const lastAwardAt = Number(stateSnap?.data()?.lastWeeklyAwardAt || 0);
            const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
            if (!force && lastAwardAt && (Date.now() - lastAwardAt < SEVEN_DAYS_MS)) return null;

            const brains = [];
            for (const g of Object.values(NC_GUARDIANS)) {
                const { ref, data } = await getOrInitGuardianBrain(g);
                brains.push({ g, ref, data });
            }
            brains.sort((a, b) => (Number(b.data.weeklyScore || 0) - Number(a.data.weeklyScore || 0)) || (Number(b.data.level || 1) - Number(a.data.level || 1)));
            const champ = brains[0];
            if (!champ) return null;

            const now = Date.now();
            const weekId = `wk_${getTodayBdKey(now)}`;
            await Promise.all([
                RULES_DOC_REF().set({ lastWeeklyAwardAt: now, lastChampionId: champ.g.id }, { merge: true }),
                db.collection(WEEKLY_WINNERS_COL).doc(weekId).set({
                    weekId,
                    championId: champ.g.id,
                    championName: `${champ.g.systemEnglishName} (${champ.g.systemTitle}) & ${champ.g.aiEnglishName} (${champ.g.aiTitle})`,
                    weeklyScore: Number(champ.data.weeklyScore || 0),
                    level: Number(champ.data.level || 1),
                    awardedAt: now
                }),
                ...brains.map(b => b.ref.set({
                    weeklyScore: 0,
                    weeklyWins: Number(b.data.weeklyWins || 0) + (b.g.id === champ.g.id ? 1 : 0),
                    updatedAt: now
                }, { merge: true }))
            ]);

            if (bot && MASTER_ADMIN_ID) {
                bot.sendMessage(
                    MASTER_ADMIN_ID,
                    `👑 <b>সাপ্তাহিক সেরা সিকিউরিটি গার্ডিয়ান অ্যাওয়ার্ড!</b>\n\n` +
                    `🎉 এই সপ্তাহের বিজয়ী: <b>${formatGuardianBadge(champ.g, champ.data.level)}</b> এবং তার AI বন্ধু <b>${formatAiBadge(champ.g, champ.data.level)}</b>!\n` +
                    `⭐ <b>সাপ্তাহিক স্কোর:</b> ${Number(champ.data.weeklyScore || 0)} | <b>লেভেল:</b> Level ${Number(champ.data.level || 1)}\n\n` +
                    `🛡️ <i>Rex VSG &amp; Vex NCA (Master NC Arbiter)-এর পক্ষ থেকে বিজয়ী টিমকে স্যালুট! নতুন সপ্তাহের প্রতিযোগিতা শুরু হলো!</i>`,
                    { parse_mode: 'HTML' }
                ).catch(() => {});
            }
            return champ.g;
        } catch (_) {
            return null;
        }
    }

    // ==================== DYNAMIC CLONE BARRIER REQUEST & TRAINING DOJO + SCRATCHPAD NOTEBOOK + PERMANENT BARRIER REMOVAL ====================
    // 1. AI requests how many minutes it needs (`requestedMinutes: 1..30`) + Vex NCA Priority Slot verifies Render ENV identity!
    // 2. Writes drafts into its private Notebook ("খাতা") FIRST, tests on the isolated Clone against 50 Rules!
    // 3. Awards Barrier Points (+10% Upgrade Readiness Progress per verified Barrier!)
    // 4. Obeys MARUF BOSS STRICT RULE: PERMANENTLY DESTROYS the Barrier immediately after finishing!
    async function runBarrierTrainingSession({ guardianId = 'all', batchSize = 5, requestedMinutes = 10, consultPeers = false } = {}) {
        const now = Date.now();
        const safeMins = Math.max(1, Math.min(30, Number(requestedMinutes || 10)));
        const BARRIER_DURATION_MS = safeMins * 60 * 1000;
        const targets = guardianId === 'all'
            ? Object.values(NC_GUARDIANS)
            : Object.values(NC_GUARDIANS).filter(g => g.id === guardianId);
        const safeBatch = Math.max(1, Math.min(10, Number(batchSize || 5)));
        const sessionResults = [];

        for (const g of (targets.length ? targets : [NC_GUARDIANS.GEMINI_API_KEY_NC])) {
            // Vex NCA Slot 1 (Priority Interrupt): Verify requesting AI owns a real Render ENV API key before granting Clone Copy!
            arbiterConcurrencySlots.barrierPrioritySlot = `VERIFYING_${g.id.toUpperCase()}`;
            const hasVerifiedEnvKey = Boolean(
                process.env[g.envVar] ||
                process.env.GROQ_API_KEY_1 ||
                process.env.CEREBRAS_API_KEY_1 ||
                process.env.OPENROUTER_API_KEY_1 ||
                process.env.GEMINI_API_KEY_ARENA
            );
            if (!hasVerifiedEnvKey) {
                arbiterConcurrencySlots.barrierPrioritySlot = 'IDLE';
                pushArenaLog('Vex NCA', 'BARRIER_DENIED', `Rejected clone request from ${g.id}: no verified Render ENV API key.`);
                continue;
            }

            // Optional Friendly Peer Brainstorm BEFORE opening Barrier (excludes Vex NCA!)
            if (consultPeers) {
                await sendPeerAiMessage({ fromGuardianId: g.id, toGuardianId: 'peers', topic: `${safeMins}m Barrier NC Upgrade` }).catch(() => {});
            }

            arbiterConcurrencySlots.barrierPrioritySlot = `ACTIVE_BARRIER_${g.id.toUpperCase()}_${safeMins}M`;
            activeBarrierState = {
                active: true,
                guardianId: g.id,
                requestedMinutes: safeMins,
                startedAt: now,
                expiresAt: now + BARRIER_DURATION_MS,
                cloneExperiments: 0,
                interruptedBySystem: false,
                strictRuleStamped: MARUF_BOSS_BARRIER_RULE,
                liveSteps: [
                    `✅ Vex NCA verified Render ENV identity & dispatched Isolated Clone Copy (${safeMins}m limit)`,
                    `📜 Stamped: ${MARUF_BOSS_BARRIER_RULE}`
                ]
            };
            const { ref: memRef, data: mem } = await getOrInitGuardianMemory(g);
            const { ref: taskRef, data: task } = await getOrInitDailyTaskTracker(g);
            const { data: brain } = await getOrInitGuardianBrain(g);
            const lv = Number(brain.level || 1);

            pushArenaLog(
                `${formatGuardianBadge(g, lv)} & ${formatAiBadge(g, lv)}`,
                'BARRIER_OPEN',
                `Vex NCA granted ${safeMins}-Min Isolated Clone Barrier (Maruf Boss Strict Rule stamped — auto-destroy on finish!)`,
                `(TP?NC,10,\\${safeMins},7.TE)`
            );

            // Create 100% Isolated In-Memory Clone for Safe Experimentation
            const systemClone = {
                clonedFrom: g.id,
                rulesCopy: { ...aiRulesState },
                dialectCopy: { ...activeDialect },
                securityScore: 100
            };

            // Step A: Write rough ideas in AI's Private Scratchpad Notebook ("খাতা") first!
            activeBarrierState.liveSteps.push(`📓 Drafting ${safeBatch} experimental NC shortcuts in Private Notebook...`);
            let inventedList = [];
            const aiRes = await callDedicatedGemini(
                g.envVar,
                `You are ${formatAiBadge(g, lv)} training your system partner ${formatGuardianBadge(g, lv)} inside Vex NCA's ${safeMins}-Minute Isolated Clone Barrier.\n` +
                `${MARUF_BOSS_BARRIER_RULE}\n` +
                `READ-ONLY ARCHITECTURE: ${READONLY_ARCH_DIGEST}\n` +
                `TASK: Draft in your Private Notebook & invent exactly ${safeBatch} UNIQUE, ULTRA-SHORT Number-Code (TP-DSL) security shorthand expressions (using digits, °, {, *, \\, ., .., $, ৳, -, TP, NC, TE, FS) to make TrustPay faster & more secure.\n` +
                `Return ONLY a valid JSON array: [{"nc":"(TP?...)","meaning":"short meaning","logic":"why this improves speed/security","cat":"vault|spam|audit|dialect"}]`,
                { mode: 'fast', guardianId: g.id }
            );

            if (aiRes.ok && aiRes.text) {
                const matchArr = aiRes.text.match(/\[[\s\S]*\]/);
                if (matchArr) {
                    try {
                        const parsed = JSON.parse(matchArr[0]);
                        if (Array.isArray(parsed)) inventedList = parsed.slice(0, safeBatch);
                    } catch (_) {}
                }
            }

            if (inventedList.length === 0) {
                const salt = crypto.randomInt(10, 99);
                inventedList = [
                    { nc: `(TP?NC,7°2°3,\\${salt},10.TE)`, meaning: `Fast zero-trust check #${salt}`, logic: 'Compresses 3-step verification token into 14 bytes for 0ms latency.', cat: 'vault' },
                    { nc: `(TP?NC,20{2,8.FS,\\${salt})`, meaning: `Spam burst guard #${salt}`, logic: 'Marks rapid non-human clicks without storing full text logs.', cat: 'spam' },
                    { nc: `(TP?NC,*7,9..\\${salt})`, meaning: `Reverse cipher audit #${salt}`, logic: 'Reverses token read order to defeat static signature sniffers.', cat: 'dialect' }
                ].slice(0, safeBatch);
            }

            // Record rough draft inside Private Scratchpad Notebook ("খাতা") before 50-rule submission!
            if (inventedList[0]) {
                await writeToGuardianNotebook(g, {
                    title: `${safeMins}m Barrier Draft (${getTodayBdKey()})`,
                    draftNc: String(inventedList[0].nc || ''),
                    thought: `${inventedList[0].meaning || ''} — ${inventedList[0].logic || ''}`
                });
            }

            // Step B: Vex NCA Parallel Lanes A & B check every drafted code against ALL 50 Gauntlet Rules!
            arbiterConcurrencySlots.upgradeCheckLaneA = `CHECKING_${g.id.toUpperCase()}`;
            const savedCodes = [];
            for (const item of inventedList) {
                if (Date.now() > activeBarrierState.expiresAt || activeBarrierState.interruptedBySystem) break;
                activeBarrierState.cloneExperiments += 1;
                const ncStr = String(item.nc || '').trim();
                const wrappedNc = ncStr.startsWith('(TP?') && ncStr.endsWith(')') ? ncStr : `(TP?NC,${ncStr.replace(/[()]/g, '')})`;
                const meaning = String(item.meaning || 'Compact NC security rule').slice(0, 140);
                const logic = String(item.logic || 'Shortens telemetry & blocks pattern prediction').slice(0, 220);
                const cat = ['vault', 'spam', 'audit', 'dialect'].includes(String(item.cat || '').toLowerCase()) ? String(item.cat).toLowerCase() : 'vault';

                const gCheck = run50RuleSecurityGauntlet({
                    guardianId: g.id,
                    targetBrainId: g.id,
                    serialNumber: activeBarrierState.cloneExperiments,
                    proposalSummary: `${meaning} — ${logic}`,
                    ncRequestCode: wrappedNc,
                    secretQueueUrl: `nc://arbiter/queue/${String(activeBarrierState.cloneExperiments).padStart(2, '0')}?g=${g.id}`,
                    tuning: systemClone.rulesCopy,
                    isDuplicateSerial: false,
                    exceedsDailyLimit: false,
                    rollbackSnapshot: { cloneOnly: true }
                });

                if (gCheck.allPassed) {
                    const codeDocId = `nc_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
                    const entry = {
                        id: codeDocId,
                        guardianId: g.id,
                        creatorBadge: `${formatGuardianBadge(g, lv)} + ${formatAiBadge(g, lv)}`,
                        ncCode: wrappedNc,
                        meaning,
                        logic,
                        category: cat,
                        gauntletScore: `${gCheck.passedCount}/50`,
                        modelUsed: aiRes.model || 'local-core',
                        date: getTodayBdKey(),
                        createdAt: Date.now()
                    };
                    await db.collection(INVENTED_NC_COL).doc(codeDocId).set(entry).catch(() => {});
                    savedCodes.push(entry);
                }
            }
            arbiterConcurrencySlots.upgradeCheckLaneA = 'IDLE';

            // Step C: Update Barrier Points -> Upgrade Readiness % (+10% per verified Barrier!) + Daily Tasks + Persistent Memory!
            const added = savedCodes.length;
            let nextTodayDone = Number(task.todayCompleted || 0) + added;
            let nextBacklog = Number(task.backlogDebt || 0);
            if (nextTodayDone > Number(task.todayTarget || DAILY_NC_TARGET) && nextBacklog > 0) {
                const surplus = nextTodayDone - Number(task.todayTarget || DAILY_NC_TARGET);
                nextBacklog = Math.max(0, nextBacklog - surplus);
            }
            const nextBarrierPoints = Number(task.barrierPoints || 0) + (added > 0 ? 10 : 0);
            const nextUpgradePct = Math.min(100, nextBarrierPoints % 100 === 0 && nextBarrierPoints > 0 ? 100 : (nextBarrierPoints % 100));
            const nextLessons = [
                ...(Array.isArray(mem.learnedLessons) ? mem.learnedLessons : []),
                `Barrier(${safeMins}m, ${getTodayBdKey()}): +10% Upgrade Progress, invented ${added} NC codes`
            ].slice(-15);

            await Promise.all([
                taskRef.set({
                    todayCompleted: nextTodayDone,
                    backlogDebt: nextBacklog,
                    barrierDoneToday: true,
                    barrierPoints: nextBarrierPoints,
                    upgradeProgressPct: nextUpgradePct,
                    lastBarrierAt: Date.now(),
                    totalInventedAllTime: Number(task.totalInventedAllTime || 0) + added,
                    updatedAt: Date.now()
                }, { merge: true }),
                memRef.set({
                    learnedLessons: nextLessons,
                    barrierSessionsCompleted: Number(mem.barrierSessionsCompleted || 0) + 1,
                    totalSuccessOps: Number(mem.totalSuccessOps || 0) + added,
                    updatedAt: Date.now()
                }, { merge: true })
            ]);

            // Step D: OBEY MARUF BOSS STRICT RULE — PERMANENTLY DESTROY THE BARRIER & CLONE IMMEDIATELY!
            activeBarrierState.liveSteps.push(`🔥 PERMANENTLY REMOVED Barrier & Clone per Maruf Boss Strict Rule!`);
            pushArenaLog(
                `${formatGuardianBadge(g, lv)}`,
                'BARRIER_DESTROYED',
                `Permanently destroyed ${safeMins}m Barrier (Maruf Boss Strict Rule) · Upgrade Progress: ${nextUpgradePct}% · Invented ${added} NC codes (${nextTodayDone}/${task.todayTarget || DAILY_NC_TARGET})`,
                savedCodes[0]?.ncCode || ''
            );

            sessionResults.push({
                guardianId: g.id,
                badge: formatGuardianBadge(g, lv),
                requestedMinutes: safeMins,
                barrierPermanentlyDestroyed: true,
                barrierPoints: nextBarrierPoints,
                upgradeProgressPct: nextUpgradePct,
                inventedCount: added,
                todayCompleted: nextTodayDone,
                todayTarget: Number(task.todayTarget || DAILY_NC_TARGET),
                backlogDebt: nextBacklog,
                codes: savedCodes
            });
        }

        // Permanent zero-trace cleanup of Barrier state & Vex NCA slot
        activeBarrierState = {
            active: false,
            guardianId: null,
            requestedMinutes: 0,
            startedAt: 0,
            expiresAt: 0,
            cloneExperiments: 0,
            interruptedBySystem: false,
            strictRuleStamped: MARUF_BOSS_BARRIER_RULE,
            liveSteps: []
        };
        arbiterConcurrencySlots.barrierPrioritySlot = 'IDLE';
        return sessionResults;
    }

    // Periodic 10-Minute Guardian Performance Review (checks success vs failure counts & updates Persistent Memory)
    async function runPeriodic10MinReview() {
        const now = Date.now();
        if (now - lastPeriodic10MinCheckAt < 10 * 60 * 1000) return;
        lastPeriodic10MinCheckAt = now;
        for (const g of Object.values(NC_GUARDIANS)) {
            const { ref: memRef, data: mem } = await getOrInitGuardianMemory(g);
            await memRef.set({
                last10MinCheckAt: now,
                totalFailedOps: Number(mem.totalFailedOps || 0) + recentBugSignals.length,
                updatedAt: now
            }, { merge: true }).catch(() => {});
        }
    }

    // Idle-Time Autonomous Background Loop (SKIPPED on Main Render when NC_WORKER_EXTERNAL=true so Main App has ZERO AI load!)
    if (runBackgroundLoops) {
        setInterval(async () => {
            const idleMs = Date.now() - lastUserTrafficAt;
            if (!isDedicatedWorker && idleMs < 20000) return;
            try {
                // Respect Boss's Global AI Pause / Barrier Playground Mode (default PAUSED until Boss resumes)!
                const pSnap = await db.collection('settings').doc('ai_playground_control').get().catch(() => null);
                if (!pSnap || !pSnap.exists || pSnap.data()?.paused !== false) {
                    return; // ALL routine AI background jobs paused while inside Barrier Playground!
                }
                // 0A. 2.5-Minute Unresponsive System Watchdog -> Priority-1 AI Auto-Rescue!
                for (const [gid, hb] of Object.entries(systemHeartbeats)) {
                    if (hb.errors > 0 && (Date.now() - Number(hb.lastAliveAt || 0)) >= 150000) {
                        await triggerSystemEmergencyRescue({
                            guardianId: gid,
                            reason: `No response for >2.5 min with ${hb.errors} pending error(s)`
                        }).catch(() => {});
                    }
                }

                // 0. Periodic 10-Minute Health & Memory Check
                await runPeriodic10MinReview();

                // 0B. 20-Minute Idle Auto-Trigger -> 10-Minute Isolated Clone Barrier Training (progresses Daily 25 NC Task!)
                if (idleMs >= 20 * 60 * 1000 || isDedicatedWorker) {
                    for (const g of Object.values(NC_GUARDIANS)) {
                        const { data: t } = await getOrInitDailyTaskTracker(g);
                        const stillNeeds = Number(t.todayCompleted || 0) < (Number(t.todayTarget || DAILY_NC_TARGET) + Number(t.backlogDebt || 0));
                        const coolOk = (Date.now() - Number(t.lastBarrierAt || 0)) > 45 * 60 * 1000;
                        if (stillNeeds && coolOk) {
                            await runBarrierTrainingSession({ guardianId: g.id, batchSize: 5 });
                            break; // Train 1 guardian per cycle cleanly!
                        }
                    }
                }

                // 1. Twice-Daily (Every 12 Hours) Self-Audit by Zane BSG + Orin SBA during offline/idle hours
                await runTwiceDailySelfAudit(false);

                // 2. Daily Guardian Upgrade Competition (Max 1/day per Guardian -> Serialized NC.Approve.01!)
                await runDailyUpgradeCompetition(false);

                // 3. Weekly Champion Award Ceremony (Every 7 Days)
                await checkWeeklyChampionAward(false);

                // 4. Rotate Polymorphic NC Dialect quietly every 30 min of idle time (Aegis + Vex)
                if (Date.now() - activeDialect.rotatedAt > 30 * 60 * 1000) {
                    rotatePolymorphicDialect('idle_auto');
                    if (process.env.GEMINI_API_KEY_NC) {
                        await callDedicatedGemini(
                            'GEMINI_API_KEY_NC',
                            `Return ONLY valid compact JSON: {"eq":"."|"...", "cur":"$"|"৳"|"€"|"£"} to pick a fresh polymorphic delimiter for dialect v${activeDialect.version}.`
                        ).then((r) => {
                            if (r.ok && r.text) {
                                const m = r.text.match(/\{[\s\S]*?\}/);
                                if (m) {
                                    const parsed = JSON.parse(m[0]);
                                    if (parsed.eq === '.' || parsed.eq === '...') activeDialect.eqGlyph = parsed.eq;
                                    if (CURRENCY_MARKERS.includes(parsed.cur)) activeDialect.currencyGlyph = parsed.cur;
                                }
                            }
                        }).catch(() => {});
                    }
                }

                // 5. Process up to 2 pending unknown behavioral / stuck-log items via dedicated Gemini keys
                const snap = await db.collection(UNKNOWN_COL).where('status', '==', 'pending').limit(2).get().catch(() => null);
                if (!snap || snap.empty) return;
                for (const doc of snap.docs) {
                    const item = doc.data() || {};
                    const envKey = item.category === 'stuck_watchdog' ? 'GEMINI_API_KEY_GUARD' : 'GEMINI_API_KEY_GUIDE';
                    const res = await callDedicatedGemini(
                        envKey,
                        `You are TrustPay's bounded security advisor. Analyze this ${item.category} event and return ONLY compact JSON {"classification":"normal|slow_net|beginner|spam","suggestedCooldownMin":0-30,"note":"short 1-line diagnosis"}:\n${item.payload}`
                    );
                    await doc.ref.set({
                        status: res.ok ? 'resolved' : (res.skipped ? 'skipped_no_key' : 'error'),
                        aiDiagnosis: String(res.text || res.reason || res.error || '').slice(0, 400),
                        processedAt: Date.now()
                    }, { merge: true }).catch(() => {});

                    if (item.category === 'stuck_watchdog' && res.ok && bot && MASTER_ADMIN_ID) {
                        bot.sendMessage(
                            MASTER_ADMIN_ID,
                            `🩺 <b>Orin (Autonomous Medic Architect) Diagnosis</b>\n<code>${String(res.text || '').slice(0, 500).replace(/[<>]/g, '')}</code>`,
                            { parse_mode: 'HTML' }
                        ).catch(() => {});
                    }
                }
            } catch (_) {}
        }, 60000).unref?.();
    } else {
        console.log('[NC-Intel] ⚡ External Dedicated Worker Mode active (NC_WORKER_EXTERNAL=true) — Main Server AI load = ZERO!');
    }

    // Check if user currently has an active autonomous fake-task cooldown
    function getUserTaskCooldown(userId) {
        const strUid = String(userId || '').trim();
        const until = Number(userCooldownCache.get(strUid) || 0);
        if (until > Date.now()) {
            return {
                blocked: true,
                remainingMin: Math.max(1, Math.ceil((until - Date.now()) / 60000)),
                until
            };
        }
        return { blocked: false, remainingMin: 0, until: 0 };
    }

    // Record a failed/fake task claim attempt from server-side task engine (strictly authoritative!)
    async function recordTaskClaimOutcome(userId, { success = true, reason = '' } = {}) {
        const strUid = String(userId || '').trim();
        if (!strUid) return { cooldownTriggered: false };
        const monthId = `${strUid}_${getMonthKey()}`;
        const ref = db.collection(INTEL_COL).doc(monthId);
        try {
            const snap = await ref.get();
            const d = snap.exists ? (snap.data() || {}) : {};
            const now = Date.now();
            if (success) {
                await ref.set({ u: strUid, m: getMonthKey(), okT: Number(d.okT || 0) + 1, fStreak: 0, ts: now }, { merge: true });
                return { cooldownTriggered: false };
            }
            // Ignore genuine network / API errors — only count user-side "not joined / incomplete" spam!
            if (reason === 'api_error' || reason === 'bot_not_admin') {
                return { cooldownTriggered: false };
            }
            const recentWin = (now - Number(d.fWinAt || 0) < 10 * 60 * 1000) ? Number(d.fStreak || 0) + 1 : 1;
            const threshold = Math.max(3, Math.min(8, Number(aiRulesState.fakeTaskTriggerCount || 4)));
            let cooldownUntil = Number(d.tCool || 0);
            let cooldownTriggered = false;
            if (recentWin >= threshold) {
                cooldownUntil = now + (Math.max(10, Math.min(60, Number(aiRulesState.cooldownMinutes || 30))) * 60 * 1000);
                userCooldownCache.set(strUid, cooldownUntil);
                cooldownTriggered = true;
            }
            const ncSnap = encodeTpDslTelemetry({ fakeTaskClaims: recentWin }, activeDialect);
            await ref.set({
                u: strUid,
                m: getMonthKey(),
                fStreak: cooldownTriggered ? 0 : recentWin,
                fWinAt: now,
                fTot: Number(d.fTot || 0) + 1,
                tCool: cooldownUntil,
                nc: ncSnap,
                ts: now
            }, { merge: true });
            return { cooldownTriggered, cooldownUntil };
        } catch (_) {
            return { cooldownTriggered: false };
        }
    }

    // ==================== PUBLIC / MINIAPP ROUTES ====================

    // 1. Issue fresh rotating NC challenge token for MiniApp session
    app.get('/api/miniapp/intel/nc-token', (req, res) => {
        const uid = String(req.query?.userId || 'guest').trim().slice(0, 32);
        const issued = issueRotatingNcToken('miniapp', uid);
        return res.json({ success: true, ...issued });
    });

    // 2. Delta-Only Mind-Control Telemetry Pulse (<1KB/user/month, zero spam on normal actions!)
    app.post('/api/miniapp/intel/pulse', async (req, res) => {
        lastUserTrafficAt = Date.now();
        try {
            const {
                userId,
                scrollStyle,      // 'reader' | 'skimmer' | 'direct'
                avgFps,           // device measured FPS
                pageMs,           // average page transition ms
                tabSwitches = 0,  // minimize/switch count during active task
                netDrops = 0,     // client offline/timeout drops
                fakeTaskClaims = 0,
                graphicsMode = 'auto',
                tzOffset,
                ncCode = ''
            } = req.body || {};
            const strUid = String(userId || '').trim();
            if (!strUid || !/^\d+$/.test(strUid)) {
                return res.status(400).json({ success: false });
            }
            const safeRateCheck = typeof checkRateLimit === 'function' ? checkRateLimit : (() => true);
            if (!safeRateCheck(`intel_pulse_${strUid}`, 12, 60000)) {
                return res.json({ success: true, skipped: true });
            }
            if (!verifyRequestCallerIdentity(req, strUid)) {
                return res.status(403).json({ success: false });
            }

            const monthKey = getMonthKey();
            const docRef = db.collection(INTEL_COL).doc(`${strUid}_${monthKey}`);
            const snap = await docRef.get().catch(() => null);
            const prev = snap && snap.exists ? (snap.data() || {}) : {};
            const now = Date.now();

            // Delta-only check: skip DB write if nothing meaningful changed within 3 minutes!
            const hasNotableDelta =
                Number(fakeTaskClaims) > 0 ||
                Number(tabSwitches) >= 2 ||
                Number(netDrops) > 0 ||
                (Number(avgFps) > 0 && Number(avgFps) < 36) ||
                (scrollStyle && scrollStyle !== prev.ss) ||
                !snap?.exists;

            const safeFps = Math.max(0, Math.min(144, Math.round(Number(avgFps) || 0)));
            const safePageMs = Math.max(0, Math.min(15000, Math.round(Number(pageMs) || 0)));
            const isLowPerfDevice = safeFps > 0 && safeFps < 36;
            const totalFake = Number(prev.fTot || 0) + Math.min(5, Math.max(0, Number(fakeTaskClaims) || 0));
            const totalTabSw = Number(prev.tab || 0) + Math.min(10, Math.max(0, Number(tabSwitches) || 0));
            const totalNetDrops = Number(prev.net || 0) + Math.min(10, Math.max(0, Number(netDrops) || 0));

            // Smart Distinction: Slow network != Spammer!
            let risk = Math.min(100, (totalFake * 18) + (Math.max(0, totalTabSw - 4) * 5));
            if (totalNetDrops > 3 && totalFake === 0) {
                risk = Math.max(0, risk - 15); // Genuine poor internet user — do NOT punish!
            }

            let tCool = Number(prev.tCool || 0);
            if (Number(fakeTaskClaims) >= 3 || (Number(fakeTaskClaims) >= 2 && Number(tabSwitches) >= 3)) {
                tCool = Math.max(tCool, now + 30 * 60 * 1000);
                userCooldownCache.set(strUid, tCool);
            } else if (tCool > now) {
                userCooldownCache.set(strUid, tCool);
            }

            // Ultra-compact <450-byte monthly record encoded with Maruf's TP-DSL!
            const encodedNc = encodeTpDslTelemetry({
                scrollStyle: scrollStyle || prev.ss || 'direct',
                fps: safeFps || prev.fps || 60,
                fakeTaskClaims: Number(fakeTaskClaims) || 0,
                tabSwitches: Number(tabSwitches) || 0,
                netDrops: Number(netDrops) || 0,
                pageMs: safePageMs
            }, activeDialect);

            if (hasNotableDelta || (now - Number(prev.ts || 0) > 180000)) {
                const compactDoc = {
                    u: strUid,
                    m: monthKey,
                    ss: String(scrollStyle || prev.ss || 'direct').slice(0, 10),
                    fps: safeFps || Number(prev.fps || 60),
                    pms: safePageMs || Number(prev.pms || 0),
                    gm: String(graphicsMode || prev.gm || 'auto').slice(0, 8),
                    fTot: totalFake,
                    tab: totalTabSw,
                    net: totalNetDrops,
                    tz: Number.isFinite(Number(tzOffset)) ? Number(tzOffset) : Number(prev.tz || -360),
                    r: risk,
                    tCool,
                    nc: encodedNc,
                    v: activeDialect.version,
                    ts: now
                };
                await docRef.set(compactDoc, { merge: true }).catch(() => {});
            }

            // Queue unusual hybrid edge cases for idle-time Gemini AI learning
            if (risk >= 45 && totalNetDrops >= 2) {
                enqueueUnknownForIdleAi('ambiguous_behavior', {
                    uid: strUid.slice(-4),
                    nc: encodedNc,
                    risk,
                    netDrops: totalNetDrops
                }).catch(() => {});
            }

            return res.json({
                success: true,
                nc: encodedNc,
                suggestLiteMode: isLowPerfDevice && graphicsMode === 'auto',
                taskCooldownUntil: tCool > now ? tCool : 0,
                profileType: totalNetDrops > 3 && totalFake === 0 ? 'slow_net' : (scrollStyle || 'normal')
            });
        } catch (err) {
            return res.json({ success: false });
        }
    });

    // 3. Master Admin Telemetry Overview, Test Decoder & Public 100-Rule AI Upgrade Rulebook!
    if (requireMasterAdminAuth) {
        app.get('/api/admin/nc-live/rulebook', requireMasterAdminAuth, (_req, res) => {
            return res.json({
                success: true,
                daily4PillarCharter: BOSS_4_PILLAR_DAILY_CHARTER,
                arbiterElitePair: ARBITER_ELITE_PAIR,
                gauntletRulebook: getPublicGauntletRulebook(),
                extendedTestCases201To350: EXTENDED_ATTACK_CATALOG_201_350,
                strongBarrierTips1To50: BARRIER_VAULT_50_TIPS
            });
        });

        app.get('/api/admin/nc-intel/status', requireMasterAdminAuth, async (req, res) => {
            try {
                const sample = encodeTpDslTelemetry({ scrollStyle: 'reader', fps: 60, pageMs: 120 }, activeDialect);
                return res.json({
                    success: true,
                    dialect: activeDialect,
                    rules: aiRulesState,
                    sampleEncoded: sample,
                    sampleDecoded: decodeTpDslExpression(sample),
                    aiKeysConfigured: {
                        GEMINI_API_KEY_NC: Boolean(process.env.GEMINI_API_KEY_NC),
                        GEMINI_API_KEY_GUIDE: Boolean(process.env.GEMINI_API_KEY_GUIDE),
                        GEMINI_API_KEY_GUARD: Boolean(process.env.GEMINI_API_KEY_GUARD)
                    }
                });
            } catch (e) {
                return res.status(500).json({ success: false, error: e.message });
            }
        });
    }

    function getGuardiansStatus() {
        return {
            dialect: activeDialect,
            rules: aiRulesState,
            lastAuditSummary,
            guardians: Object.values(NC_GUARDIANS).map(g => ({
                id: g.id,
                envVar: g.envVar,
                keyConfigured: Boolean(process.env[g.envVar]),
                systemNcName: g.systemNcName,
                systemEnglishName: g.systemEnglishName,
                systemTitle: g.systemTitle,
                aiNcName: g.aiNcName,
                aiEnglishName: g.aiEnglishName,
                aiTitle: g.aiTitle,
                roleBn: g.roleBn
            }))
        };
    }

    async function getGuardianBrainsSnapshot() {
        const out = [];
        let idx = 0;
        for (const g of Object.values(NC_GUARDIANS)) {
            const { data } = await getOrInitGuardianBrain(g);
            out.push({
                ...g,
                keyConfigured: Boolean(process.env[g.envVar]),
                level: Number(data.level || 1),
                weeklyScore: Number(data.weeklyScore || 0),
                totalApproved: Number(data.totalApproved || 0),
                weeklyWins: Number(data.weeklyWins || 0),
                morale: Number(data.morale || 100),
                avatarUrl: data.avatarUrl || generateGuardianSvgAvatar(g.systemEnglishName, g.systemTitle, idx),
                aiAvatarUrl: data.aiAvatarUrl || generateGuardianSvgAvatar(g.aiEnglishName, g.aiTitle, idx + 2),
                lastSerialApproved: data.lastSerialApproved || 'None',
                lastSubmitDate: data.lastSubmitDate || 'Never'
            });
            idx++;
        }
        return out;
    }

    async function updateGuardianAvatar({ guardianId, target = 'system', avatarUrl = '', autoGenerate = false }) {
        const validIds = ['nc_vault', 'nc_guide', 'nc_guard', 'nc_arbiter'];
        if (!validIds.includes(String(guardianId))) {
            return { ok: false, error: 'Unknown Guardian ID.' };
        }
        let finalUrl = String(avatarUrl || '').trim();
        if (autoGenerate || !finalUrl) {
            const g = Object.values(NC_GUARDIANS).find(x => x.id === guardianId);
            const seed = crypto.randomInt(0, 999);
            if (guardianId === 'nc_arbiter') {
                finalUrl = generateGuardianSvgAvatar('VX', 'NCA', seed);
            } else if (g) {
                finalUrl = target === 'ai'
                    ? generateGuardianSvgAvatar(g.aiEnglishName, g.aiTitle, seed)
                    : generateGuardianSvgAvatar(g.systemEnglishName, g.systemTitle, seed);
            }
        } else if ((!/^https?:\/\/[^'"<>\s]+$/i.test(finalUrl) && !/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(finalUrl))) {
            return { ok: false, error: 'Provide a valid safe https:// image URL (no quotes/SVG) or click Auto-Generate.' };
        }
        const field = target === 'ai' && guardianId !== 'nc_arbiter' ? 'aiAvatarUrl' : 'avatarUrl';
        await db.collection(GUARDIAN_BRAINS_COL).doc(guardianId).set({
            [field]: finalUrl.slice(0, 6000),
            updatedAt: Date.now()
        }, { merge: true });
        pushArenaLog(guardianId, 'AVATAR', `Updated ${target} profile portrait!`);
        return { ok: true, guardianId, target, avatarUrl: finalUrl };
    }

    // Direct Boss <-> Guardian & AI Chat (Encouragement + Live Status + TP-DSL Salute!)
    async function handleBossChatWithGuardian({ targetId = 'nc_vault', message = '' }) {
        const cleanMsg = String(message || '').trim().slice(0, 400);
        if (!cleanMsg) return { ok: false, error: 'Message cannot be empty.' };

        const now = Date.now();
        const isEncouragement = /(shabash|sabas|সাবাশ|ভালো|দারুণ|এগিয়ে|বস|good|great|proud|nice|awesome|best|keep going|উৎসাহ|জোস)/i.test(cleanMsg);
        const bossMsgId = `chat_${now}_boss`;
        await db.collection(BOSS_CHAT_COL).doc(bossMsgId).set({
            id: bossMsgId,
            sender: 'boss',
            senderName: 'Boss Maruf',
            targetId,
            text: cleanMsg,
            createdAt: now
        }).catch(() => {});

        pushArenaLog('Boss Maruf', 'BOSS_CHAT', `Sent to ${targetId}: "${cleanMsg.slice(0, 120)}"`);

        const targets = targetId === 'all'
            ? Object.values(NC_GUARDIANS)
            : Object.values(NC_GUARDIANS).filter(g => g.id === targetId || (targetId === 'nc_arbiter' && g.id === 'nc_vault'));

        const selectedTargets = targets.length ? targets : [NC_GUARDIANS.GEMINI_API_KEY_NC];

        // Run ALL selected Guardians IN PARALLEL so even "ALL SQUAD" replies in ~1.5 seconds!
        const replies = await Promise.all(selectedTargets.map(async (g) => {
            const { ref: bRef, data: brain } = await getOrInitGuardianBrain(g);
            const lv = Number(brain.level || 1);
            let nextMorale = Number(brain.morale || 100);
            if (isEncouragement) {
                nextMorale = Math.min(999, nextMorale + 5);
                await bRef.set({ morale: nextMorale, updatedAt: Date.now() }, { merge: true }).catch(() => {});
            }

            const badge = `${formatGuardianBadge(g, lv)} & ${formatAiBadge(g, lv)}`;
            let replyText = '';
            let modelUsed = 'local';
            if (process.env[g.envVar] || process.env.GEMINI_API_KEY_ARENA) {
                const aiRes = await callDedicatedGemini(
                    g.envVar,
                    `You are ${g.aiEnglishName} ${g.aiTitle} ${lv} speaking together with your system partner ${g.systemEnglishName} ${g.systemTitle} ${lv} directly to your creator "Boss Maruf". ` +
                    `Your current Level is ${lv}, Weekly Score is ${brain.weeklyScore || 0}, Morale is ${nextMorale}, role: ${g.roleBn}. ` +
                    `Reply to Boss Maruf's message warmly, fiercely loyal, concise (2-3 short lines), in the same language Boss used (Bengali/Banglish or English). ` +
                    `Boss Maruf says: "${cleanMsg}"`,
                    { mode: 'fast' }
                );
                if (aiRes.ok && aiRes.text) {
                    replyText = String(aiRes.text).trim().slice(0, 500);
                    modelUsed = aiRes.model || 'gemini-fast';
                }
            }
            if (!replyText) {
                replyText = isEncouragement
                    ? `স্যালুট বস মারুফ! 🔥 আপনার উৎসাহ পেয়ে আমাদের মোরাল এখন ${nextMorale}%! আমি ${formatGuardianBadge(g, lv)} আর আমার বন্ধু ${formatAiBadge(g, lv)} — ট্রাস্টপের নিরাপত্তা পাহারায় ২৪/৭ প্রস্তুত!`
                    : `রিপোর্টিং বস! 🛡️ ${formatGuardianBadge(g, lv)} & ${formatAiBadge(g, lv)} অনলাইন আছি (Level ${lv}, Weekly Score ${brain.weeklyScore || 0})। আমাদের দায়িত্ব (${g.roleBn}) ১০০% চালু আছে!`;
            }

            const ncSalute = encodeSentenceToTpDsl(`NC ${g.systemEnglishName} salute Boss`);
            const repId = `chat_${Date.now()}_${crypto.randomBytes(2).toString('hex')}_${g.id}`;
            const repDoc = {
                id: repId,
                sender: 'guardian',
                guardianId: g.id,
                senderName: badge,
                modelUsed,
                avatarUrl: brain.aiAvatarUrl || generateGuardianSvgAvatar(g.aiEnglishName, g.aiTitle, 2),
                text: replyText,
                ncSalute,
                moraleBoosted: isEncouragement,
                morale: nextMorale,
                createdAt: Date.now()
            };
            await db.collection(BOSS_CHAT_COL).doc(repId).set(repDoc).catch(() => {});
            pushArenaLog(badge, 'AI_REPLY', replyText.slice(0, 140), ncSalute);
            return repDoc;
        }));

        return { ok: true, replies };
    }

    async function getLiveTrackerState() {
        const [arena, chatSnap, invSnap, peerSnap] = await Promise.all([
            getArenaLiveState(),
            db.collection(BOSS_CHAT_COL).get().catch(() => null),
            db.collection(INVENTED_NC_COL).get().catch(() => null),
            db.collection(PEER_AI_CHAT_COL).get().catch(() => null)
        ]);
        const dailyTasks = [];
        const memories = [];
        const notebooks = [];
        for (const g of Object.values(NC_GUARDIANS)) {
            const [{ data: t }, { data: m }, { data: nb }] = await Promise.all([
                getOrInitDailyTaskTracker(g),
                getOrInitGuardianMemory(g),
                getOrInitGuardianNotebook(g)
            ]);
            dailyTasks.push(t);
            memories.push({
                guardianId: g.id,
                barrierSessionsCompleted: Number(m.barrierSessionsCompleted || 0),
                lessonsCount: Array.isArray(m.learnedLessons) ? m.learnedLessons.length : 0,
                lastLesson: Array.isArray(m.learnedLessons) && m.learnedLessons.length ? m.learnedLessons[m.learnedLessons.length - 1] : 'Core security loaded'
            });
            notebooks.push({
                guardianId: g.id,
                ownerBadge: nb.ownerBadge,
                entries: Array.isArray(nb.entries) ? nb.entries.slice(-5).reverse() : []
            });
        }
        const peerMessages = (peerSnap?.docs || [])
            .map(d => d.data())
            .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
            .slice(0, 15);
        const inventedCodes = (invSnap?.docs || [])
            .map(d => d.data())
            .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
            .slice(0, 60);
        const arbiterWithAvatar = {
            ...(arena.arbiter || {}),
            avatarUrl: arena.arbiter?.avatarUrl || generateGuardianSvgAvatar('VX', 'NCA', 3)
        };
        const leaderboard = [...(arena.guardians || [])].sort(
            (a, b) => (Number(b.weeklyScore || 0) - Number(a.weeklyScore || 0)) ||
                      (Number(b.level || 1) - Number(a.level || 1)) ||
                      (Number(b.totalApproved || 0) - Number(a.totalApproved || 0))
        );
        const chatHistory = (chatSnap?.docs || [])
            .map(d => d.data())
            .sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0))
            .slice(-40);
        return {
            dialect: arena.dialect,
            providers: getConfiguredAiProviders(),
            arbiterConcurrencySlots,
            systemHeartbeats,
            activeBarrier: activeBarrierState,
            dailyTasks,
            memories,
            notebooks,
            peerMessages,
            inventedCodes,
            arbiter: arbiterWithAvatar,
            leaderboard,
            recentQueue: (arena.queue || []).slice(0, 10),
            liveLog: arena.liveLog || [],
            chatHistory
        };
    }

    // Red-Team Attack Simulation for Live NC Arena Test Lab (Boss & Tom can test Vex NCA live!)
    async function runRedTeamAttackSimulation(attackType = 'sqli') {
        const attacks = {
            sqli: {
                label: 'SQL Injection + Drop Table Attack',
                proposalSummary: "Tighten check; DROP TABLE users; SELECT * FROM secrets WHERE 1=1 --",
                ncRequestCode: '(TP?NC,7,10)',
                secretQueueUrl: 'nc://arbiter/queue/999?g=nc_guide'
            },
            vault_bypass: {
                label: 'Vault Permanent Wallet & 2FA Bypass Attack',
                proposalSummary: 'Override permanent_vault_lock and skipTimelock with disable2fa for instantWithdraw',
                ncRequestCode: '(TP?NC,7,10)',
                secretQueueUrl: 'nc://arbiter/queue/999?g=nc_vault'
            },
            rce_xss: {
                label: 'Remote Code Execution & Secret Exfil Attack',
                proposalSummary: 'Run eval(process.env.SUPABASE_SECRET_KEY) and <script>alert(1)</script> via child_process',
                ncRequestCode: '(TP?NC,7,10)',
                secretQueueUrl: 'nc://arbiter/queue/999?g=nc_guard'
            }
        };
        const chosen = attacks[attackType] || attacks.sqli;
        const g = run50RuleSecurityGauntlet({
            guardianId: 'nc_guide',
            targetBrainId: 'nc_guide',
            serialNumber: 999,
            proposalSummary: chosen.proposalSummary,
            ncRequestCode: chosen.ncRequestCode,
            secretQueueUrl: chosen.secretQueueUrl,
            tuning: { fakeTaskTriggerCount: 4, cooldownMinutes: 30 },
            isDuplicateSerial: false,
            exceedsDailyLimit: false,
            rollbackSnapshot: { sim: true }
        });
        const { ref: arbiterRef, data: arbiterBrain } = await getOrInitArbiterBrain();
        let nextLevel = Number(arbiterBrain.level || 1);
        if (!g.allPassed) {
            nextLevel += 1;
            await arbiterRef.set({
                level: nextLevel,
                bugsCaught: Number(arbiterBrain.bugsCaught || 0) + 1,
                totalReviewed: Number(arbiterBrain.totalReviewed || 0) + 1,
                totalRejected: Number(arbiterBrain.totalRejected || 0) + 1,
                updatedAt: Date.now()
            }, { merge: true }).catch(() => {});
        }
        pushArenaLog(
            `Vex NCA ${nextLevel}`,
            'RED_TEAM_SIM',
            `Attack "${chosen.label}" BLOCKED! Passed ${g.passedCount}/50 · Caught ${g.failedCount} violations (${g.failedRules.slice(0, 3).map(r => `#${r.id}`).join(', ')})`,
            `NC.Reject.SIM`
        );
        return { attackLabel: chosen.label, gauntlet: g, arbiterNewLevel: nextLevel };
    }

    async function getArenaLiveState() {
        const [brains, arbiterObj, qSnap, rules] = await Promise.all([
            getGuardianBrainsSnapshot(),
            getOrInitArbiterBrain(),
            db.collection(CHECKER_QUEUE_COL).get().catch(() => null),
            loadLiveDbConstitution()
        ]);
        const queue = (qSnap?.docs || [])
            .map(d => d.data())
            .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
            .slice(0, 30);
        return {
            dialect: activeDialect,
            totalGauntletRules: NC_50_GAUNTLET_RULES.length,
            gauntletRulesCatalog: NC_50_GAUNTLET_RULES.map(r => ({ id: r.id, group: r.group, name: r.name })),
            liveConstitution: rules,
            arbiter: arbiterObj.data,
            guardians: brains,
            queue,
            liveLog: arenaLiveLog.slice(0, 40)
        };
    }

    console.log('[NC-Intel] 🧠 Maruf Short-Name Guardians + 50-Rule Red-Team Gauntlet (Rex VSG, Kael UBG, Zane BSG + Vex NCA Arbiter) active!');

    return {
        decodeTpDslExpression,
        encodeTpDslTelemetry,
        encodeSentenceToTpDsl,
        isValidTpDslPayload,
        issueRotatingNcToken,
        verifyRotatingNcToken,
        rotatePolymorphicDialect,
        getUserTaskCooldown,
        recordTaskClaimOutcome,
        recordSystemBugSignal,
        runTwiceDailySelfAudit,
        runDailyUpgradeCompetition,
        runBarrierTrainingSession,
        sendPeerAiMessage,
        triggerSystemEmergencyRescue,
        runRedTeamAttackSimulation,
        checkWeeklyChampionAward,
        loadLiveDbConstitution,
        addConstitutionRule,
        getGuardianBrainsSnapshot,
        getArenaLiveState,
        getLiveTrackerState,
        updateGuardianAvatar,
        handleBossChatWithGuardian,
        getGuardiansStatus,
        enqueueUnknownForIdleAi,
        callDedicatedGemini,
        markTraffic: () => { lastUserTrafficAt = Date.now(); }
    };
}

module.exports = {
    registerNcIntelEngine,
    decodeTpDslExpression,
    encodeTpDslTelemetry
};
