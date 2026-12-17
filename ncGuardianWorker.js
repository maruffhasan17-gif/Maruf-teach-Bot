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
const express = require('express');
const axios = require('axios');
const { getSupabaseFirestore } = require('./supabase_firestore_engine');
const { registerNcIntelEngine } = require('./ncIntelEngine');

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

// Mount NC Intel Engine in Dedicated Worker Mode (runs Aegis+Vex, Kael+Nyx, Draven+Orin 24/7!)
const ncWorker = registerNcIntelEngine({
    app,
    db,
    bot: dmBotShim,
    MASTER_ADMIN_ID,
    verifyRequestCallerIdentity: () => false,
    requireMasterAdminAuth: null,
    isDedicatedWorker: true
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
    console.log(`🛡️ [NC-Worker] Dedicated Guardians Server online on port ${PORT} (Shared Supabase DB, Zero Main-Server Load!)`);
});
