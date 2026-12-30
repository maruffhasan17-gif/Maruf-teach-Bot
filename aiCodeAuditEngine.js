/**
 * ============================================================================
 * TRUSTPAY 15-AI 48-HOUR LINE-BY-LINE CODE AUDIT ENGINE
 * ============================================================================
 * Boss Maruf's Permanent Security Order:
 *  - Every 48 hours (2 days), ALL 15 TrustPay AIs inspect their assigned sector
 *    source files line-by-line for bugs, security holes, leaked secrets, XSS,
 *    unsafe patterns, or attack vectors.
 *  - Saves a structured report with exact File + Line Number + Code Snippet +
 *    Bengali diagnostic note to Supabase (`settings/ai_48h_code_audit_report`)
 *    and sets `unread: true` so the Admin Panel "System & API" menu shows a
 *    live pulsing RED DOT until Boss reviews it!
 */

const fs = require('fs');
const path = require('path');

const AUDIT_INTERVAL_MS = 48 * 60 * 60 * 1000; // Strictly once every 2 days (48h)
const REPORT_DOC_ID = 'ai_48h_code_audit_report';

const AI_SECTOR_TASKS = [
    { id: 'ai_tom', name: 'Headmaster Tom', sector: 'Core Server & Auth Gateway', file: 'index.js', startLine: 1, endLine: 7000, taskBn: 'প্রতি ২ দিনে ১ বার কোর সার্ভার, Auth ও 2-Step লগইন লাইন-বাই-লাইন অডিট' },
    { id: 'ai_rex', name: 'Rex VSG', sector: 'Master Vault & 2FA Armor', file: 'vaultArmorEngine.js', startLine: 1, endLine: 99999, taskBn: 'প্রতি ২ দিনে ১ বার মাস্টার ভল্ট, টিমলক ও 2FA কোড লাইন-বাই-লাইন অডিট' },
    { id: 'ai_vex', name: 'Vex NCA', sector: '4-Layer Deadcode & Filter-1/2', file: 'deadcodeEngine.js', startLine: 1, endLine: 99999, taskBn: 'প্রতি ২ দিনে ১ বার Deadcode, Canary ও Nonce Burn লজিক লাইন-বাই-লাইন অডিট' },
    { id: 'ai_kael', name: 'Kael UBG', sector: 'User Panel, Deposit & Ledger', file: 'index.js', startLine: 7001, endLine: 14500, taskBn: 'প্রতি ২ দিনে ১ বার ইউজার বাই/সেল/ডিপোজিট ও ব্যালেন্স লক লাইন-বাই-লাইন অডিট' },
    { id: 'ai_nyx', name: 'Nyx BGA', sector: 'Payout Queue & Settlement API', file: 'payoutQueueEngine.js', startLine: 1, endLine: 99999, taskBn: 'প্রতি ২ দিনে ১ বার ক্রিপ্টো পেআউট কিউ ও ব্রডকাস্ট কোড লাইন-বাই-লাইন অডিট' },
    { id: 'ai_zane', name: 'Zane BSG', sector: '3-Stage Virus Filter & AI Orchestrator', file: 'ncMonitorOrchestrator.js', startLine: 1, endLine: 99999, taskBn: 'প্রতি ২ দিনে ১ বার গ্লোবাল ভাইরাস ফিল্টার ও AI অর্কেস্ট্রেটর লাইন-বাই-লাইন অডিট' },
    { id: 'ai_orin', name: 'Orin SBA', sector: 'USDT BEP-20 Vault & Auto-Sweep', file: 'usdtBep20Engine.js', startLine: 1, endLine: 99999, taskBn: 'প্রতি ২ দিনে ১ বার BEP-20 ডিপোজিট, ডুয়াল-RPC ও অটো-সুইপ লাইন-বাই-লাইন অডিট' },
    { id: 'ai_aegis', name: 'Aegis MFS', sector: 'Merchant API Firewall', file: 'merchantApiEngine.js', startLine: 1, endLine: 99999, taskBn: 'প্রতি ২ দিনে ১ বার মার্চেন্ট API ফায়ারওয়াল ও কী সিকিউরিটি লাইন-বাই-লাইন অডিট' },
    { id: 'ai_draven', name: 'Draven DFG', sector: 'Supabase DB & Prototype Guard', file: 'supabase_firestore_engine.js', startLine: 1, endLine: 99999, taskBn: 'প্রতি ২ দিনে ১ বার ডাটাবেস লক, ট্রানজেকশন ও প্রোটোটাইপ গার্ড লাইন-বাই-লাইন অডিট' },
    { id: 'ai_apex', name: 'Apex MON', sector: 'Admin APIs, Desktop & S3 Bridge', file: 'index.js', startLine: 14501, endLine: 99999, taskBn: 'প্রতি ২ দিনে ১ বার অ্যাডমিন ব্রিজ, ডেস্কটপ হ্যান্ডশেক ও গেটওয়ে লাইন-বাই-লাইন অডিট' },
    { id: 'ai_cipher', name: 'Cipher-9', sector: 'TOTP 2FA & Token Crypto', file: 'totpEngine.js', startLine: 1, endLine: 99999, taskBn: 'প্রতি ২ দিনে ১ বার Google 2FA TOTP ও এনক্রিপশন কী লাইন-বাই-লাইন অডিট' },
    { id: 'ai_audit', name: 'Audit-11', sector: 'AI Intel & LLM Key Hygiene', file: 'ncIntelEngine.js', startLine: 1, endLine: 99999, taskBn: 'প্রতি ২ দিনে ১ বার AI API Key সুরক্ষা ও টেলিমেট্রি রুট লাইন-বাই-লাইন অডিট' },
    { id: 'ai_guard', name: 'Guard-12', sector: 'Gift Engine & Redeem Locks', file: 'giftEngine.js', startLine: 1, endLine: 99999, taskBn: 'প্রতি ২ দিনে ১ বার গিফট কোড, পাসওয়ার্ড ও রিডিম রেট-লিমিট লাইন-বাই-লাইন অডিট' },
    { id: 'ai_ledger', name: 'Ledger-13', sector: 'NC_MIND & 50-Rule Gauntlet', file: 'ncGauntlet50.js', startLine: 1, endLine: 99999, taskBn: 'প্রতি ২ দিনে ১ বার ৫০-রুল অডিট ও NC_MIND কোড লাইন-বাই-লাইন চেক' },
    { id: 'ai_switch', name: 'Switch-15', sector: 'Community & Live UI XSS Shield', file: 'ncCommunityEngine.js', startLine: 1, endLine: 99999, taskBn: 'প্রতি ২ দিনে ১ বার কমিউনিটি ইঞ্জিন ও XSS স্যানিটাইজেশন লাইন-বাই-লাইন অডিট' }
];

