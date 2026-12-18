/**
 * ============================================================================
 * TRUSTPAY DEDICATED NC GUARDIANS WORKER SERVER (SEPARATE SERVER, SAME SUPABASE DB)
 * ============================================================================
 * Run this on a SECOND Render Service or Free Oracle Cloud VPS so Main TrustPay
 * runs at 100% light-speed with ZERO AI CPU/RAM load!
 *
 * Start Command on Server 2:  node ncGuardianWorker.js
 * On Main TrustPay Server 1:  Set ENV  NC_WORKER_EXTERNAL=true
 *
 * Required ENV on Server 2:
 *   - SUPABASE_URL
 *   - SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY)
 *   - BOT_TOKEN (for private Master DM alerts ONLY — polling is OFF, zero 409 conflict!)
 *   - MASTER_ADMIN_ID (default: 8799135330)
 *   - GEMINI_API_KEY_NC    (Aegis + Vex)
 *   - GEMINI_API_KEY_GUIDE (Kael + Nyx)
 *   - GEMINI_API_KEY_GUARD (Draven + Orin)
 */

require('dotenv').config({ override: true });
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const axios = require('axios');
const { getSupabaseFirestore } = require('./supabase_firestore_engine');
const { registerNcIntelEngine } = require('./ncIntelEngine');
const { registerNcMonitorOrchestrator, createGlobalVirusFilterMiddleware } = require('./ncMonitorOrchestrator');
const { registerNcCommunityEngine } = require('./ncCommunityEngine');

const supabaseUrl = String(process.env.SUPABASE_URL || 'https://piieczrpdqfoswerqgtl.supabase.co').trim();
const supabaseKey = String(
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_KEY ||
    process.env.SUPABASE_KEY ||
    ''
).trim();

if (!supabaseUrl || !supabaseKey) {
    throw new Error('NC_WORKER_FATAL: Missing SUPABASE_SECRET_KEY in Environment Variables.');
}

const { db } = getSupabaseFirestore({ supabaseUrl, supabaseKey });
const MASTER_ADMIN_ID = String(process.env.MASTER_ADMIN_ID || '8799135330').trim();
const BOT_TOKEN = String(process.env.BOT_TOKEN || '').trim();
const NC_ARENA_KEY = String(process.env.NC_ARENA_KEY || '').trim();

function requireArenaKey(req, res, next) {
    // Allow internal Server 1 <-> Server 2 HMAC bridge signed with shared SUPABASE_SECRET_KEY (0 extra ENV needed!)
    const intTs = String(req.headers['x-tp-internal-ts'] || '').trim();
    const intSig = String(req.headers['x-tp-internal-sig'] || '').trim();
    if (intTs && intSig && supabaseKey) {
        const ageMs = Math.abs(Date.now() - Number(intTs));
        if (Number.isFinite(ageMs) && ageMs < 90 * 1000) {
            const expected = crypto.createHmac('sha256', supabaseKey).update(`tp-s1-s2:${intTs}`).digest('hex');
            const sa = Buffer.from(intSig, 'utf8');
            const sb = Buffer.from(expected, 'utf8');
            if (sa.length === sb.length && crypto.timingSafeEqual(sa, sb)) {
                return next();
            }
        }
    }
    if (!NC_ARENA_KEY) {
        return res.status(503).json({ success: false, error: 'Set NC_ARENA_KEY in Server 2 Environment Variables to unlock Test Lab.' });
    }
    const supplied = String(req.query?.key || req.headers['x-nc-arena-key'] || '').trim();
    const a = Buffer.from(supplied, 'utf8');
    const b = Buffer.from(NC_ARENA_KEY, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return res.status(403).json({ success: false, error: 'Unauthorized NC Arena key.' });
    }
    return next();
}

// Lightweight HTTP-only Telegram DM sender (NO polling — ZERO 409 conflict with Main Bot!)
const dmBotShim = {
    async sendMessage(chatId, text, opts = {}) {
        if (!BOT_TOKEN || !chatId) return null;
        try {
            const res = await axios.post(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
                chat_id: String(chatId),
                text,
                parse_mode: opts.parse_mode || 'HTML',
                disable_web_page_preview: true
            }, { timeout: 10000 });
            return res.data;
        } catch (err) {
            console.warn('[NC-Worker DM warn]:', err.message);
            return null;
        }
    }
};

const app = express();
app.use(express.json({ limit: '128kb' }));
app.use(createGlobalVirusFilterMiddleware());

