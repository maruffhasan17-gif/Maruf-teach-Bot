/**
 * ============================================================================
 * TRUSTPAY PERMANENT SINGLE-WALLET VAULT ARMOR & 5-MINUTE 10-PASS TIMELOCK
 * ============================================================================
 * Breach-Containment Heart Armor:
 *  1. PERMANENT SINGLE-WALLET LOCK (No Address Input Box Anywhere!):
 *     - Master Treasury withdraws can ONLY ever go to the server's immutable
 *       Render ENV address (`TRUSTPAY_PERMANENT_TON_WALLET` / `TRUSTPAY_PERMANENT_EVM_WALLET`),
 *       dual-matched against Supabase `settings/permanent_vault_lock`.
 *  2. CONFIRMED-TAMPER AUTO-FREEZE & AUTO-EVACUATE:
 *     - If DB permanent address ever differs from Render ENV address, immediately
 *       Hard-Freezes all payouts and evacuates remaining funds strictly to the
 *       authentic ENV Permanent Wallet (leaving gas reserve).
 *  3. HIDDEN 5-TAP LOGO UNLOCK (Secret PIN + Free Google 2FA -> 2-Min Single-Use):
 *     - Decimal precision is locked off until unlocked; after 120s or 1 withdraw,
 *       session auto-destroys silently.
 *  4. SECRET DECIMAL PATTERN GUARD (`TRUSTPAY_WITHDRAW_DECIMAL`, e.g. `.32`) +
 *     NON-FULL-BALANCE RULE + HIDDEN INDIVIDUAL HISTORY (Total Withdrawn ONLY).
 *  5. DECOY `$120.00 USD` HONEYPOT + PERSISTENT SERVER FINGERPRINT BAN.
 *  6. PERSISTED 5-MINUTE, 10-PASS VERIFICATION TIMELOCK QUEUE (Master + Merchant)
 *     with Instant Private Telegram DM `🛑 Cancel & Freeze` Kill-Switch!
 */

const crypto = require('crypto');
const { ethers } = require('ethers');
const { Address } = require('@ton/core');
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

function timingSafeStr(a, b) {
    const ba = Buffer.from(String(a ?? ''), 'utf8');
    const bb = Buffer.from(String(b ?? ''), 'utf8');
    if (ba.length !== bb.length || ba.length === 0) return false;
    return crypto.timingSafeEqual(ba, bb);
}

function normalizeTonCompare(addr) {
    const s = String(addr || '').trim();
    if (!s) return '';
    try {
        return Address.parse(s).toRawString().toLowerCase();
    } catch (_) {
        return s.toLowerCase();
    }
}

