/**
 * TrustPay Zero-Trust Daily Bonus & 7-Day Weekly Streak Engine
 * -------------------------------------------------------------------------
 * Rules:
 *  - 7-Day Weekly Streak (Bangladesh Time UTC+6, Monday 00:00 BDT week boundary)
 *  - Default Rewards (Admin-configurable live from Admin Panel):
 *      Day 1: ৳0.10 | Day 2: ৳0.20 | Day 3: ৳0.30 | Day 4: ৳0.40
 *      Day 5: ৳0.50 | Day 6: ৳0.60 | Day 7 (Jackpot): ৳5.00
 *  - Consecutive check-ins climb Day 1 -> Day 7.
 *  - Missing 1+ day resets the streak back to Day 1.
 *  - Anti-Farming Weekly Guard: Any day already rewarded in the same week
 *    (e.g., user claimed Days 1-3, missed Day 4, restarted at Day 1 in the same week)
 *    will NOT pay bonus BDT again that week — check-in rebuilds the streak at ৳0
 *    until they reach an unrewarded day or the new week begins!
 *  - Server-side UTC+6 clock only (immune to client clock manipulation),
 *    strict Telegram initData identity check, per-user financial mutex + serialized transactions.
 */

const BD_OFFSET_MS = 6 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const DEFAULT_DAILY_REWARDS = [0.10, 0.20, 0.30, 0.40, 0.50, 0.60, 5.00];

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

function parseDateKeyUtcMs(dateKey) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateKey || '').trim());
    if (!m) return null;
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function diffDaysBetweenKeys(startKey, endKey) {
    const a = parseDateKeyUtcMs(startKey);
    const b = parseDateKeyUtcMs(endKey);
    if (a === null || b === null) return null;
    return Math.round((b - a) / DAY_MS);
}