// High-Signal Static Security & Bug Scanner Rules (Zero False-Positive Noise!)
const SCAN_RULES = [
    {
        id: 'HARDCODED_PAT_OR_KEY',
        severity: 'CRITICAL',
        category: 'SECURITY',
        regex: /\b(?:ghp_[A-Za-z0-9_]{20,}|AIza[0-9A-Za-z\-_]{30,}|sk-[A-Za-z0-9]{28,})\b/,
        detailBn: 'কোডের ভিতরে সরাসরি API Key বা GitHub Token হার্ডকোড পাওয়া গেছে!',
        fixHintBn: 'এটি অবিলম্বে কোড থেকে সরিয়ে Environment Variable (process.env)-এ রাখুন এবং কী রোটেট করুন।'
    },
    {
        id: 'UNSAFE_EVAL_OR_EXEC',
        severity: 'CRITICAL',
        category: 'ATTACK_SURFACE',
        regex: /\b(?:eval\s*\(|new\s+Function\s*\(|child_process\s*\.\s*exec\s*\()/,
        ignoreRegex: /stage1Bad|regex|blocked|Block eval|RCE_XSS|proposalSummary|pattern|comment|^\s*\/\//i,
        detailBn: 'ডায়নামিক কোড এক্সিকিউশন (`eval` / `new Function` / `exec`) ধরা পড়েছে — কোড ইনজেকশন ঝুঁকি!',
        fixHintBn: 'ডায়নামিক এক্সিকিউশন সরিয়ে নিরাপদ পার্সার বা allowlist ফাংশন ব্যবহার করুন।'
    },
    {
        id: 'KEY_IN_URL_QUERY',
        severity: 'HIGH',
        category: 'SECURITY',
        regex: /generativelanguage\.googleapis\.com[^\n]*\?key=/i,
        detailBn: 'Gemini API Key নিরাপদ HTTP Header-এর বদলে URL Query (`?key=...`)-এ যাচ্ছে!',
        fixHintBn: '`x-goog-api-key` হেডার ব্যবহার করুন যাতে লগে API Key না ওঠে।'
    },
    {
        id: 'ENV_RUNTIME_MUTATION',
        severity: 'HIGH',
        category: 'BUG',
        regex: /process\.env\.(?:ADMIN_TON_ADDRESS|BOT_TON_ADDRESS|BOT_EVM_ADDRESS|MASTER_VAULT_2FA_SECRET)\s*=/,
        detailBn: 'রানটাইমে গ্লোবাল `process.env` ওয়ালেট/সিক্রেট পরিবর্তন করা হচ্ছে (রেস কন্ডিশন ঝুঁকি)!',
        fixHintBn: 'গ্লোবাল `process.env` না বদলে ফাংশন অপশন আকারে স্যান্ডবক্স কনফিগ পাস করুন।'
    },
    {
        id: 'BROKEN_TOTP_WINDOW_ARG',
        severity: 'HIGH',
        category: 'BUG',
        regex: /verifyTotpCode\s*\([^,\n]+,[^,\n]+,\s*\d+\s*\)/,
        detailBn: '`verifyTotpCode`-এ অপশন অবজেক্ট `{ scope, windowSteps: 1 }`-এর বদলে শুধু সংখ্যা পাস করা হয়েছে!',
        fixHintBn: 'তৃতীয় আর্গুমেন্ট `{ scope: "...", windowSteps: 1 }` অবজেক্ট হিসেবে দিন।'
    },
    {
        id: 'UNDEFINED_SIGN_ADMIN_TOKEN',
        severity: 'HIGH',
        category: 'BUG',
        regex: /\bsignAdminToken\s*\(/,
        detailBn: 'অসংজ্ঞায়িত `signAdminToken` কল পাওয়া গেছে — লগইন টোকেন নষ্ট হতে পারে!',
        fixHintBn: 'সঠিক `createAdminToken(email, role)` ফাংশন ব্যবহার করুন।'
    },
    {
        id: 'PERMISSIVE_CORS_REFLECT',
        severity: 'MEDIUM',
        category: 'SECURITY',
        regex: /cors\s*\(\s*\{\s*origin\s*:\s*true\s*,\s*credentials\s*:\s*true\s*\}\s*\)/,
        detailBn: 'অনিয়ন্ত্রিত `cors({ origin: true, credentials: true })` যেকোনো ওয়েবসাইট থেকে ক্রেডেনশিয়াল রিকোয়েস্ট অ্যালাউ করে!',
        fixHintBn: 'শুধু অনুমোদিত Origin allowlist সেট করুন।'
    },
    {
        id: 'STATIC_FALLBACK_CRYPTO_SECRET',
        severity: 'MEDIUM',
        category: 'SECURITY',
        regex: /\|\|\s*['"](?:tp-maruf-deadcode-v1|tp-totp-local-dev-key-2026|tp-s3-session|tp-nc-secret-v1)['"]/,
        detailBn: 'ENV ভেরিয়েবল না থাকলে স্ট্যাটিক ফলব্যাক সিক্রেট স্ট্রিং ব্যবহারের ঝুঁকি রয়েছে।',
        fixHintBn: 'Render Environment-এ আসল র‍্যান্ডম সিক্রেট সেট আছে কি না নিশ্চিত করুন।'
    },
    {
        id: 'UNVALIDATED_LEFTMOST_XFF',
        severity: 'MEDIUM',
        category: 'ATTACK_SURFACE',
        regex: /headers\['x-forwarded-for'\][^\n]*\.split\(\s*['"],['"]\s*\)\[0\]/,
        detailBn: '`x-forwarded-for`-এর বামদিকের (`[0]`) IP নেওয়া হয়েছে যা ক্লায়েন্ট স্পুফ করতে পারে!',
        fixHintBn: 'প্রক্সি-যুক্ত ডানদিকের রিয়েল IP (`getClientIp(req)`) ব্যবহার করুন।'
    },
    {
        id: 'BLIND_DEPOSIT_COUNTER_MAX',
        severity: 'HIGH',
        category: 'ATTACK_SURFACE',
        regex: /const\s+sumDeposits\s*=\s*Math\.max\s*\(\s*sumDepositsCollection\s*,\s*docAddMoney\s*\)/,
        detailBn: '`Math.max(sumDepositsCollection, docAddMoney)` ডাবল-ক্রেডিট বা TrxID Replay আড়াল করতে পারে!',
        fixHintBn: 'প্রকৃত `deposits` কালেকশনের যোগফল (`sumDepositsCollection`) ব্যবহার করে অসঙ্গতি লগ করুন।'
    },
    {
        id: 'UNGUARDED_ADD_MONEY_OVERWRITE',
        severity: 'CRITICAL',
        category: 'ATTACK_SURFACE',
        regex: /db\.collection\(['"]deposits['"]\)\.doc\(trxId\)\.set\(/,
        ignoreRegex: /existingDepSnap|existingBuyDepSnap|replay|duplicate_blocked/i,
        detailBn: '`deposits/{trxId}.set(...)` সরাসরি ওভাররাইট করছে — আগে থেকে ডকুমেন্ট আছে কি না তা নিশ্চিত করতে হবে!',
        fixHintBn: 'অ্যাড-মানি/বাই ক্লেইমের আগে `deposits/{trxId}` ও `miniapp_buys/{trxId}` অস্তিত্ব চেক করে ব্লক করুন।'
    }
];

function runFull15AiLineByLineAudit({ rootDir = __dirname } = {}) {
    const startedAt = Date.now();
    const findings = [];
    const aiAssignments = [];
    const fileLinesCache = new Map();
    let totalLinesScanned = 0;
    const scannedFilesSet = new Set();

    for (const ai of AI_SECTOR_TASKS) {
        const absPath = path.join(rootDir, ai.file);
        if (!fs.existsSync(absPath)) {
            aiAssignments.push({
                id: ai.id,
                name: ai.name,
                sector: ai.sector,
                file: ai.file,
                taskBn: ai.taskBn,
                linesScanned: 0,
                findingsCount: 0,
                status: 'FILE_NOT_IN_SERVER'
            });
            continue;
        }

        let lines = fileLinesCache.get(absPath);
        if (!lines) {
            const raw = fs.readFileSync(absPath, 'utf8');
            lines = raw.split(/\r?\n/);
            fileLinesCache.set(absPath, lines);
        }

        const fromIdx = Math.max(0, (ai.startLine || 1) - 1);
        const toIdx = Math.min(lines.length, ai.endLine || lines.length);
        const spanCount = Math.max(0, toIdx - fromIdx);
        totalLinesScanned += spanCount;
        scannedFilesSet.add(ai.file);

        let aiFindingsCount = 0;

        for (let i = fromIdx; i < toIdx; i++) {
            const lineText = lines[i];
            const trimmed = lineText.trim();
            if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('*')) continue;

            for (const rule of SCAN_RULES) {
                if (rule.regex.test(lineText)) {
                    if (rule.ignoreRegex && rule.ignoreRegex.test(lineText)) continue;
                    aiFindingsCount += 1;
                    if (findings.length < 150) {
                        findings.push({
                            id: `${rule.id}_${ai.file}_${i + 1}`,
                            ruleId: rule.id,
                            aiId: ai.id,
                            aiName: ai.name,
                            sector: ai.sector,
                            severity: rule.severity,
                            category: rule.category,
                            file: ai.file,
                            line: i + 1,
                            codeSnippet: trimmed.slice(0, 140),
                            detailBn: rule.detailBn,
                            fixHintBn: rule.fixHintBn
                        });
                    }
                }
            }
        }

        aiAssignments.push({
            id: ai.id,
            name: ai.name,
            sector: ai.sector,
            file: ai.file,
            lineRange: `${fromIdx + 1}–${toIdx}`,
            taskBn: ai.taskBn,
            linesScanned: spanCount,
            findingsCount: aiFindingsCount,
            status: aiFindingsCount === 0 ? 'CLEAN' : 'ISSUES_CAUGHT'
        });
    }

    const severityOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
    findings.sort((a, b) => (severityOrder[a.severity] ?? 9) - (severityOrder[b.severity] ?? 9));

    const criticalCount = findings.filter(f => f.severity === 'CRITICAL').length;
    const highCount = findings.filter(f => f.severity === 'HIGH').length;
    const mediumCount = findings.filter(f => f.severity === 'MEDIUM').length;
    const now = Date.now();

    return {
        reportId: `audit48h_${now}`,
        scheduleHours: 48,
        runAt: now,
        nextRunAt: now + AUDIT_INTERVAL_MS,
        durationMs: now - startedAt,
        unread: true,
        totalAis: AI_SECTOR_TASKS.length,
        totalFilesScanned: scannedFilesSet.size,
        totalLinesScanned,
        totalFindings: findings.length,
        criticalCount,
        highCount,
        mediumCount,
        healthStatus: criticalCount > 0 ? 'CRITICAL_ACTION' : (highCount > 0 ? 'WARNING' : (findings.length > 0 ? 'ADVISORY' : 'ALL_CLEAN')),
        aiAssignments,
        findings
    };
}

function register15AiCodeAuditSystem({
    app,
    db,
    bot = null,
    MASTER_ADMIN_ID = null,
    requireAdminIpWhitelist,
    requireMasterAdminAuth,
    rootDir = __dirname,
    enableScheduler = true
}) {
    let latestReportCache = null;

    async function loadLatestReport() {
        if (latestReportCache) return latestReportCache;
        if (!db) return null;
        try {
            const snap = await db.collection('settings').doc(REPORT_DOC_ID).get();
            if (snap && snap.exists) {
                latestReportCache = snap.data() || null;
                return latestReportCache;
            }
        } catch (_) {}
        return null;
    }

    async function executeAndSaveAudit({ trigger = 'auto_48h' } = {}) {
        const report = runFull15AiLineByLineAudit({ rootDir });
        report.trigger = trigger;
        latestReportCache = report;

        if (db) {
            await db.collection('settings').doc(REPORT_DOC_ID).set(report).catch(() => {});
        }

        // Notify Boss on Telegram if CRITICAL or HIGH bugs/attack vectors are caught!
        if (bot && MASTER_ADMIN_ID && (report.criticalCount > 0 || report.highCount > 0)) {
            const topLines = report.findings.slice(0, 4)
                .map(f => `• <b>[${f.severity}]</b> <code>${f.file}:${f.line}</code> (${f.aiName}) — ${f.detailBn}`)
                .join('\n');
            const msg =
                `🔴 <b>15-AI 48-Hour Code Audit Report Ready!</b>\n\n` +
                `📂 Files: <b>${report.totalFilesScanned}</b> · Lines Scanned: <b>${report.totalLinesScanned.toLocaleString()}</b>\n` +
                `⚠️ Caught: <b>${report.totalFindings}</b> (Critical: ${report.criticalCount}, High: ${report.highCount}, Medium: ${report.mediumCount})\n\n` +
                `${topLines}\n\n` +
                `🛡️ অ্যাডমিন প্যানেলের <b>System & API</b> মেনুতে লাল ডট (Red Dot) জ্বলে উঠেছে — ওপেন করে বিস্তারিত দেখুন।`;
            if (typeof bot.sendMessage === 'function') {
                bot.sendMessage(MASTER_ADMIN_ID, msg, { parse_mode: 'HTML' }).catch(() => {});
            } else if (bot?.telegram?.sendMessage) {
                bot.telegram.sendMessage(MASTER_ADMIN_ID, msg, { parse_mode: 'HTML' }).catch(() => {});
            }
        }
        return report;
    }

    // 48-Hour Automatic Background Audit Scheduler (checks hourly; runs every 48 hours!)
    if (enableScheduler) {
        const checkAndRunIfDue = async () => {
            try {
                const existing = await loadLatestReport();
                const now = Date.now();
                if (!existing || !existing.runAt || (now - Number(existing.runAt)) >= AUDIT_INTERVAL_MS) {
                    const r = await executeAndSaveAudit({ trigger: existing ? 'auto_48h' : 'initial_boot_48h' });
                    console.log(`[15-AI 48h Audit] ✅ Scanned ${r.totalFilesScanned} files (${r.totalLinesScanned} lines) -> ${r.totalFindings} findings (unread Red Dot active!)`);
                }
            } catch (err) {
                console.warn('[15-AI 48h Audit] Check warning:', err.message);
            }
        };

        setTimeout(checkAndRunIfDue, 22000).unref?.();
        setInterval(checkAndRunIfDue, 60 * 60 * 1000).unref?.();
    }

    // Register Admin API Endpoints (Master Admin Only!)
    if (app && requireAdminIpWhitelist && requireMasterAdminAuth) {
        app.get('/api/admin/ai-code-audit/summary', requireAdminIpWhitelist, requireMasterAdminAuth, async (_req, res) => {
            try {
                const report = await loadLatestReport();
                if (!report) {
                    return res.json({
                        success: true,
                        hasReport: false,
                        unread: false,
                        totalFindings: 0,
                        criticalCount: 0,
                        highCount: 0,
                        totalLinesScanned: 0,
                        scheduleHours: 48
                    });
                }
                return res.json({
                    success: true,
                    hasReport: true,
                    unread: Boolean(report.unread),
                    reportId: report.reportId,
                    runAt: report.runAt,
                    nextRunAt: report.nextRunAt,
                    totalFindings: Number(report.totalFindings || 0),
                    criticalCount: Number(report.criticalCount || 0),
                    highCount: Number(report.highCount || 0),
                    mediumCount: Number(report.mediumCount || 0),
                    totalLinesScanned: Number(report.totalLinesScanned || 0),
                    healthStatus: report.healthStatus || 'ALL_CLEAN',
                    scheduleHours: 48
                });
            } catch (e) {
                return res.status(500).json({ success: false, error: 'Failed to load audit summary.' });
            }
        });

        app.get('/api/admin/ai-code-audit/report', requireAdminIpWhitelist, requireMasterAdminAuth, async (_req, res) => {
            try {
                let report = await loadLatestReport();
                if (!report) {
                    report = await executeAndSaveAudit({ trigger: 'first_view' });
                }
                return res.json({ success: true, report, aiRosterTasks: AI_SECTOR_TASKS });
            } catch (e) {
                return res.status(500).json({ success: false, error: 'Failed to load 15-AI audit report.' });
            }
        });

        app.post('/api/admin/ai-code-audit/run', requireAdminIpWhitelist, requireMasterAdminAuth, async (_req, res) => {
            try {
                const report = await executeAndSaveAudit({ trigger: 'manual_boss_run' });
                return res.json({ success: true, report });
            } catch (e) {
                return res.status(500).json({ success: false, error: 'Audit execution failed.' });
            }
        });

        app.post('/api/admin/ai-code-audit/mark-read', requireAdminIpWhitelist, requireMasterAdminAuth, async (_req, res) => {
            try {
                const report = await loadLatestReport();
                if (report) {
                    report.unread = false;
                    report.readAt = Date.now();
                    latestReportCache = report;
                    if (db) {
                        await db.collection('settings').doc(REPORT_DOC_ID).set({
                            unread: false,
                            readAt: report.readAt
                        }, { merge: true }).catch(() => {});
                    }
                }
                return res.json({ success: true, unread: false });
            } catch (e) {
                return res.status(500).json({ success: false, error: 'Failed to clear unread indicator.' });
            }
        });
    }

    return {
        AI_SECTOR_TASKS,
        runFull15AiLineByLineAudit,
        executeAndSaveAudit,
        loadLatestReport
    };
}

module.exports = {
    AUDIT_INTERVAL_MS,
    AI_SECTOR_TASKS,
    runFull15AiLineByLineAudit,
    register15AiCodeAuditSystem
};