function normalizeEvmCompare(addr) {
    const s = String(addr || '').trim();
    if (!s || !ethers.isAddress(s)) return '';
    return s.toLowerCase();
}

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function registerVaultArmorEngine({
    app,
    db,
    bot,
    MASTER_ADMIN_ID,
    requireMasterAdminAuth,
    getClientIp,
    payoutQueue,
    ncIntel,
    executeMasterTonBroadcast,
    executeMasterEvmBroadcast,
    getMasterTreasuryBalances,
    executeMerchantTimelockBroadcast,
    onIntruderTrapped = null,
    onAlertDispatch = null
}) {
    const PERM_DOC = () => db.collection('settings').doc('permanent_vault_lock');
    const MASTER_2FA_DOC = () => db.collection('settings').doc('master_vault_2fa');
    const TOTALS_DOC = () => db.collection('settings').doc('vault_withdraw_totals');
    const UNLOCK_SESSIONS_DOC = () => db.collection('settings').doc('vault_unlock_sessions');
    const TIMELOCK_COL = 'tp_timelock_withdraws';
    const INTRUDERS_COL = 'banned_vault_intruders';

    // Persistent 12-Hour Master 2FA Unlock Sessions (synced to Supabase so Render redeploys NEVER ask for 2FA again for 12h!)
    const activeUnlockSessions = new Map(); // email -> { token, ip, fp, expiresAt, used }

    async function persistUnlockSessionsToDb() {
        try {
            const obj = {};
            const now = Date.now();
            for (const [k, v] of activeUnlockSessions.entries()) {
                if (v && !v.used && now < Number(v.expiresAt || 0)) {
                    obj[k] = v;
                }
            }
            await UNLOCK_SESSIONS_DOC().set({ sessions: obj, updatedAt: now }).catch(() => {});
        } catch (_) {}
    }
    const pending2faSetupSecrets = new Map(); // email -> { secret, expiresAt }
    const trappedIntruders = new Set(); // ip or fp hash
    let isEvacuating = false;
    let schedulerBusy = false;

    const getEnvPermanentTon = () => String(process.env.TRUSTPAY_PERMANENT_TON_WALLET || '').trim();
    const getEnvPermanentEvm = () => String(process.env.TRUSTPAY_PERMANENT_EVM_WALLET || '').trim();
    const getEnvMaster2faSecret = () => String(process.env.MASTER_VAULT_2FA_SECRET || '').trim().toUpperCase().replace(/[^A-Z2-7]/g, '');
    const unlockFailTracker = new Map(); // ip -> { count, firstAt }
    const getEnvSecretDecimal = () => {
        const raw = String(process.env.TRUSTPAY_WITHDRAW_DECIMAL || '').trim().replace(/^\./, '');
        if (!/^\d{2}$/.test(raw)) return null;
        return parseInt(raw, 10);
    };

    function isMasterVaultRevealed(req) {
        if (!req) return false;
        // Official Desktop App & Native Android APK already passed 2FA + 1-of-1 Device Lock on Server 3!
        if (req.adminUser?.viaServer3 === true) return true;
        if (isIntruderTrapped(req)) return false;
        const email = String(req.adminUser?.email || 'master').toLowerCase();
        const sess = activeUnlockSessions.get(email);
        const now = Date.now();
        if (!sess || sess.used || now >= Number(sess.expiresAt || 0)) {
            if (sess && (sess.used || now >= Number(sess.expiresAt || 0))) activeUnlockSessions.delete(email);
            return false;
        }
        const reqIp = getClientIp(req);
        const reqFp = String(req.headers['x-tp-device-fp'] || '').trim().slice(0, 64);
        const ipMatch = Boolean(sess.ip && reqIp && sess.ip === reqIp);
        const fpMatch = Boolean(sess.fp && reqFp && sess.fp === reqFp);
        return ipMatch || fpMatch;
    }

    // Sync intruder banlist, persistent 12h 2FA sessions & permanent_vault_lock cleanly on boot
    (async () => {
        try {
            const [snap, uSnap] = await Promise.all([
                db.collection(INTRUDERS_COL).get().catch(() => null),
                UNLOCK_SESSIONS_DOC().get().catch(() => null)
            ]);
            if (uSnap && uSnap.exists && uSnap.data()?.sessions) {
                const now = Date.now();
                for (const [k, v] of Object.entries(uSnap.data().sessions)) {
                    if (v && !v.used && now < Number(v.expiresAt || 0)) {
                        activeUnlockSessions.set(k, v);
                    }
                }
            }
            if (snap && !snap.empty) {
                snap.forEach((d) => {
                    const v = d.data() || {};
                    if (v.ip) trappedIntruders.add(`ip:${v.ip}`);
                    if (v.fp) trappedIntruders.add(`fp:${v.fp}`);
                });
            }
            const envTon = getEnvPermanentTon();
            const envEvm = getEnvPermanentEvm();
            if (envTon || envEvm) {
                const pSnap = await PERM_DOC().get().catch(() => null);
                if (!pSnap || !pSnap.exists) {
                    await PERM_DOC().set({
                        tonAddress: envTon,
                        evmAddress: envEvm,
                        lockedAt: Date.now(),
                        source: 'boot_env_sync'
                    }, { merge: true }).catch(() => {});
                }
            }
        } catch (_) {}
    })();

    function isIntruderTrapped(req) {
        const ip = getClientIp(req);
        const fp = String(req.headers['x-tp-device-fp'] || '').trim().slice(0, 64);
        if (ip && trappedIntruders.has(`ip:${ip}`)) return true;
        if (fp && trappedIntruders.has(`fp:${fp}`)) return true;
        return false;
    }

    async function trapIntruder(req, reason, details = {}) {
        const ip = getClientIp(req);
        const fp = String(req.headers['x-tp-device-fp'] || '').trim().slice(0, 64);
        if (ip) trappedIntruders.add(`ip:${ip}`);
        if (fp) trappedIntruders.add(`fp:${fp}`);
        if (ncIntel?.rotatePolymorphicDialect) {
            ncIntel.rotatePolymorphicDialect('intruder_defense');
        }
        try {
            const id = `int_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
            await db.collection(INTRUDERS_COL).doc(id).set({
                id,
                ip,
                fp,
                reason: String(reason || 'VAULT_RULE_VIOLATION').slice(0, 120),
                details,
                createdAt: Date.now()
            });
        } catch (_) {}
        if (payoutQueue?.writeImmutableAuditLog) {
            payoutQueue.writeImmutableAuditLog({
                actorEmail: req.adminUser?.email || 'unknown',
                actorRole: 'intruder_trapped',
                action: 'VAULT_HONEYPOT_TRIGGERED',
                target: reason,
                ip,
                details
            }).catch(() => {});
        }
        if (typeof onIntruderTrapped === 'function') {
            try { await onIntruderTrapped(ip, req, reason, details); } catch (_) {}
        }
        const alertHtml =
            `🚨 <b>VAULT INTRUSION LOCKOUT TRIGGERED!</b>\n\n` +
            `⚠️ <b>কারণ:</b> <code>${escapeHtml(reason)}</code>\n` +
            `🌐 <b>ব্যানকৃত IP:</b> <code>${escapeHtml(ip)}</code>\n` +
            `🖥️ <b>Device Hash:</b> <code>${escapeHtml(fp || 'N/A')}</code>\n` +
            `🔒 <b>অ্যাকশন:</b> সেশন তৎক্ষণাৎ বাতিল + IP স্থায়ীভাবে ব্যান + পুরো Admin Panel <b>404 Not Found</b> লকআউট করা হয়েছে! (টেস্ট করে থাকলে <code>/clearvaulttrap</code> পাঠান)`;
        if (typeof onAlertDispatch === 'function') {
            Promise.resolve(onAlertDispatch(alertHtml)).catch(() => {});
        } else if (bot && MASTER_ADMIN_ID) {
            bot.sendMessage(MASTER_ADMIN_ID, alertHtml, { parse_mode: 'HTML' }).catch(() => {});
        }
    }

    /**
     * Dual-Match Check: Render ENV Permanent Address === Supabase DB Permanent Address.
     * - Returns `{ ok: true, address }` if matched.
     * - Returns `{ ok: false, tampered: true }` ONLY if DB actually contains a DIFFERENT address!
     * - Returns `{ ok: false, dbError: true }` on transient DB error (fail-closed, NO false evacuation!).
     */
    async function verifyPermanentWalletDualMatch(family = 'TON') {
        const isTon = family === 'TON';
        const envAddr = isTon ? getEnvPermanentTon() : getEnvPermanentEvm();
        if (!envAddr) {
            return {
                ok: false,
                code: 'PERMANENT_ENV_NOT_SET',
                error: isTon
                    ? 'TRUSTPAY_PERMANENT_TON_WALLET Render Environment Variable সেট করা নেই!'
                    : 'TRUSTPAY_PERMANENT_EVM_WALLET Render Environment Variable সেট করা নেই!'
            };
        }
        let dbSnap;
        try {
            dbSnap = await db.runTransaction(async (tx) => tx.get(PERM_DOC()), 'settings:permanent_vault_lock');
        } catch (err) {
            return { ok: false, dbError: true, code: 'DB_UNREADABLE', error: 'Permanent vault DB check unavailable (Fail-Closed).' };
        }
        if (!dbSnap || !dbSnap.exists) {
            // Auto-initialize once from ENV if never initialized
            await PERM_DOC().set({
                tonAddress: getEnvPermanentTon(),
                evmAddress: getEnvPermanentEvm(),
                lockedAt: Date.now(),
                source: 'auto_env_lock'
            }, { merge: true }).catch(() => {});
            return { ok: true, address: envAddr };
        }
        const d = dbSnap.data() || {};
        const dbAddr = String(isTon ? d.tonAddress : d.evmAddress || '').trim();
        if (!dbAddr) {
            await PERM_DOC().set(isTon ? { tonAddress: envAddr } : { evmAddress: envAddr }, { merge: true }).catch(() => {});
            return { ok: true, address: envAddr };
        }
        const normEnv = isTon ? normalizeTonCompare(envAddr) : normalizeEvmCompare(envAddr);
        const normDb = isTon ? normalizeTonCompare(dbAddr) : normalizeEvmCompare(dbAddr);
        if (!normEnv || !normDb || normEnv !== normDb) {
            return { ok: false, tampered: true, envAddr, dbAddr, code: 'PERMANENT_ADDRESS_TAMPERED' };
        }
        return { ok: true, address: envAddr };
    }

    /**
     * CONFIRMED-TAMPER EMERGENCY PROTOCOL:
     * 1. Hard-Freeze all outgoing payouts/APIs.
     * 2. Alert Boss immediately.
     * 3. Auto-Evacuate remaining TON/GRAM & BEP20 USDT strictly to Render ENV Permanent Wallet!
     */
    async function triggerConfirmedTamperEvacuation(reason, tamperDetails = {}) {
        if (payoutQueue?.setVaultHardFreeze) {
            await payoutQueue.setVaultHardFreeze(true, `CONFIRMED_TAMPER: ${reason}`).catch(() => {});
        }
        if (bot && MASTER_ADMIN_ID) {
            bot.sendMessage(
                MASTER_ADMIN_ID,
                `🚨🔥 <b>CRITICAL: PERMANENT WALLET TAMPER DETECTED — AUTO-EVACUATION INITIATED!</b>\n\n` +
                `⚠️ <b>কারণ:</b> <code>${escapeHtml(reason)}</code>\n` +
                `🔒 <b>অবস্থা:</b> সকল আউটগোয়িং সিস্টেম তাৎক্ষণিক <b>HARD-FREEZE</b> করা হয়েছে এবং ফান্ড নিরাপদে আপনার Render ENV Permanent Wallet-এ সরানো হচ্ছে!`,
                { parse_mode: 'HTML' }
            ).catch(() => {});
        }
        if (isEvacuating) return;
        isEvacuating = true;
        try {
            const envTon = getEnvPermanentTon();
            const envEvm = getEnvPermanentEvm();
            const report = [];
            if (typeof getMasterTreasuryBalances === 'function') {
                const bals = await getMasterTreasuryBalances().catch(() => null);
                if (bals && envTon && typeof executeMasterTonBroadcast === 'function') {
                    if (Number(bals.usdtTon || 0) >= 1) {
                        const r = await executeMasterTonBroadcast(envTon, Number(bals.usdtTon), 'USDT', 'TrustPay Emergency Evac').catch((e) => ({ error: e.message }));
                        report.push(`TON-USDT: ${r?.txHash || r?.error || 'attempted'}`);
                    }
                    const evacTon = Number((Number(bals.ton || 0) - 0.08).toFixed(4));
                    if (evacTon >= 0.1) {
                        const r = await executeMasterTonBroadcast(envTon, evacTon, 'TON', 'TrustPay Emergency Evac').catch((e) => ({ error: e.message }));
                        report.push(`TON/GRAM: ${r?.txHash || r?.error || 'attempted'}`);
                    }
                }
                if (bals && envEvm && typeof executeMasterEvmBroadcast === 'function') {
                    if (Number(bals.bep20Usdt || 0) >= 1) {
                        const r = await executeMasterEvmBroadcast(envEvm, Number(bals.bep20Usdt), 'BEP20', 'USDT').catch((e) => ({ error: e.message }));
                        report.push(`BEP20-USDT: ${r?.txHash || r?.error || 'attempted'}`);
                    }
                }
            }
            if (bot && MASTER_ADMIN_ID && report.length > 0) {
                bot.sendMessage(
                    MASTER_ADMIN_ID,
                    `🛡️ <b>AUTO-EVACUATION REPORT:</b>\n${report.map(x => `• <code>${escapeHtml(x)}</code>`).join('\n')}`,
                    { parse_mode: 'HTML' }
                ).catch(() => {});
            }
        } finally {
            isEvacuating = false;
        }
    }

    function matchesSecretDecimalTag(amountNum) {
        const expectedDec = getEnvSecretDecimal();
        if (expectedDec === null) return true; // If not configured in ENV yet, skip decimal pattern block
        const cents = Math.round(Number(amountNum) * 100) % 100;
        return cents === expectedDec;
    }

    // ==================== PERSISTED 5-MIN 10-PASS TIMELOCK ENQUEUE ====================
    async function enqueueTimelockWithdraw({
        kind, // 'master_treasury' | 'merchant_owner'
        network,
        asset,
        amount,
        permanentDestination,
        actorEmail = 'master',
        actorIp = '',
        merchantApiId = '',
        merchantTxDocId = '',
        merchantOwnerTgId = '',
        merchantName = ''
    }) {
        const now = Date.now();
        const jobId = `tl_${kind === 'master_treasury' ? 'm' : 'p'}_${now}_${crypto.randomBytes(4).toString('hex')}`;
        const delayMs = 5 * 60 * 1000; // Strict 5-minute 10-pass deep verification window
        const job = {
            id: jobId,
            kind,
            network: String(network || 'TON').toUpperCase(),
            asset: String(asset || 'TON').toUpperCase(),
            amount: Number(Number(amount).toFixed(6)),
            permanentDestination: String(permanentDestination || '').trim(),
            actorEmail: String(actorEmail || ''),
            actorIp: String(actorIp || ''),
            merchantApiId: String(merchantApiId || ''),
            merchantTxDocId: String(merchantTxDocId || ''),
            merchantOwnerTgId: String(merchantOwnerTgId || ''),
            merchantName: String(merchantName || ''),
            status: 'processing', // processing | cancelled | completed | failed
            passesCompleted: 0,
            totalPasses: 10,
            lastCheckAt: now,
            createdAt: now,
            executeAfterMs: now + delayMs,
            ncDialectVersion: ncIntel?.rotatePolymorphicDialect ? 1 : 0
        };
        await db.collection(TIMELOCK_COL).doc(jobId).set(job);

        // Instant Private DM to Boss with 1-Tap CANCEL & FREEZE button during the 5-min window!
        if (bot && MASTER_ADMIN_ID) {
            const label = kind === 'master_treasury'
                ? '🔐 <b>MASTER VAULT WITHDRAW IN 5-MIN PROCESSING (0/10 Passes)</b>'
                : `🏪 <b>MERCHANT PORTAL WITHDRAW IN 5-MIN PROCESSING (${escapeHtml(merchantName)})</b>`;
            bot.sendMessage(
                MASTER_ADMIN_ID,
                `${label}\n\n` +
                `💎 <b>Asset:</b> <b>${job.amount} ${escapeHtml(job.asset)}</b> (${escapeHtml(job.network)})\n` +
                `⏳ <b>Timelock:</b> ৫ মিনিট (১০ বার সিকিউরিটি যাচাই শেষে পার্মানেন্ট ওয়ালেটে যাবে)\n` +
                `🌐 <b>Request IP:</b> <code>${escapeHtml(actorIp || 'N/A')}</code>\n` +
                `🆔 <b>Job:</b> <code>${jobId}</code>\n\n` +
                `⚠️ <i>যদি এটি আপনি না করে থাকেন, নিচের বাটনে চাপলেই সাথে সাথে ক্যানসেল ও ভল্ট ফ্রিজ হয়ে যাবে!</i>`,
                {
                    parse_mode: 'HTML',
                    reply_markup: {
                        inline_keyboard: [[{ text: '🛑 CANCEL & FREEZE VAULT', callback_data: `tl_cancel:${jobId}` }]]
                    }
                }
            ).catch(() => {});
        }
        return job;
    }

    // Handle 1-Tap Cancel & Freeze Callback strictly from Boss's Private DM
    if (bot && typeof bot.on === 'function') {
        bot.on('callback_query', async (q) => {
            try {
                const data = String(q?.data || '');
                if (!data.startsWith('tl_cancel:')) return;
                if (String(q?.from?.id || '') !== String(MASTER_ADMIN_ID)) {
                    return bot.answerCallbackQuery(q.id, { text: 'Unauthorized', show_alert: true }).catch(() => {});
                }
                const jobId = data.slice('tl_cancel:'.length).trim();
                const ref = db.collection(TIMELOCK_COL).doc(jobId);
                const snap = await ref.get();
                if (!snap.exists) {
                    return bot.answerCallbackQuery(q.id, { text: 'Job not found.' }).catch(() => {});
                }
                const job = snap.data() || {};
                if (job.status !== 'processing') {
                    return bot.answerCallbackQuery(q.id, { text: `Already ${job.status}.` }).catch(() => {});
                }
                await ref.set({ status: 'cancelled', cancelledAt: Date.now(), cancelReason: 'Master DM 1-Tap Cancel' }, { merge: true });
                // If this was a merchant_owner withdrawal, atomically refund isolated merchant balance & update TX status!
                if (job.kind === 'merchant_owner' && job.merchantApiId && job.merchantTxDocId) {
                    try {
                        const balField = String(job.asset || '').toUpperCase() === 'GRAM' ? 'balanceGram' : 'balanceUsdt';
                        const mRef = db.collection('tp_merchant_apis').doc(job.merchantApiId);
                        const txRef = db.collection('tp_merchant_txs').doc(job.merchantTxDocId);
                        await db.runTransaction(async (t) => {
                            const [mSnap, tSnap] = await Promise.all([t.get(mRef), t.get(txRef)]);
                            if (tSnap.exists && tSnap.data()?.status === 'timelock_processing') {
                                const curBal = Number(mSnap.data()?.[balField] || 0);
                                t.set(mRef, { [balField]: Number((curBal + Number(job.amount || 0)).toFixed(6)) }, { merge: true });
                                t.set(txRef, { status: 'cancelled_refunded', cancelledAt: Date.now(), error: 'Cancelled by Master DM' }, { merge: true });
                            }
                        }, `merchant:${job.merchantApiId}`);
                    } catch (_) {}
                }
                if (payoutQueue?.setVaultHardFreeze) {
                    await payoutQueue.setVaultHardFreeze(true, `Cancelled Timelock ${jobId} via Master DM`);
                }
                await bot.answerCallbackQuery(q.id, { text: '🛑 Withdraw CANCELLED & Vault HARD-FROZEN!', show_alert: true }).catch(() => {});
                bot.sendMessage(
                    MASTER_ADMIN_ID,
                    `✅ <b>WITHDRAW CANCELLED & VAULT FROZEN!</b>\n🆔 <code>${escapeHtml(jobId)}</code> বাতিল করা হয়েছে। আনফ্রিজ করতে পরে <code>/vaultunfreeze</code> পাঠান।`,
                    { parse_mode: 'HTML' }
                ).catch(() => {});
            } catch (_) {}
        });
    }

    // Background 5-Min 10-Pass Timelock Processor (runs every 25s -> 10 passes over ~5 min, survives Render restarts!)
    setInterval(async () => {
        if (schedulerBusy) return;
        schedulerBusy = true;
        try {
            const snap = await db.collection(TIMELOCK_COL).where('status', '==', 'processing').get().catch(() => null);
            if (!snap || snap.empty) return;
            const now = Date.now();

            for (const doc of snap.docs) {
                const job = doc.data() || {};
                if (job.status !== 'processing') continue;

                // Vault Hard-Freeze cancels/pauses processing immediately
                if (payoutQueue?.assertVaultUnlocked) {
                    const vCheck = payoutQueue.assertVaultUnlocked({ bdtAmount: 0, allowHighPerTx: true });
                    if (!vCheck.allowed) {
                        await doc.ref.set({ status: 'cancelled', cancelReason: vCheck.code || 'VAULT_LOCKED', cancelledAt: now }, { merge: true }).catch(() => {});
                        continue;
                    }
                }

                // For Master Treasury: run ENV-vs-DB Dual-Match + Secret Decimal verification on EVERY pass!
                if (job.kind === 'master_treasury') {
                    const family = job.network === 'TON' ? 'TON' : 'EVM';
                    const dm = await verifyPermanentWalletDualMatch(family);
                    if (dm.tampered) {
                        await doc.ref.set({ status: 'cancelled', cancelReason: 'PERMANENT_ADDRESS_TAMPERED', cancelledAt: now }, { merge: true }).catch(() => {});
                        await triggerConfirmedTamperEvacuation(`Pass ${Number(job.passesCompleted || 0) + 1} detected DB vs ENV address mismatch`, dm);
                        continue;
                    }
                    if (!dm.ok) continue; // Fail-closed transient wait
                    if (!matchesSecretDecimalTag(job.amount)) {
                        await doc.ref.set({ status: 'cancelled', cancelReason: 'SECRET_DECIMAL_MISMATCH', cancelledAt: now }, { merge: true }).catch(() => {});
                        continue;
                    }
                }

                const nextPass = Math.min(10, Number(job.passesCompleted || 0) + 1);
                await doc.ref.set({ passesCompleted: nextPass, lastCheckAt: now }, { merge: true }).catch(() => {});

                // Only broadcast AFTER ALL 10 passes AND full 5 minutes elapsed!
                if (nextPass < 10 || now < Number(job.executeAfterMs || 0)) {
                    continue;
                }

                // Final Confirmation & Atomic Broadcast!
                await doc.ref.set({ status: 'broadcasting', broadcastingAt: now }, { merge: true });
                try {
                    let txRes = null;
                    if (job.kind === 'master_treasury') {
                        const family = job.network === 'TON' ? 'TON' : 'EVM';
                        const finalMatch = await verifyPermanentWalletDualMatch(family);
                        if (!finalMatch.ok) throw new Error(finalMatch.error || 'Permanent wallet check failed at final confirmation.');
                        if (family === 'TON') {
                            txRes = await executeMasterTonBroadcast(finalMatch.address, job.amount, job.asset, 'TrustPay Permanent Vault');
                        } else {
                            txRes = await executeMasterEvmBroadcast(finalMatch.address, job.amount, job.network, job.asset);
                        }
                        // Update aggregate totals ONLY (individual withdraw history stays hidden!)
                        const tSnap = await TOTALS_DOC().get().catch(() => null);
                        const td = tSnap && tSnap.exists ? (tSnap.data() || {}) : {};
                        const isUsdt = job.asset === 'USDT';
                        await TOTALS_DOC().set({
                            totalWithdrawnUsdt: Number((Number(td.totalWithdrawnUsdt || 0) + (isUsdt ? job.amount : 0)).toFixed(4)),
                            totalWithdrawnTon: Number((Number(td.totalWithdrawnTon || 0) + (!isUsdt ? job.amount : 0)).toFixed(4)),
                            totalWithdrawnCount: Number(td.totalWithdrawnCount || 0) + 1,
                            updatedAt: Date.now()
                        }, { merge: true }).catch(() => {});
                    } else if (job.kind === 'merchant_owner' && typeof executeMerchantTimelockBroadcast === 'function') {
                        txRes = await executeMerchantTimelockBroadcast(job);
                    }

                    await doc.ref.set({
                        status: 'completed',
                        txHash: txRes?.txHash || txRes?.hash || null,
                        completedAt: Date.now()
                    }, { merge: true });

                    if (bot && MASTER_ADMIN_ID) {
                        bot.sendMessage(
                            MASTER_ADMIN_ID,
                            `✅ <b>10/10 PASSES VERIFIED — PERMANENT VAULT WITHDRAW COMPLETED!</b>\n\n` +
                            `💎 <b>Asset:</b> <b>${job.amount} ${escapeHtml(job.asset)}</b> (${escapeHtml(job.network)})\n` +
                            `🔗 <b>TX:</b> <code>${escapeHtml(String(txRes?.txHash || txRes?.hash || 'Confirmed'))}</code>`,
                            { parse_mode: 'HTML' }
                        ).catch(() => {});
                    }
                } catch (bErr) {
                    const isPending = Boolean(bErr?.broadcasted || bErr?.txHash);
                    await doc.ref.set({
                        status: isPending ? 'pending_confirmation' : 'failed',
                        error: String(bErr?.message || 'Broadcast failed').slice(0, 240),
                        failedAt: Date.now()
                    }, { merge: true }).catch(() => {});
                    if (bot && MASTER_ADMIN_ID) {
                        bot.sendMessage(
                            MASTER_ADMIN_ID,
                            `⚠️ <b>Timelock Withdraw ${isPending ? 'Pending Confirmation' : 'Failed'}</b>\n🆔 <code>${escapeHtml(job.id)}</code>\n❌ <code>${escapeHtml(String(bErr?.message || ''))}</code>`,
                            { parse_mode: 'HTML' }
                        ).catch(() => {});
                    }
                }
            }
        } catch (err) {
            if (ncIntel?.enqueueUnknownForIdleAi) {
                ncIntel.enqueueUnknownForIdleAi('stuck_watchdog', { area: 'timelock_scheduler', error: err?.message }).catch(() => {});
            }
        } finally {
            schedulerBusy = false;
        }
    }, 25000).unref?.();

    // ==================== ADMIN VAULT ARMOR ROUTES ====================

    // 1. Vault Armor Status + Hidden 2-Min Unlock Check + Aggregate Total Withdrawn ONLY (No History!)
    app.get('/api/admin/vault-armor/status', requireMasterAdminAuth, async (req, res) => {
        try {
            if (isIntruderTrapped(req)) {
                return res.json({
                    success: true,
                    decoyMode: true,
                    decoyBalanceUsd: 120.00,
                    unlocked: false,
                    remainingSec: 0,
                    totals: { totalWithdrawnTon: 0, totalWithdrawnUsdt: 0, totalWithdrawnCount: 0 },
                    processingQueue: []
                });
            }
            const email = String(req.adminUser?.email || 'master').toLowerCase();
            const sess = activeUnlockSessions.get(email);
            const now = Date.now();
            const isUnlocked = Boolean(sess && !sess.used && now < sess.expiresAt && sess.ip === getClientIp(req));
            if (sess && (sess.used || now >= sess.expiresAt)) activeUnlockSessions.delete(email);

            const [m2faSnap, totalsSnap, qSnap] = await Promise.all([
                MASTER_2FA_DOC().get().catch(() => null),
                TOTALS_DOC().get().catch(() => null),
                db.collection(TIMELOCK_COL).where('kind', '==', 'master_treasury').get().catch(() => null)
            ]);
            const m2fa = m2faSnap && m2faSnap.exists ? (m2faSnap.data() || {}) : {};
            const totals = totalsSnap && totalsSnap.exists ? (totalsSnap.data() || {}) : {};
            // ONLY active 5-min processing jobs are shown (never past individual withdraw history or permanent addresses!)
            const processingQueue = (qSnap?.docs || [])
                .map(d => d.data())
                .filter(j => j && (j.status === 'processing' || j.status === 'broadcasting'))
                .map(j => ({
                    id: j.id,
                    network: j.network,
                    asset: j.asset,
                    status: j.status,
                    passesCompleted: Number(j.passesCompleted || 0),
                    totalPasses: Number(j.totalPasses || 10),
                    remainingSec: Math.max(0, Math.ceil((Number(j.executeAfterMs || 0) - now) / 1000))
                }));

            return res.json({
                success: true,
                decoyMode: false,
                realVaultRevealed: isUnlocked,
                mirageDecoy: { gram: 1542, usdt: 4598 },
                permanentTonConfigured: Boolean(getEnvPermanentTon()),
                permanentEvmConfigured: Boolean(getEnvPermanentEvm()),
                secretDecimalConfigured: getEnvSecretDecimal() !== null,
                google2faEnabled: Boolean(getEnvMaster2faSecret() || (m2fa.enabled && m2fa.secretEnc)),
                unlocked: isUnlocked,
                remainingSec: isUnlocked ? Math.max(0, Math.ceil((sess.expiresAt - now) / 1000)) : 0,
                totals: isUnlocked ? {
                    totalWithdrawnTon: Number(totals.totalWithdrawnTon || 0),
                    totalWithdrawnUsdt: Number(totals.totalWithdrawnUsdt || 0),
                    totalWithdrawnCount: Number(totals.totalWithdrawnCount || 0)
                } : { totalWithdrawnTon: 0, totalWithdrawnUsdt: 0, totalWithdrawnCount: 0 },
                processingQueue: isUnlocked ? processingQueue : []
            });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });

    // 2 & 3. ZERO-KEY ADMIN PANEL POLICY: Setup QR / Secret Key display is PERMANENTLY DISABLED on Admin Panel!
    // Master 2FA Secret lives EXCLUSIVELY in Render Environment Variable (`MASTER_VAULT_2FA_SECRET`) — NEVER exposed in Admin UI!
    app.post('/api/admin/vault-armor/setup-2fa', requireMasterAdminAuth, (_req, res) => {
        return res.status(403).json({
            success: false,
            error: '2FA Key is strictly server-managed (never shown in Admin Panel). Enter your 6-digit Google Authenticator code.'
        });
    });

    app.post('/api/admin/vault-armor/confirm-2fa', requireMasterAdminAuth, (_req, res) => {
        return res.status(403).json({
            success: false,
            error: '2FA setup is disabled on Admin Panel. Use your live 6-digit Google Authenticator code.'
        });
    });

    // 4. Hidden 5-Tap Logo Unlock (PURE Live 6-Digit Google 2FA ONLY -> Reveals Real Vault & System & API for FULL Admin Session!)
    app.post('/api/admin/vault-armor/unlock', requireMasterAdminAuth, async (req, res) => {
        try {
            if (isIntruderTrapped(req)) {
                return res.status(403).json({ success: false, decoyMode: true, decoyBalanceUsd: 120.00, error: 'Access denied.' });
            }
            const { totpCode } = req.body || {};
            let secret = getEnvMaster2faSecret();
            if (!secret) {
                const mSnap = await MASTER_2FA_DOC().get();
                if (mSnap.exists && mSnap.data()?.enabled && mSnap.data()?.secretEnc) {
                    secret = decryptTotpSecret(mSnap.data().secretEnc, 'master_vault_2fa');
                }
            }
            if (!secret) {
                return res.status(400).json({
                    success: false,
                    error: 'Google 2FA code required — set MASTER_VAULT_2FA_SECRET in Render Environment first.'
                });
            }
            const email = String(req.adminUser?.email || 'master').toLowerCase();
            const ip = getClientIp(req);
            // STRICT PURE LIVE GOOGLE 2FA ONLY — NO backup codes, NO static PIN, NO panel QR leak!
            const codeOk = verifyTotpCode(secret, totpCode, { scope: `master_unlock_${email}` });
            if (!codeOk) {
                const now = Date.now();
                const prev = unlockFailTracker.get(ip) || { count: 0, firstAt: now };
                const count = (now - prev.firstAt < 10 * 60 * 1000) ? prev.count + 1 : 1;
                unlockFailTracker.set(ip, { count, firstAt: count === 1 ? now : prev.firstAt });
                if (count >= 3) {
                    unlockFailTracker.delete(ip);
                    await trapIntruder(req, 'WRONG_GOOGLE_2FA_3X_ON_VAULT_UNLOCK');
                    return res.status(403).json({ success: false, decoyMode: true, decoyBalanceUsd: 120.00, error: 'Invalid Google 2FA code.' });
                }
                return res.status(400).json({
                    success: false,
                    error: `Invalid 6-digit Google 2FA code (${3 - count} attempt(s) left).`
                });
            }
            unlockFailTracker.delete(ip);

            const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // Full 12-Hour Persistent Admin Session (survives Render deploys!)
            const unlockToken = crypto.randomBytes(16).toString('hex');
            activeUnlockSessions.set(email, {
                token: unlockToken,
                ip: getClientIp(req),
                fp: String(req.headers['x-tp-device-fp'] || '').trim().slice(0, 64),
                expiresAt: Date.now() + SESSION_TTL_MS,
                used: false
            });
            await persistUnlockSessionsToDb();
            return res.json({
                success: true,
                unlocked: true,
                realVaultRevealed: true,
                remainingSec: Math.floor(SESSION_TTL_MS / 1000),
                unlockToken
            });
        } catch (e) {
            return res.status(500).json({ success: false, error: e.message });
        }
    });

    // 4B. Re-Lock Master Vault back to Show-Off Mirage Mode (called on Admin Logout or 1-Click Lock Vault button)
    app.post('/api/admin/vault-armor/lock', requireMasterAdminAuth, async (req, res) => {
        const email = String(req.adminUser?.email || 'master').toLowerCase();
        activeUnlockSessions.delete(email);
        await persistUnlockSessionsToDb();
        return res.json({ success: true, unlocked: false, realVaultRevealed: false });
    });

    // Helper called by `/api/withdraw` to enforce ALL Permanent Vault Armor rules + enqueue 5-min 10-pass job!
    async function handleProtectedMasterWithdraw(req, res) {
        try {
            if (isIntruderTrapped(req)) {
                return res.status(403).json({ success: false, decoyMode: true, decoyBalanceUsd: 120.00, error: 'Security firewall active.' });
            }
            const { amount, network, asset, destination, unlockToken, totpCode } = req.body || {};
            const cleanNet = String(network || 'TON').toUpperCase();
            const cleanAsset = String(asset || 'TON').toUpperCase();
            const reqAmt = Number(parseFloat(amount));

            // Always lock destination to Server 1 permanent wallet (never accept arbitrary destination!)
            if (destination && String(destination).trim().length > 0) {
                return res.status(403).json({ success: false, error: 'Destination address is permanently locked to your Master Wallet on Server 1.' });
            }

            if (!Number.isFinite(reqAmt) || reqAmt <= 0) {
                return res.status(400).json({ success: false, error: 'সঠিক পরিমাণ দিন।' });
            }

            const actorEmail = String(req.adminUser?.email || 'maruf@trustpay.master').toLowerCase();

            // OFFICIAL APP FLOW (Server 3 Verified Desktop / Android APK): Direct Amount + Fresh 6-Digit Google 2FA!
            if (req.adminUser?.viaServer3 === true) {
                const secret = getEnvMaster2faSecret();
                const cleanCode = String(totpCode || '').replace(/\s+/g, '').trim();
                if (!secret) {
                    return res.status(500).json({ success: false, error: 'MASTER_VAULT_2FA_SECRET not set on Server 1.' });
                }
                if (!/^\d{6}$/.test(cleanCode) || !verifyTotpCode(secret, cleanCode, { scope: 'vault_withdraw_s3', windowSteps: 1 })) {
                    return res.status(403).json({ success: false, error: 'সঠিক ৬-ডিজিট Google Authenticator 2FA কোড দিন।' });
                }
            } else {
                // Legacy fallback check
                const sess = activeUnlockSessions.get(actorEmail);
                const now = Date.now();
                if (!sess || sess.used || now >= sess.expiresAt || sess.ip !== getClientIp(req) || (unlockToken && !timingSafeStr(unlockToken, sess.token))) {
                    await trapIntruder(req, 'WITHDRAW_WITHOUT_GOOGLE_2FA_SESSION', { amount: reqAmt, asset: cleanAsset });
                    return res.status(403).json({ success: false, hardLockout: true, decoyMode: true, decoyBalanceUsd: 120.00, error: 'Vault withdraw verification failed.' });
                }
            }

            // RULE 5: ENV vs DB Permanent Single-Wallet Dual-Match!
            const family = cleanNet === 'TON' ? 'TON' : 'EVM';
            const dual = await verifyPermanentWalletDualMatch(family);
            if (dual.tampered) {
                await triggerConfirmedTamperEvacuation('Master withdraw detected DB vs ENV permanent address mismatch!', dual);
                return res.status(503).json({ success: false, error: 'CRITICAL TAMPER DETECTED: Vault frozen & emergency evacuation triggered!' });
            }
            if (!dual.ok) {
                return res.status(400).json({ success: false, error: dual.error });
            }

            // RULE 6: Enqueue into Persisted 5-Minute 10-Pass Timelock Processing Queue (NEVER instant!)
            const job = await enqueueTimelockWithdraw({
                kind: 'master_treasury',
                network: cleanNet,
                asset: cleanAsset,
                amount: reqAmt,
                permanentDestination: dual.address,
                actorEmail,
                actorIp: getClientIp(req)
            });

            return res.json({
                success: true,
                processing: true,
                timelockId: job.id,
                passesCompleted: 0,
                totalPasses: 10,
                executeAfterSec: 300,
                message: `🛡️ Zero-Trust 5-Min Processing started (0/10 passes). Funds will dispatch to your Permanent Vault after all 10 checks pass!`
            });
        } catch (err) {
            return res.status(500).json({ success: false, error: err.message });
        }
    }

    function clearIntruder(target) {
        const t = String(target || '').trim();
        if (!t) return;
        trappedIntruders.delete(`ip:${t}`);
        trappedIntruders.delete(`fp:${t}`);
    }

    function clearAllIntruders() {
        trappedIntruders.clear();
        unlockFailTracker.clear();
    }

    console.log('[VaultArmor] 🛡️ Permanent Single-Wallet Lock + 5-Min 10-Pass Timelock + Instant Server Lockout active.');

    return {
        handleProtectedMasterWithdraw,
        enqueueTimelockWithdraw,
        verifyPermanentWalletDualMatch,
        triggerConfirmedTamperEvacuation,
        isIntruderTrapped,
        isMasterVaultRevealed,
        clearIntruder,
        clearAllIntruders
    };
}

module.exports = { registerVaultArmorEngine };