function shiftDateKey(dateKey, deltaDays) {
    const ms = parseDateKeyUtcMs(dateKey);
    if (ms === null) return '';
    const d = new Date(ms + Number(deltaDays || 0) * DAY_MS);
    const y = d.getUTCFullYear();
    const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
    const da = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${mo}-${da}`;
}

function getBdCalendarInfo(nowMs = Date.now()) {
    const bdMs = nowMs + BD_OFFSET_MS;
    const d = new Date(bdMs);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    const todayKey = `${y}-${m}-${day}`;

    // Yesterday in BDT
    const yDate = new Date(bdMs - DAY_MS);
    const yy = yDate.getUTCFullYear();
    const ym = String(yDate.getUTCMonth() + 1).padStart(2, '0');
    const yd = String(yDate.getUTCDate()).padStart(2, '0');
    const yesterdayKey = `${yy}-${ym}-${yd}`;

    // ISO-style week starting Monday 00:00 BDT
    const dow = (d.getUTCDay() + 6) % 7; // Mon=0 .. Sun=6
    const startOfTodayBdMs = Date.UTC(y, d.getUTCMonth(), d.getUTCDate());
    const startOfWeekBdMs = startOfTodayBdMs - dow * DAY_MS;
    const wkDate = new Date(startOfWeekBdMs);
    const weekKey = `${wkDate.getUTCFullYear()}-${String(wkDate.getUTCMonth() + 1).padStart(2, '0')}-${String(wkDate.getUTCDate()).padStart(2, '0')}`;

    const nextDayBdMs = startOfTodayBdMs + DAY_MS;
    const nextWeekBdMs = startOfWeekBdMs + 7 * DAY_MS;

    const secondsUntilNextDay = Math.max(1, Math.ceil((nextDayBdMs - bdMs) / 1000));
    const secondsUntilNextWeek = Math.max(1, Math.ceil((nextWeekBdMs - bdMs) / 1000));

    return {
        todayKey,
        yesterdayKey,
        weekKey,
        secondsUntilNextDay,
        secondsUntilNextWeek
    };
}

function normalizeRewardsArray(raw) {
    if (!Array.isArray(raw) || raw.length !== 7) {
        return [...DEFAULT_DAILY_REWARDS];
    }
    return raw.map((val, idx) => {
        const parsed = Number(val);
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > 500) {
            return DEFAULT_DAILY_REWARDS[idx];
        }
        return round2(parsed);
    });
}

function registerDailyBonusEngine({
    app,
    db,
    bot,
    PE = {},
    FieldValue,
    requireAdminAuth,
    verifyRequestCallerIdentity,
    acquireUserFinancialLock,
    releaseUserFinancialLock,
    checkRateLimit,
    checkUserAccountActive,
    saveUserMasterData,
    getWebAppUrl,
    getClientIp,
    MASTER_ADMIN_ID = process.env.MASTER_ADMIN_ID || '8799135330',
    invalidateLeaderboardCache
}) {
    const E = {
        fire: PE.fire || '<tg-emoji emoji-id="5420315771991497307">🔥</tg-emoji>',
        crown: PE.crown || '<tg-emoji emoji-id="5467406098367521267">👑</tg-emoji>',
        flyingCash: PE.flyingCash || '<tg-emoji emoji-id="5472030678633684592">💸</tg-emoji>',
        moneyBag: PE.moneyBag || '<tg-emoji emoji-id="5375296873982604963">💰</tg-emoji>',
        globe: PE.globe || '<tg-emoji emoji-id="5447410659077661506">🌐</tg-emoji>',
        party: PE.party || '<tg-emoji emoji-id="5436040291507247633">🎉</tg-emoji>'
    };
    let configCache = {
        ts: 0,
        data: {
            enabled: true,
            rewards: [...DEFAULT_DAILY_REWARDS],
            updatedAt: 0
        }
    };

    async function loadDailyBonusConfig(force = false) {
        if (!force && configCache.ts > 0 && (Date.now() - configCache.ts < 30000)) {
            return configCache.data;
        }
        try {
            const snap = await db.collection('settings').doc('daily_bonus_config').get();
            if (snap.exists) {
                const d = snap.data() || {};
                const normalized = {
                    enabled: d.enabled !== false,
                    rewards: normalizeRewardsArray(d.rewards),
                    updatedAt: Number(d.updatedAt || 0)
                };
                configCache = { ts: Date.now(), data: normalized };
                return normalized;
            }
            const defaults = { enabled: true, rewards: [...DEFAULT_DAILY_REWARDS], updatedAt: 0 };
            configCache = { ts: Date.now(), data: defaults };
            return defaults;
        } catch (err) {
            console.warn('[DailyBonus] Config load failed (fail-closed):', err?.message || err);
            // ZERO-TRUST: Never fail-open to enabled:true defaults when DB read fails!
            if (configCache.ts > 0 && configCache.data) {
                return configCache.data;
            }
            throw new Error('ডেইলি বোনাস কনফিগারেশন লোড করা যাচ্ছে না। একটু পর চেষ্টা করুন।');
        }
    }

    function computeUserStreakState(rawDoc, cfg, cal) {
        const doc = rawDoc || {};
        const rawClaimedDays = Array.isArray(doc.claimedDaysInWeek)
            ? Array.from(new Set(doc.claimedDaysInWeek.map((x) => Number(x)).filter((x) => x >= 1 && x <= 7))).sort((a, b) => a - b)
            : [];

        const lastClaimDate = String(doc.lastClaimDate || '');
        const claimedToday = lastClaimDate === cal.todayKey;
        const isConsecutiveFromYesterday = lastClaimDate === cal.yesterdayKey;
        const rawWeekStreak = Math.max(0, Math.min(7, Number(doc.weekStreak ?? Math.min(7, Number(doc.currentStreak || 0)))));

        // Rolling per-user 7-day cycle anchor (never breaks a Day 1->Day 2 streak on Monday!)
        let inferredCycleStart = '';
        if (parseDateKeyUtcMs(doc.cycleStartDate) !== null) {
            inferredCycleStart = String(doc.cycleStartDate);
        } else if (parseDateKeyUtcMs(lastClaimDate) !== null && rawWeekStreak >= 1) {
            inferredCycleStart = shiftDateKey(lastClaimDate, -(rawWeekStreak - 1));
        } else if (parseDateKeyUtcMs(doc.weekKey) !== null) {
            inferredCycleStart = String(doc.weekKey);
        }

        let currentStreak = 0;
        let weekStreak = 0;
        let streakBroken = false;
        let nextDay = 1;
        let weekCompleted = false;
        let claimedDaysInWeek = [];
        let weekEarnedBdt = 0;
        let cycleStartDate = cal.todayKey;

        if (claimedToday) {
            currentStreak = Math.max(1, Number(doc.currentStreak || 1));
            weekStreak = Math.max(1, Math.min(7, rawWeekStreak || Math.min(7, currentStreak)));
            claimedDaysInWeek = rawClaimedDays.length > 0
                ? rawClaimedDays
                : Array.from({ length: weekStreak }, (_, i) => i + 1);
            weekEarnedBdt = round2(doc.weekEarnedBdt || 0);
            cycleStartDate = inferredCycleStart || shiftDateKey(cal.todayKey, -(weekStreak - 1));
            weekCompleted = weekStreak >= 7;
            nextDay = weekCompleted ? 7 : Math.min(7, weekStreak + 1);
        } else if (isConsecutiveFromYesterday) {
            // Keep consecutive streak climbing seamlessly across Monday & every week (1 -> 7 -> 8 -> 100+!)
            currentStreak = Math.max(0, Number(doc.currentStreak || 0));
            if (rawWeekStreak >= 7) {
                // Yesterday completed Day 7 Jackpot -> start a fresh 7-day reward cycle today while keeping total streak alive!
                weekStreak = 0;
                nextDay = 1;
                claimedDaysInWeek = [];
                weekEarnedBdt = 0;
                cycleStartDate = cal.todayKey;
                weekCompleted = false;
            } else {
                // Continue active 7-day cycle cleanly (e.g., Sunday Day 1 -> Monday Day 2!)
                weekStreak = rawWeekStreak;
                nextDay = Math.min(7, weekStreak + 1);
                claimedDaysInWeek = rawClaimedDays;
                weekEarnedBdt = round2(doc.weekEarnedBdt || 0);
                cycleStartDate = inferredCycleStart || shiftDateKey(cal.yesterdayKey, -Math.max(0, weekStreak - 1));
                weekCompleted = false;
            }
        } else {
            // Missed at least 1 day -> consecutive streak resets back to Day 1!
            if (Number(doc.currentStreak || 0) > 0 || rawClaimedDays.length > 0) {
                streakBroken = true;
            }
            currentStreak = 0;
            weekStreak = 0;
            nextDay = 1;
            weekCompleted = false;

            // Anti-farming 7-day rolling window guard: already-rewarded slots inside the same 7-day window rebuild at ৳0
            const daysSinceCycleStart = inferredCycleStart ? diffDaysBetweenKeys(inferredCycleStart, cal.todayKey) : null;
            const withinSame7DayCycle = daysSinceCycleStart !== null && daysSinceCycleStart >= 0 && daysSinceCycleStart < 7;
            if (withinSame7DayCycle) {
                cycleStartDate = inferredCycleStart;
                claimedDaysInWeek = rawClaimedDays;
                weekEarnedBdt = round2(doc.weekEarnedBdt || 0);
            } else {
                cycleStartDate = cal.todayKey;
                claimedDaysInWeek = [];
                weekEarnedBdt = 0;
            }
        }

        const alreadyRewardedTodaySlot = !claimedToday && !weekCompleted && claimedDaysInWeek.includes(nextDay);
        const canClaimToday = Boolean(cfg.enabled && !claimedToday && !weekCompleted);
        const todayRewardBdt = canClaimToday
            ? (alreadyRewardedTodaySlot ? 0 : round2(cfg.rewards[nextDay - 1] || 0))
            : 0;

        const days = cfg.rewards.map((amt, idx) => {
            const dayNum = idx + 1;
            const rewardedThisWeek = claimedDaysInWeek.includes(dayNum);
            const completedInCurrentRun = dayNum <= weekStreak;
            let status = 'locked';
            if (completedInCurrentRun) {
                status = 'claimed';
            } else if (canClaimToday && dayNum === nextDay) {
                status = rewardedThisWeek ? 'rebuild' : 'available';
            } else if (rewardedThisWeek) {
                status = 'claimed_earlier';
            }
            return {
                day: dayNum,
                rewardBdt: round2(amt),
                isJackpot: dayNum === 7,
                rewardedThisWeek,
                completedInCurrentRun,
                status
            };
        });

        return {
            enabled: Boolean(cfg.enabled),
            weekKey: cal.weekKey,
            cycleStartDate,
            todayKey: cal.todayKey,
            currentStreak,
            weekStreak,
            longestStreak: Math.max(currentStreak, Number(doc.longestStreak || 0)),
            totalEarnedBdt: round2(doc.totalEarnedBdt || 0),
            weekEarnedBdt,
            claimedToday,
            weekCompleted,
            streakBroken,
            canClaimToday,
            nextDay,
            alreadyRewardedTodaySlot,
            todayRewardBdt,
            claimedDaysInWeek,
            secondsUntilNextDay: cal.secondsUntilNextDay,
            secondsUntilNextWeek: cal.secondsUntilNextWeek,
            rewards: cfg.rewards,
            days
        };
    }

    // 1. MINIAPP: GET LIVE DAILY BONUS & STREAK STATUS
    app.get('/api/miniapp/daily-bonus/status/:userId', async (req, res) => {
        const strUid = String(req.params.userId || '').trim();
        if (!strUid || !/^\d+$/.test(strUid)) {
            return res.status(400).json({ success: false, error: 'অবৈধ ইউজার আইডি।' });
        }
        if (!checkRateLimit(`dbonus_status_${strUid}`, 40, 60000)) {
            return res.status(429).json({ success: false, error: 'অনেকবার রিকোয়েস্ট পাঠানো হয়েছে।' });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: 'অননুমোদিত রিকোয়েস্ট।' });
        }
        try {
            const [cfg, streakSnap] = await Promise.all([
                loadDailyBonusConfig(false),
                db.collection('tp_daily_streaks').doc(strUid).get()
            ]);
            const cal = getBdCalendarInfo(Date.now());
            const state = computeUserStreakState(streakSnap.exists ? streakSnap.data() : {}, cfg, cal);
            return res.json({ success: true, ...state });
        } catch (err) {
            return res.status(500).json({ success: false, error: 'ডেইলি বোনাস লোড করা যায়নি।' });
        }
    });

    // 2. MINIAPP: CLAIM TODAY'S DAILY BONUS / CHECK-IN (Zero-Trust Atomic)
    app.post('/api/miniapp/daily-bonus/claim', async (req, res) => {
        const { userId } = req.body || {};
        const strUid = String(userId || '').trim();
        if (!strUid || !/^\d+$/.test(strUid)) {
            return res.status(400).json({ success: false, error: 'অবৈধ ইউজার আইডি।' });
        }
        if (!checkRateLimit(`dbonus_claim_${strUid}`, 10, 60000)) {
            return res.status(429).json({ success: false, error: 'একটু অপেক্ষা করে আবার চেষ্টা করুন।' });
        }
        const clientIp = typeof getClientIp === 'function' ? getClientIp(req) : (req.ip || 'unknown');
        if (!checkRateLimit(`dbonus_ip_${clientIp}`, 25, 60000)) {
            return res.status(429).json({ success: false, error: 'একই নেটওয়ার্ক থেকে খুব বেশি চেষ্টা করা হয়েছে। একটু পর চেষ্টা করুন।' });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: 'অননুমোদিত রিকোয়েস্ট (Identity verification failed)।' });
        }

        const activeCheck = await checkUserAccountActive(strUid);
        if (!activeCheck.ok) {
            return res.status(403).json({ success: false, error: activeCheck.error });
        }
        // Require an existing registered user document (blocks stub-account farming!)
        const regSnap = await db.collection('users').doc(strUid).get().catch(() => null);
        if (!regSnap || !regSnap.exists) {
            return res.status(403).json({ success: false, error: 'অ্যাকাউন্ট পাওয়া যায়নি। প্রথমে TrustPay অ্যাপে সাইন-ইন করুন।' });
        }

        if (!acquireUserFinancialLock(strUid, 12000)) {
            return res.status(429).json({ success: false, error: 'আগের রিকোয়েস্ট প্রক্রিয়াধীন আছে। ২ সেকেন্ড পর চেষ্টা করুন।' });
        }

        try {
            const cfg = await loadDailyBonusConfig(true);
            if (!cfg.enabled) {
                return res.status(400).json({ success: false, error: 'ডেইলি বোনাস সাময়িকভাবে বন্ধ রয়েছে।' });
            }

            const nowMs = Date.now();
            const cal = getBdCalendarInfo(nowMs);

            let awardedDay = 1;
            let paidBdt = 0;
            let alreadyRewardedThisWeek = false;
            let nextState = null;

            await db.runTransaction(async (tx) => {
                const sRef = db.collection('tp_daily_streaks').doc(strUid);
                const sSnap = await tx.get(sRef);
                const existing = sSnap.exists ? (sSnap.data() || {}) : {};
                const preState = computeUserStreakState(existing, cfg, cal);

                if (preState.claimedToday) {
                    throw new Error('আপনি আজকের ডেইলি বোনাস ইতিমধ্যেই ক্লেইম করে ফেলেছেন! আগামীকাল আবার আসুন।');
                }
                if (preState.weekCompleted) {
                    throw new Error('এই সপ্তাহের ৭ দিনের সব বোনাস ক্লেইম সম্পন্ন! নতুন সপ্তাহে আবার শুরু হবে।');
                }

                awardedDay = preState.nextDay;
                alreadyRewardedThisWeek = preState.alreadyRewardedTodaySlot;
                paidBdt = alreadyRewardedThisWeek ? 0 : round2(cfg.rewards[awardedDay - 1] || 0);

                const nextClaimedDays = Array.from(new Set([...preState.claimedDaysInWeek, awardedDay])).sort((a, b) => a - b);
                const nextStreak = preState.currentStreak + 1;
                const nextWeekStreak = awardedDay;
                const nextLongest = Math.max(nextStreak, Number(existing.longestStreak || 0));
                const nextTotalEarned = round2((Number(existing.totalEarnedBdt) || 0) + paidBdt);
                const nextWeekEarned = round2(preState.weekEarnedBdt + paidBdt);

                const updatedDoc = {
                    userId: strUid,
                    weekKey: cal.weekKey,
                    cycleStartDate: preState.cycleStartDate || cal.todayKey,
                    lastClaimDate: cal.todayKey,
                    currentStreak: nextStreak,
                    weekStreak: nextWeekStreak,
                    longestStreak: nextLongest,
                    claimedDaysInWeek: nextClaimedDays,
                    weekEarnedBdt: nextWeekEarned,
                    totalEarnedBdt: nextTotalEarned,
                    totalClaims: Number(existing.totalClaims || 0) + 1,
                    lastRewardBdt: paidBdt,
                    updatedAt: nowMs
                };

                tx.set(sRef, updatedDoc, { merge: true });
                nextState = computeUserStreakState(updatedDoc, cfg, cal);
            }, `streak_${strUid}`);

            // Atomically credit BDT if paidBdt > 0 (including ledger provenance counter)
            let newBalance = null;
            let nextDailyBonusTotal = 0;
            if (paidBdt > 0) {
                await db.runTransaction(async (tx) => {
                    const uRef = db.collection('users').doc(strUid);
                    const uSnap = await tx.get(uRef);
                    const uData = uSnap.exists ? (uSnap.data() || {}) : {};
                    newBalance = round2((Number(uData.balance) || 0) + paidBdt);
                    nextDailyBonusTotal = round2((Number(uData.totalDailyBonusBdt) || 0) + paidBdt);
                    tx.set(uRef, {
                        balance: newBalance,
                        totalDailyBonusBdt: nextDailyBonusTotal,
                        updatedAt: nowMs
                    }, { merge: true });

                    const txRef = db.collection('transactions').doc(`daily_bonus_${strUid}_${cal.todayKey}`);
                    tx.set(txRef, {
                        userId: strUid,
                        type: 'daily_bonus',
                        title: awardedDay === 7 ? 'Day 7 Streak Jackpot!' : `Daily Streak Bonus (Day ${awardedDay})`,
                        day: awardedDay,
                        weekKey: cal.weekKey,
                        amount: paidBdt,
                        asset: 'BDT',
                        status: 'completed',
                        timestamp: nowMs,
                        createdAt: FieldValue.serverTimestamp()
                    });
                }, `user_${strUid}`);

                saveUserMasterData(strUid, { balance: newBalance, totalDailyBonusBdt: nextDailyBonusTotal });

                // Notify user on Day 7 Jackpot win with TrustPay Animated Emoji Card!
                if (awardedDay === 7 && bot && typeof bot.sendMessage === 'function') {
                    const webAppUrl = typeof getWebAppUrl === 'function' ? getWebAppUrl() : 'https://trustpay-bot.com/app/';
                    const jackpotMsg =
                        `<b>${E.fire} ৭-দিনের মেগা জ্যাকপট আনলক! (Day 7 Jackpot!)</b>\n\n` +
                        `<blockquote>${E.crown} <b>Streak Level:</b> <code>7 Days Completed</code>\n` +
                        `${E.flyingCash} <b>বোনাস (Bonus Credited):</b> <b>+৳${paidBdt.toFixed(2)} BDT</b>\n` +
                        `${E.moneyBag} <b>নতুন ব্যালেন্স (New Balance):</b> <code>৳${newBalance.toFixed(2)} BDT</code>\n` +
                        `${E.globe} <b>Status:</b> <code>Credited Instantly</code></blockquote>\n\n` +
                        `${E.party} <i>অভিনন্দন! প্রতি সপ্তাহে আপনার Trust Pay স্ট্রিক চালু রাখুন!</i>`;
                    bot.sendMessage(Number(strUid), jackpotMsg, {
                        parse_mode: 'HTML',
                        reply_markup: {
                            inline_keyboard: [[{ text: '🚀 ওপেন অ্যাপ (Trust Pay)', web_app: { url: webAppUrl } }]]
                        }
                    }).catch(() => {});
                }
            }

                if (typeof invalidateLeaderboardCache === 'function') invalidateLeaderboardCache();
                return res.json({
                success: true,
                awardedDay,
                paidBdt,
                alreadyRewardedThisWeek,
                newBalance,
                state: nextState
            });
        } catch (err) {
            return res.status(400).json({
                success: false,
                error: err?.message || 'বোনাস ক্লেইম করা যায়নি।'
            });
        } finally {
            releaseUserFinancialLock(strUid);
        }
    });

    // 3. ADMIN PANEL: GET LIVE DAILY BONUS CONFIG
    app.get('/api/admin/daily-bonus/config', requireAdminAuth, async (req, res) => {
        try {
            const cfg = await loadDailyBonusConfig(true);
            return res.json({ success: true, config: cfg });
        } catch (err) {
            return res.status(500).json({ success: false, error: err?.message || 'Failed to load daily bonus config' });
        }
    });

    // 4. ADMIN PANEL: UPDATE 7-DAY DAILY BONUS REWARDS & ENABLE TOGGLE LIVE
    app.post('/api/admin/daily-bonus/config', requireAdminAuth, async (req, res) => {
        try {
            const { enabled, rewards } = req.body || {};
            if (!Array.isArray(rewards) || rewards.length !== 7) {
                return res.status(400).json({ success: false, error: '7টি দিনের বোনাস অ্যামাউন্ট সঠিকভাবে দিন।' });
            }
            const cleanRewards = [];
            for (let i = 0; i < 7; i++) {
                const rawVal = rewards[i];
                if (rawVal === '' || rawVal === null || rawVal === undefined) {
                    return res.status(400).json({ success: false, error: `Day ${i + 1} এর অ্যামাউন্ট খালি রাখা যাবে না।` });
                }
                const rawNum = Number(rawVal);
                if (!Number.isFinite(rawNum) || rawNum < 0 || rawNum > 500) {
                    return res.status(400).json({ success: false, error: `Day ${i + 1} এর অ্যামাউন্ট ৳0 থেকে ৳500 এর মধ্যে সঠিক সংখ্যা হতে হবে।` });
                }
                cleanRewards.push(round2(rawNum));
            }
            const nextCfg = {
                enabled: enabled !== false,
                rewards: cleanRewards,
                updatedAt: Date.now()
            };
            await db.collection('settings').doc('daily_bonus_config').set(nextCfg, { merge: true });
            configCache = { ts: Date.now(), data: nextCfg };
            return res.json({ success: true, config: nextCfg });
        } catch (err) {
            return res.status(500).json({ success: false, error: err?.message || 'Failed to save daily bonus config' });
        }
    });

    // 5. OWNER-ONLY TELEGRAM COMMAND: /setstreak <days> [userId] (Master Admin private chat only!)
    const OWNER_UID = String(MASTER_ADMIN_ID || '8799135330');
    if (bot && typeof bot.onText === 'function') {
        bot.onText(/^\/setstreak(?:\s+(\d+))?(?:\s+(\d+))?$/i, async (msg, match) => {
            const senderId = String(msg?.from?.id || '');
            if (senderId !== OWNER_UID || String(msg?.chat?.type || '') !== 'private') return;
            const daysVal = Math.max(0, Math.min(9999, parseInt(match?.[1] || '100', 10) || 0));
            const targetUid = String(match?.[2] || OWNER_UID).trim();
            if (!/^\d+$/.test(targetUid)) return;
            try {
                const nowMs = Date.now();
                const cal = getBdCalendarInfo(nowMs);
                await db.runTransaction(async (tx) => {
                    const sRef = db.collection('tp_daily_streaks').doc(targetUid);
                    const sSnap = await tx.get(sRef);
                    const existing = sSnap.exists ? (sSnap.data() || {}) : {};
                    const wStreak = daysVal <= 0 ? 0 : Math.max(1, Math.min(7, Number(existing.weekStreak || existing.currentStreak || 1)));
                    const claimedInWk = Array.isArray(existing.claimedDaysInWeek) && existing.claimedDaysInWeek.length > 0
                        ? existing.claimedDaysInWeek
                        : (daysVal > 0 ? [1] : []);

                    tx.set(sRef, {
                        userId: targetUid,
                        weekKey: cal.weekKey,
                        cycleStartDate: daysVal > 0 ? (existing.cycleStartDate || shiftDateKey(cal.todayKey, -(wStreak - 1))) : cal.todayKey,
                        lastClaimDate: daysVal > 0 ? cal.todayKey : '',
                        currentStreak: daysVal,
                        weekStreak: wStreak,
                        longestStreak: daysVal,
                        claimedDaysInWeek: claimedInWk,
                        totalClaims: daysVal,
                        updatedAt: nowMs
                    }, { merge: true });
                }, `streak_${targetUid}`);

                if (typeof invalidateLeaderboardCache === 'function') invalidateLeaderboardCache();
                bot.sendMessage(
                    msg.chat.id,
                    `<b>${E.fire} Streak Updated!</b>\n\n<blockquote>👤 <b>User:</b> <code>${targetUid}</code>\n🔥 <b>Current Streak:</b> <code>${daysVal} Days</code></blockquote>\n\n<i>এখন Streak পেজে ঢুকে দেখুন বস!</i>`,
                    { parse_mode: 'HTML' }
                ).catch(() => {});
            } catch (err) {
                bot.sendMessage(msg.chat.id, `❌ Error: ${err?.message || 'failed'}`).catch(() => {});
            }
        });
    }

    console.log('[DailyBonus] 🔥 Zero-Trust Unlimited Streak & 7-Day Weekly Admin Rewards Engine active.');
}

module.exports = { registerDailyBonusEngine };