// Mount NC Intel Engine in Dedicated Worker Mode (runs Rex VSG, Kael UBG, Zane BSG + Vex NCA 50-Rule Arbiter 24/7!)
const ncWorker = registerNcIntelEngine({
    app,
    db,
    bot: dmBotShim,
    MASTER_ADMIN_ID,
    verifyRequestCallerIdentity: () => false,
    requireMasterAdminAuth: null,
    isDedicatedWorker: true
});

// Mount Headmaster Tom Autonomous Monitor Orchestrator (10x OpenRouter + 10x Groq + Sequential 3-AI Barrier + 6x/Day Read-Only Audit!)
const ncMonitor = registerNcMonitorOrchestrator({
    db,
    bot: dmBotShim,
    MASTER_ADMIN_ID,
    ncIntel: ncWorker,
    getDataChannelId: () => String(process.env.DATA_GROUP_ID || MASTER_ADMIN_ID).trim(),
    isDedicatedWorker: true
});

// Mount Dark Executive Boardroom Community
const ncCommunity = registerNcCommunityEngine({
    db,
    ncIntel: ncWorker,
    getBusyGuardianIds: () => {
        const st = ncMonitor?.getRuntimeState ? ncMonitor.getRuntimeState() : null;
        return st?.activeBarrierSquad ? [st.activeBarrierSquad] : [];
    }
});

// Protected Live Visual Test Lab Website (Open at: https://your-worker-url/nc-arena?key=YOUR_NC_ARENA_KEY)
app.get('/nc-arena', requireArenaKey, (_req, res) => {
    res.sendFile(path.join(__dirname, 'ncArenaLab.html'));
});

app.get('/api/nc-arena/state', requireArenaKey, async (_req, res) => {
    try {
        const data = await ncWorker.getArenaLiveState();
        return res.json({ success: true, data });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/nc-arena/run-competition', requireArenaKey, async (_req, res) => {
    try {
        const results = await ncWorker.runDailyUpgradeCompetition(true);
        return res.json({ success: true, results });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/nc-arena/simulate-attack', requireArenaKey, async (req, res) => {
    try {
        const result = await ncWorker.runRedTeamAttackSimulation(String(req.body?.attackType || 'sqli'));
        return res.json({ success: true, result });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

// Dedicated Live Tracker + Competition Leaderboard + Custom Avatars + Direct Boss <-> AI Chat URL!
// Open at: https://your-worker-url/nc-live?key=YOUR_NC_ARENA_KEY
app.get('/nc-live', requireArenaKey, (_req, res) => {
    res.sendFile(path.join(__dirname, 'ncLiveTracker.html'));
});

app.get('/api/nc-live/state', requireArenaKey, async (_req, res) => {
    try {
        const data = await ncWorker.getLiveTrackerState();
        return res.json({ success: true, data });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/nc-live/chat', requireArenaKey, async (req, res) => {
    try {
        const resChat = await ncWorker.handleBossChatWithGuardian({
            targetId: String(req.body?.targetId || 'all'),
            message: String(req.body?.message || '')
        });
        if (!resChat.ok) return res.status(400).json({ success: false, error: resChat.error });
        return res.json({ success: true, replies: resChat.replies });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/nc-live/avatar', requireArenaKey, async (req, res) => {
    try {
        const resAv = await ncWorker.updateGuardianAvatar({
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

// Trigger Custom-Minute Isolated Clone Barrier Training (Render ENV check + Private Notebook + Auto-Destroy!)
app.post('/api/nc-live/run-barrier', requireArenaKey, async (req, res) => {
    try {
        const results = await ncWorker.runBarrierTrainingSession({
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

// Friendly Peer-to-Peer AI Brainstorm Bus (Strictly Excludes Impartial Vex NCA Judge!)
app.post('/api/nc-live/peer-chat', requireArenaKey, async (req, res) => {
    try {
        const result = await ncWorker.sendPeerAiMessage({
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

// Priority-1 System Emergency Rescue (Immediately Preempts/Pauses Any Active Barrier & Fixes via Vex NCA 50-Rule Check!)
app.post('/api/nc-live/emergency-rescue', requireArenaKey, async (req, res) => {
    try {
        const result = await ncWorker.triggerSystemEmergencyRescue({
            guardianId: String(req.body?.guardianId || 'nc_guard'),
            reason: String(req.body?.reason || 'System unresponsive >2.5 min or anomaly spike')
        });
        return res.json({ success: true, ...result });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

// ==================== HEADMASTER TOM MONITOR ORCHESTRATOR ENDPOINTS ====================
app.get('/api/nc-live/monitor/snapshot', requireArenaKey, async (req, res) => {
    try {
        const refreshNow = String(req.query?.refresh || '') === '1';
        const data = await ncMonitor.getMonitorDashboardSnapshot({ refreshNow });
        return res.json({ success: true, data });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/nc-live/monitor/tactical-barrier', requireArenaKey, async (req, res) => {
    try {
        const result = await ncMonitor.runSequential3AiTacticalBarrier({
            squadId: String(req.body?.squadId || 'nc_vault'),
            requestedMinutes: Number(req.body?.requestedMinutes || 5)
        });
        if (!result.ok) return res.status(409).json({ success: false, ...result });
        return res.json({ success: true, ...result });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/nc-live/monitor/audit-now', requireArenaKey, async (_req, res) => {
    try {
        const result = await ncMonitor.runReadOnlyTrustPayAudit({ manual: true });
        if (!result.ok) return res.status(409).json({ success: false, ...result });
        return res.json({ success: true, ...result });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/nc-live/monitor/audit-5ai', requireArenaKey, async (_req, res) => {
    try {
        const result = await ncMonitor.run5AiAdminDesignAudit();
        return res.json({ success: true, ...result });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/nc-live/monitor/verify-ban', requireArenaKey, async (req, res) => {
    try {
        const result = await ncMonitor.verifyUncertainUserBan({
            userId: String(req.body?.userId || ''),
            systemFinding: String(req.body?.systemFinding || 'Abnormal pattern')
        });
        return res.json({ success: true, ...result });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

// ==================== EXECUTIVE BOARDROOM COMMUNITY ====================
app.get(['/nc-notepad/:memberId', '/nc-notepad/:memberId/:page'], requireArenaKey, (_req, res) => {
    res.sendFile(path.join(__dirname, 'ncNotepadView.html'));
});
app.get('/api/nc-live/community/state', requireArenaKey, async (_req, res) => {
    try {
        const data = await ncCommunity.getCommunityState();
        return res.json({ success: true, data });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/nc-live/community/invite', requireArenaKey, async (req, res) => {
    try {
        const result = await ncCommunity.manageBoardroomSeat({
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

app.post('/api/nc-live/community/like', requireArenaKey, async (req, res) => {
    try {
        const result = await ncCommunity.likeBoardroomMember({
            memberId: String(req.body?.memberId || '')
        });
        if (!result.ok) return res.status(400).json({ success: false, error: result.error });
        return res.json({ success: true, ...result });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/nc-live/community/message', requireArenaKey, async (req, res) => {
    try {
        const result = await ncCommunity.postBossCommunityMessage({
            message: String(req.body?.message || ''),
            inviteDecodeHands: req.body?.inviteDecodeHands !== false
        });
        if (!result.ok) return res.status(400).json({ success: false, error: result.error });
        return res.json({ success: true, ...result });
    } catch (e) {
        return res.status(500).json({ success: false, error: e.message });
    }
});

app.post('/api/nc-live/community/hand-decision', requireArenaKey, async (req, res) => {
    try {
        const result = await ncCommunity.handleBossHandDecision({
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

// Tiny Health Endpoint (keeps Render Free/Paid Web Service green!)
app.get(['/', '/health'], async (_req, res) => {
    const brains = await ncWorker.getGuardianBrainsSnapshot().catch(() => []);
    return res.json({
        ok: true,
        service: 'TrustPay Dedicated NC Guardians Worker',
        guardians: brains.map(g => ({
            system: `${g.systemEnglishName} ${g.systemTitle} ${g.level}`,
            ai: `${g.aiEnglishName} ${g.aiTitle} ${g.level}`,
            lastSerial: g.lastSerialApproved,
            keyReady: g.keyConfigured
        })),
        uptimeSec: Math.round(process.uptime())
    });
});

const PORT = Number(process.env.PORT || 4100);
app.listen(PORT, () => {
    console.log(`🛡️ [NC-Worker] Dedicated Guardians Server + Live 50-Rule Test Lab online on port ${PORT}`);
});

// Mutual 8-Minute Keep-Alive Heartbeat (Pings Main Server 1 + Self External URL so Render Free Tier stays awake 24/7!)
const MAIN_SERVER_URL = String(process.env.MAIN_SERVER_URL || 'https://trustpay-bot.com').replace(/\/+$/, '');
const SELF_WORKER_URL = String(process.env.RENDER_EXTERNAL_URL || 'https://systeam-and-ai-workflow.onrender.com').replace(/\/+$/, '');
setInterval(() => {
    axios.get(`${MAIN_SERVER_URL}/api/my-ip`, { timeout: 8000 }).catch(() => {});
    axios.get(`${SELF_WORKER_URL}/health`, { timeout: 8000 }).catch(() => {});
}, 8 * 60 * 1000).unref?.();
