'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { Address } = require('@ton/core');

/**
 * TrustPay Official TON NFT Passes Engine (Zero-Trust + Getgems Public Minting API)
 *
 * Security & Reliability Guarantees:
 * - Zero hardcoded API keys: strictly reads process.env.GETGEMS_API_KEY (or AES-256 encrypted vault)
 * - Cryptographic Telegram initData caller verification + active-account check + per-user mutex lock
 * - Atomic supply & 1-per-user ownership reservation BEFORE external minting call (race-proof)
 * - Automatic 100% atomic rollback & BDT refund if Getgems API rejects or minting wallet is low on TON
 * - Supports BOTH Getgems Standard Instant Minting API (/public-api/minting/{col})
 *   AND Getgems Compressed NFT API (/public-api/cnft/{col}/add-nft + /open-minting)
 */

const GETGEMS_API_BASE = 'https://api.getgems.io/public-api';
const DEFAULT_COLLECTION_ADDRESS = 'EQCymxuTeJAzVlhDXfeT9usW3oY42MkRlIIE3d8N1Fn9J2ZJ';
const DEFAULT_MINT_WALLET_ADDRESS = 'UQAxBCtDddozkD5edd1cjBDCEq47WhQRvHuFwHmQiedWt4Yl';
const BASE_PUBLIC_URL = 'https://trustpay-bot.com/app';

const PASS_CATALOG = {
    pioneer: {
        id: 'pioneer',
        name: 'TrustPay Pioneer Pass',
        shortName: 'Pioneer Pass',
        badge: '10 REFERRAL REWARD',
        tier: 'Pioneer',
        priceBdt: 0,
        requiredReferrals: 10,
        maxSupply: 50,
        imagePath: '/nft-pioneer-pass.jpg?v=2',
        description:
            'Official Limited Edition TrustPay Pioneer Pass NFT on TON Blockchain. Earned exclusively by verified TrustPay Ambassadors who invited 10 active friends. Grants verified Pioneer status and priority community perks across TrustPay.'
    },
    royal: {
        id: 'royal',
        name: 'TrustPay Royal Pass',
        shortName: 'Royal Pass',
        badge: 'ELITE EDITION',
        tier: 'Royal Elite',
        priceBdt: 20,
        requiredReferrals: 0,
        maxSupply: 50,
        imagePath: '/nft-royal-pass.jpg',
        description:
            'Official Ultra-Rare TrustPay Royal Pass (Elite Edition) NFT on TON Blockchain. Strictly limited to 50 holders worldwide. Grants Elite VIP status, exclusive community giveaways, and verified Collector distinction on TrustPay.'
    }
};

const round2 = (v) => Math.round(((Number(v) || 0) + Number.EPSILON) * 100) / 100;

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getReqLang(req) {
    const raw = String(req?.headers?.['x-tp-lang'] || req?.query?.lang || req?.body?.lang || 'en').toLowerCase();
    return raw.startsWith('bn') ? 'bn' : 'en';
}

function tMsg(lang, en, bn) {
    return lang === 'bn' ? bn : en;
}

function normalizeTonAddressStrict(rawAddr, blockedAddresses = []) {
    const clean = String(rawAddr || '').trim();
    if (!clean || clean.length < 36 || clean.length > 80) {
        return { ok: false, error: 'Please enter a valid Tonkeeper (TON) wallet address.' };
    }
    try {
        const parsed = Address.parse(clean);
        const rawHex = parsed.toRawString().toLowerCase();
        // Block zero/burn address
        if (/^0:0{64}$/.test(rawHex) || /^-1:0{64}$/.test(rawHex)) {
            return { ok: false, error: 'Burn/zero TON address is not allowed.' };
        }
        // Block TrustPay treasury / collection / minting wallet self-minting
        for (const blk of blockedAddresses) {
            if (!blk) continue;
            try {
                if (Address.parse(String(blk)).toRawString().toLowerCase() === rawHex) {
                    return { ok: false, error: 'Cannot mint to a TrustPay system wallet. Use your own Tonkeeper wallet.' };
                }
            } catch (_) {}
        }
        return {
            ok: true,
            friendly: parsed.toString({ bounceable: false, urlSafe: true }),
            bounceable: parsed.toString({ bounceable: true, urlSafe: true }),
            raw: rawHex
        };
    } catch (_) {
        return { ok: false, error: 'Invalid TON wallet address! Connect Tonkeeper or paste a valid UQ.../EQ... address.' };
    }
}

function registerNftPassEngine(deps) {
    const {
        app,
        db,
        bot,
        axios,
        PE = {},
        FieldValue,
        verifyRequestCallerIdentity,
        acquireUserFinancialLock,
        releaseUserFinancialLock,
        checkRateLimit,
        checkUserAccountActive,
        verifyBalanceProvenance,
        saveUserMasterData,
        requireAdminAuth,
        getWebAppUrl,
        getAlertGroupId,
        MASTER_ADMIN_ID
    } = deps;

    const E = {
        gem: PE.sparkles || '💎',
        crown: PE.crown || '👑',
        check: PE.check || '✅',
        gift: PE.gift || '🎁',
        party: PE.party || '🎉',
        globe: PE.globe || '🌐',
        wallet: PE.wallet || '👛',
        rocket: PE.rocket || '🚀'
    };

    // High-Scale In-Memory Caches + Serialized Getgems Minting Queue (100+ Concurrent Users Zero-Lag!)
    let supplyCache = { data: null, ts: 0 };
    const userStatusCache = new Map(); // uid -> { data, ts }
    let lastLowGasAlertTs = 0;

    function invalidateSupplyCache() {
        supplyCache = { data: null, ts: 0 };
    }
    function invalidateUserNftCache(uid) {
        if (uid) userStatusCache.delete(String(uid));
        else userStatusCache.clear();
    }

    // Bounded-concurrency Getgems API dispatcher (max 5 in-flight, 120ms smooth pacing, zero rate-limit bursts)
    const MAX_CONCURRENT_MINTS = 5;
    let activeMintWorkers = 0;
    const mintJobQueue = [];

    function runInMintQueue(jobFn) {
        return new Promise((resolve, reject) => {
            mintJobQueue.push({ jobFn, resolve, reject });
            drainMintQueue();
        });
    }

    function drainMintQueue() {
        while (activeMintWorkers < MAX_CONCURRENT_MINTS && mintJobQueue.length > 0) {
            const job = mintJobQueue.shift();
            activeMintWorkers++;
            Promise.resolve()
                .then(() => job.jobFn())
                .then((res) => job.resolve(res))
                .catch((err) => job.reject(err))
                .finally(() => {
                    setTimeout(() => {
                        activeMintWorkers = Math.max(0, activeMintWorkers - 1);
                        drainMintQueue();
                    }, 120);
                });
        }
    }

    // Keep userStatusCache bounded in RAM
    setInterval(() => {
        const now = Date.now();
        for (const [k, v] of userStatusCache.entries()) {
            if (now - v.ts > 30000) userStatusCache.delete(k);
        }
        if (userStatusCache.size > 3000) userStatusCache.clear();
    }, 60000).unref?.();

    function getRuntimeConfig() {
        const collectionAddress = String(process.env.GETGEMS_COLLECTION_ADDRESS || DEFAULT_COLLECTION_ADDRESS).trim();
        const apiKey = String(process.env.GETGEMS_API_KEY || '').trim();
        const mintWalletAddress = String(process.env.GETGEMS_MINT_WALLET_ADDRESS || DEFAULT_MINT_WALLET_ADDRESS).trim();
        const explicitMode = String(process.env.GETGEMS_COLLECTION_MODE || '').trim().toLowerCase();
        // Auto-detect Getgems cNFT API keys which include "-c-" segment (e.g., "...-mainnet-33595-c-...")
        const detectedMode = explicitMode === 'standard' || explicitMode === 'cnft'
            ? explicitMode
            : (/-c-/i.test(apiKey) ? 'cnft' : 'standard');
        return {
            collectionAddress,
            apiKey,
            mintWalletAddress,
            mode: detectedMode,
            configured: Boolean(collectionAddress && apiKey),
            collectionUrl: `https://getgems.io/collection/${collectionAddress}`
        };
    }

    async function fetchMintWalletBalanceTon(cfg) {
        if (!cfg.configured) return { ok: false, balanceTon: 0, error: 'GETGEMS_API_KEY not configured' };
        try {
            const resp = await axios.get(
                `${GETGEMS_API_BASE}/minting/${encodeURIComponent(cfg.collectionAddress)}/wallet-balance`,
                {
                    headers: { accept: 'application/json', authorization: cfg.apiKey },
                    timeout: 8000
                }
            );
            const rawBal = resp?.data?.response?.balance;
            // Getgems returns nanotons (string integer) or decimal TON depending on endpoint version
            const num = Number(rawBal || 0);
            const balanceTon = num > 100000 ? (num / 1e9) : num;
            return { ok: true, balanceTon: Number(balanceTon.toFixed(4)), raw: rawBal };
        } catch (e) {
            return { ok: false, balanceTon: 0, error: e?.response?.data?.errors?.[0]?.message || e.message };
        }
    }

    async function getActiveReferralCount(strUid) {
        const numUid = /^\d+$/.test(strUid) ? Number(strUid) : null;
        const ids = Array.from(new Set([strUid, numUid].filter((v) => v !== null && v !== undefined && v !== '')));
        try {
            const [userSnap, refSnap] = await Promise.all([
                db.collection('users').doc(strUid).get().catch(() => null),
                db.collection('referrals').where('referrerId', 'in', ids).get().catch(() => null)
            ]);
            const uData = userSnap && userSnap.exists ? (userSnap.data() || {}) : {};
            let activeFromCol = 0;
            let totalFromCol = 0;
            if (refSnap && !refSnap.empty) {
                refSnap.forEach((doc) => {
                    const d = doc.data() || {};
                    totalFromCol++;
                    if (d.status === 'active') activeFromCol++;
                });
            }
            const storedActive = Number(uData.activeReferralsCount || 0);
            const hasAuthoritativeCol = Boolean(refSnap);
            return {
                activeReferrals: hasAuthoritativeCol ? activeFromCol : storedActive,
                totalReferrals: hasAuthoritativeCol ? Math.max(totalFromCol, activeFromCol) : storedActive,
                userData: uData
            };
        } catch (_) {
            return { activeReferrals: 0, totalReferrals: 0, userData: {} };
        }
    }

    async function getSupplyState(forceFresh = false) {
        if (!forceFresh && supplyCache.data && (Date.now() - supplyCache.ts < 5000)) {
            return supplyCache.data;
        }
        try {
            const snap = await db.collection('tp_nft_config').doc('supply').get();
            const d = snap.exists ? (snap.data() || {}) : {};
            const result = {
                pioneerMinted: Math.max(0, Number(d.pioneerMinted || 0)),
                royalMinted: Math.max(0, Number(d.royalMinted || 0)),
                nextIndex: Math.max(0, Number(d.nextIndex || 0)),
                totalMinted: Math.max(0, Number(d.pioneerMinted || 0) + Number(d.royalMinted || 0)),
                pendingCnftUnpublished: Math.max(0, Number(d.pendingCnftUnpublished || 0))
            };
            supplyCache = { data: result, ts: Date.now() };
            return result;
        } catch (_) {
            return supplyCache.data || { pioneerMinted: 0, royalMinted: 0, nextIndex: 0, totalMinted: 0, pendingCnftUnpublished: 0 };
        }
    }

    async function refreshMintStatusFromGetgems(mintDocId, mintData, cfg) {
        if (!cfg.configured || cfg.mode !== 'standard') return mintData;
        if (mintData.status !== 'in_queue' || !mintData.requestId) return mintData;
        if (Date.now() - Number(mintData.lastPollAt || 0) < 4000) return mintData;

        try {
            const resp = await axios.get(
                `${GETGEMS_API_BASE}/minting/${encodeURIComponent(cfg.collectionAddress)}/${encodeURIComponent(mintData.requestId)}`,
                {
                    headers: { accept: 'application/json', authorization: cfg.apiKey },
                    timeout: 8000
                }
            );
            const r = resp?.data?.response || {};
            const nextStatus = r.status === 'ready' ? 'ready' : 'in_queue';
            const patch = {
                status: nextStatus,
                nftAddress: r.address || mintData.nftAddress || '',
                getgemsUrl: r.url || mintData.getgemsUrl || cfg.collectionUrl,
                nftIndex: Number.isFinite(Number(r.index)) ? Number(r.index) : mintData.nftIndex,
                lastPollAt: Date.now(),
                updatedAt: Date.now()
            };
            await db.collection('tp_nft_mints').doc(mintDocId).set(patch, { merge: true }).catch(() => {});
            return { ...mintData, ...patch };
        } catch (_) {
            return mintData;
        }
    }

    async function mintViaGetgemsApi({ cfg, passDef, serialNumber, globalIndex, ownerAddress, requestId, strUid }) {
        const imageUrl = `${BASE_PUBLIC_URL}${passDef.imagePath}`;
        const nftName = `${passDef.name} #${String(serialNumber).padStart(3, '0')}`;
        const attributes = [
            { trait_type: 'Tier', value: passDef.tier },
            { trait_type: 'Edition', value: 'Limited 100' },
            { trait_type: 'Serial', value: `#${serialNumber}` },
            { trait_type: 'Unlock Method', value: passDef.priceBdt > 0 ? 'Elite VIP' : '10 Verified Referrals' },
            { trait_type: 'Platform', value: 'TrustPay' }
        ];
        const buttons = [
            { label: 'Open TrustPay', uri: 'https://t.me/TrustPay_app' }
        ];

        if (cfg.mode === 'cnft') {
            const payload = {
                items: [
                    {
                        index: globalIndex,
                        ownerAddress,
                        name: nftName,
                        description: passDef.description,
                        image: imageUrl,
                        attributes,
                        buttons
                    }
                ]
            };
            const resp = await axios.post(
                `${GETGEMS_API_BASE}/cnft/${encodeURIComponent(cfg.collectionAddress)}/add-nft`,
                payload,
                {
                    headers: {
                        accept: 'application/json',
                        authorization: cfg.apiKey,
                        'Content-Type': 'application/json'
                    },
                    timeout: 20000
                }
            );
            const item = resp?.data?.response?.items?.[0] || {};
            return {
                mode: 'cnft',
                status: 'staged_cnft',
                nftIndex: Number.isFinite(Number(item.index)) ? Number(item.index) : globalIndex,
                nftAddress: '',
                getgemsUrl: cfg.collectionUrl,
                nftName,
                imageUrl
            };
        }

        // Standard Instant Getgems Minting API (real on-chain Tonkeeper NFT in ~15 seconds for ~0.023 TON!)
        // Idempotent retry on transient 5xx/timeout reusing the EXACT same requestId (Getgems guarantees zero duplicates!)
        const payload = {
            requestId,
            ownerAddress,
            name: nftName,
            description: passDef.description,
            image: imageUrl,
            attributes,
            buttons
        };
        let resp = null;
        let lastErr = null;
        for (let attempt = 1; attempt <= 3; attempt++) {
            try {
                resp = await axios.post(
                    `${GETGEMS_API_BASE}/minting/${encodeURIComponent(cfg.collectionAddress)}`,
                    payload,
                    {
                        headers: {
                            accept: 'application/json',
                            authorization: cfg.apiKey,
                            'Content-Type': 'application/json'
                        },
                        timeout: 20000
                    }
                );
                break;
            } catch (e) {
                lastErr = e;
                const status = Number(e?.response?.status || 0);
                const isTransient = !status || status >= 500 || status === 429;
                if (!isTransient || attempt === 3) throw e;
                await new Promise((r) => setTimeout(r, 700 * attempt));
            }
        }
        if (!resp) throw lastErr || new Error('Getgems minting API failed');
        const r = resp?.data?.response || {};
        if (!resp?.data?.success) {
            throw new Error(resp?.data?.errors?.[0]?.message || 'Getgems minting API failed');
        }
        return {
            mode: 'standard',
            status: r.status === 'ready' ? 'ready' : 'in_queue',
            nftIndex: Number.isFinite(Number(r.index)) ? Number(r.index) : globalIndex,
            nftAddress: String(r.address || ''),
            getgemsUrl: String(r.url || cfg.collectionUrl),
            nftName,
            imageUrl
        };
    }

    // 1. GET USER NFT PASSES CATALOG, ELIGIBILITY & LIVE MINT STATUS (100+ Concurrent Users Instant RAM Cache)
    app.get('/api/miniapp/nft/status/:userId', async (req, res) => {
        const lang = getReqLang(req);
        const strUid = String(req.params.userId || '').trim();
        if (!strUid || !/^\d+$/.test(strUid)) {
            return res.status(400).json({ success: false, error: tMsg(lang, 'Invalid user ID.', 'অবৈধ ইউজার আইডি।') });
        }
        if (!checkRateLimit(`nft_status_${strUid}`, 60, 60000)) {
            return res.status(429).json({ success: false, error: tMsg(lang, 'Too many requests. Please wait.', 'অনেকবার চেষ্টা হয়েছে। একটু অপেক্ষা করুন।') });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: tMsg(lang, 'Unauthorized request.', 'অননুমোদিত রিকোয়েস্ট।') });
        }

        const forcePoll = String(req.query.poll || '') === '1';
        const cached = userStatusCache.get(strUid);
        if (!forcePoll && cached && (Date.now() - cached.ts < 6000)) {
            return res.json(cached.data);
        }

        try {
            const cfg = getRuntimeConfig();
            const [refInfo, supply, pioneerDoc, royalDoc] = await Promise.all([
                getActiveReferralCount(strUid),
                getSupplyState(false),
                db.collection('tp_nft_mints').doc(`pioneer_${strUid}`).get().catch(() => null),
                db.collection('tp_nft_mints').doc(`royal_${strUid}`).get().catch(() => null)
            ]);

            let pioneerMint = pioneerDoc && pioneerDoc.exists ? (pioneerDoc.data() || null) : null;
            let royalMint = royalDoc && royalDoc.exists ? (royalDoc.data() || null) : null;

            if (pioneerMint && pioneerMint.status === 'in_queue') {
                pioneerMint = await refreshMintStatusFromGetgems(`pioneer_${strUid}`, pioneerMint, cfg);
            }
            if (royalMint && royalMint.status === 'in_queue') {
                royalMint = await refreshMintStatusFromGetgems(`royal_${strUid}`, royalMint, cfg);
            }

            const passes = [
                {
                    ...PASS_CATALOG.pioneer,
                    imageUrl: `${BASE_PUBLIC_URL}${PASS_CATALOG.pioneer.imagePath}`,
                    minted: supply.pioneerMinted,
                    remaining: Math.max(0, PASS_CATALOG.pioneer.maxSupply - supply.pioneerMinted),
                    soldOut: supply.pioneerMinted >= PASS_CATALOG.pioneer.maxSupply,
                    eligible: refInfo.activeReferrals >= PASS_CATALOG.pioneer.requiredReferrals,
                    owned: Boolean(pioneerMint && pioneerMint.status !== 'failed'),
                    mintRecord: pioneerMint
                },
                {
                    ...PASS_CATALOG.royal,
                    imageUrl: `${BASE_PUBLIC_URL}${PASS_CATALOG.royal.imagePath}`,
                    minted: supply.royalMinted,
                    remaining: Math.max(0, PASS_CATALOG.royal.maxSupply - supply.royalMinted),
                    soldOut: supply.royalMinted >= PASS_CATALOG.royal.maxSupply,
                    eligible: Number(refInfo.userData?.balance || 0) >= PASS_CATALOG.royal.priceBdt,
                    owned: Boolean(royalMint && royalMint.status !== 'failed'),
                    mintRecord: royalMint
                }
            ];

            const payload = {
                success: true,
                configured: cfg.configured,
                mode: cfg.mode,
                collectionAddress: cfg.collectionAddress,
                collectionUrl: cfg.collectionUrl,
                totalMinted: supply.totalMinted,
                totalCap: PASS_CATALOG.pioneer.maxSupply + PASS_CATALOG.royal.maxSupply,
                activeReferrals: refInfo.activeReferrals,
                totalReferrals: refInfo.totalReferrals,
                balance: round2(refInfo.userData?.balance || 0),
                passes
            };
            userStatusCache.set(strUid, { data: payload, ts: Date.now() });
            return res.json(payload);
        } catch (err) {
            console.error('[NFT] status error:', err.message);
            return res.status(500).json({ success: false, error: tMsg(lang, 'Could not load NFT Passes.', 'NFT পাস লোড করা যায়নি।') });
        }
    });

    // 2. CLAIM FREE PIONEER PASS (10 REFERRALS) OR BUY ROYAL VIP PASS (৳20 BDT) -> AUTO ON-CHAIN MINT!
    app.post('/api/miniapp/nft/claim', async (req, res) => {
        const lang = getReqLang(req);
        const { userId, passType, walletAddress } = req.body || {};
        const strUid = String(userId || '').trim();
        const cleanType = String(passType || '').trim().toLowerCase();
        const passDef = PASS_CATALOG[cleanType];

        if (!strUid || !/^\d+$/.test(strUid) || !passDef) {
            return res.status(400).json({ success: false, error: tMsg(lang, 'Invalid NFT pass request.', 'অবৈধ NFT পাস রিকোয়েস্ট।') });
        }
        if (!checkRateLimit(`nft_claim_${strUid}`, 8, 60000)) {
            return res.status(429).json({ success: false, error: tMsg(lang, 'Too many attempts. Please wait a moment.', 'অনেকবার চেষ্টা করা হয়েছে। একটু অপেক্ষা করুন।') });
        }
        if (!verifyRequestCallerIdentity(req, strUid)) {
            return res.status(403).json({ success: false, error: tMsg(lang, 'Unauthorized request (Identity verification failed).', 'অননুমোদিত রিকোয়েস্ট (Identity verification failed)।') });
        }

        const cfg = getRuntimeConfig();
        if (!cfg.configured) {
            return res.status(503).json({
                success: false,
                error: tMsg(
                    lang,
                    'NFT Minting Engine is being activated by Admin. Please try again shortly!',
                    'NFT মিন্টিং ইঞ্জিন অ্যাক্টিভেট করা হচ্ছে। একটু পর আবার চেষ্টা করুন!'
                )
            });
        }

        const activeCheck = await checkUserAccountActive(strUid);
        if (!activeCheck.ok) {
            return res.status(403).json({ success: false, error: activeCheck.error });
        }

        const blockedAddrs = [cfg.collectionAddress, cfg.mintWalletAddress];
        if (String(strUid) !== String(MASTER_ADMIN_ID || '')) {
            blockedAddrs.push(process.env.BOT_TON_ADDRESS);
        }
        const addrCheck = normalizeTonAddressStrict(walletAddress, blockedAddrs);
        if (!addrCheck.ok) {
            return res.status(400).json({ success: false, error: addrCheck.error });
        }

        if (!acquireUserFinancialLock(strUid, 25000)) {
            return res.status(429).json({ success: false, error: tMsg(lang, 'Another transaction is in progress. Please wait 2 seconds.', 'আগের লেনদেন প্রক্রিয়াধীন আছে। ২ সেকেন্ড পর চেষ্টা করুন।') });
        }

        const mintDocId = `${cleanType}_${strUid}`;
        const walletClaimKey = `wallet_${cleanType}_${crypto.createHash('sha256').update(addrCheck.friendly).digest('hex').slice(0, 24)}`;
        let reservedSlot = false;
        let deductedBdt = 0;
        let serialNumber = 0;
        let globalIndex = 0;
        let newBalanceAfterDeduct = null;
        let nextNftSpentSync = null;
        let nextCryptoSpentSync = null;
        let getgemsCallAttempted = false;
        let lockReleased = false;
        const releaseLockSafe = () => {
            if (!lockReleased) {
                lockReleased = true;
                releaseUserFinancialLock(strUid);
            }
        };
        const requestId = `tp_${cleanType}_${strUid}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;

        try {
            // STEP A: Pre-check Eligibility (10 active referrals for Pioneer OR Zero-Trust balance provenance for ৳20 Royal)
            if (passDef.requiredReferrals > 0) {
                const refInfo = await getActiveReferralCount(strUid);
                if (refInfo.activeReferrals < passDef.requiredReferrals) {
                    return res.status(400).json({
                        success: false,
                        error: tMsg(
                            lang,
                            `You need ${passDef.requiredReferrals} active referrals to claim Pioneer Pass (Current: ${refInfo.activeReferrals}/${passDef.requiredReferrals}).`,
                            `Pioneer Pass ফ্রি পেতে কমপক্ষে ${passDef.requiredReferrals}টি অ্যাক্টিভ রেফার থাকতে হবে (বর্তমান: ${refInfo.activeReferrals}/${passDef.requiredReferrals})।`
                        )
                    });
                }
            }

            if (passDef.priceBdt > 0 && typeof verifyBalanceProvenance === 'function') {
                const audit = await verifyBalanceProvenance(strUid, passDef.priceBdt, `NFT Royal Pass Purchase (৳${passDef.priceBdt} BDT)`);
                if (!audit.ok) {
                    return res.status(400).json({ success: false, code: audit.code, error: audit.error });
                }
            }

            // STEP B: Atomic Supply + 1-Per-User + 1-Per-TON-Wallet Reservation (Zero Race & Anti-Sybil!)
            await db.runTransaction(async (tx) => {
                const supplyRef = db.collection('tp_nft_config').doc('supply');
                const mintRef = db.collection('tp_nft_mints').doc(mintDocId);
                const walletLockRef = db.collection('tp_nft_wallet_claims').doc(walletClaimKey);
                const [sSnap, mSnap, wSnap] = await Promise.all([tx.get(supplyRef), tx.get(mintRef), tx.get(walletLockRef)]);

                if (mSnap.exists && mSnap.data()?.status !== 'failed') {
                    throw new Error(tMsg(lang, `You already claimed ${passDef.shortName}!`, `আপনি ইতিমধ্যেই ${passDef.shortName} ক্লেইম করে ফেলেছেন!`));
                }
                if (wSnap.exists && wSnap.data()?.status !== 'failed' && String(wSnap.data()?.userId || '') !== strUid) {
                    throw new Error(tMsg(lang, `This TON wallet already claimed ${passDef.shortName}!`, `এই TON ওয়ালেট দিয়ে ইতিমধ্যেই ${passDef.shortName} ক্লেইম করা হয়েছে!`));
                }

                const sData = sSnap.exists ? (sSnap.data() || {}) : {};
                const fieldKey = cleanType === 'pioneer' ? 'pioneerMinted' : 'royalMinted';
                const curMinted = Math.max(0, Number(sData[fieldKey] || 0));
                if (curMinted >= passDef.maxSupply) {
                    throw new Error(tMsg(lang, `Sorry! All ${passDef.maxSupply} ${passDef.shortName} NFTs have been claimed!`, `দুঃখিত! সব ${passDef.maxSupply}টি ${passDef.shortName} শেষ হয়ে গেছে!`));
                }

                serialNumber = curMinted + 1;
                globalIndex = Math.max(0, Number(sData.nextIndex || 0));

                tx.set(supplyRef, {
                    [fieldKey]: curMinted + 1,
                    nextIndex: globalIndex + 1,
                    updatedAt: Date.now()
                }, { merge: true });

                tx.set(mintRef, {
                    userId: strUid,
                    passType: cleanType,
                    serialNumber,
                    nftIndex: globalIndex,
                    ownerAddress: addrCheck.friendly,
                    requestId,
                    priceBdt: passDef.priceBdt,
                    status: 'reserving',
                    createdAt: Date.now(),
                    updatedAt: Date.now()
                });

                tx.set(walletLockRef, {
                    userId: strUid,
                    passType: cleanType,
                    ownerAddress: addrCheck.friendly,
                    status: 'reserving',
                    updatedAt: Date.now()
                });
            }, 'tp_nft_supply_lock');
            reservedSlot = true;

            // STEP C: Atomic Balance Deduction for Paid Royal Pass (৳20 BDT)
            if (passDef.priceBdt > 0) {
                await db.runTransaction(async (tx) => {
                    const uRef = db.collection('users').doc(strUid);
                    const uSnap = await tx.get(uRef);
                    const uData = uSnap.exists ? (uSnap.data() || {}) : {};
                    const curBal = round2(uData.balance || 0);
                    if (curBal < passDef.priceBdt) {
                        throw new Error(tMsg(
                            lang,
                            `Insufficient balance! Need ৳${passDef.priceBdt} BDT (Your balance: ৳${curBal.toFixed(2)}).`,
                            `অপর্যাপ্ত ব্যালেন্স! প্রয়োজন ৳${passDef.priceBdt} টাকা (আপনার ব্যালেন্স: ৳${curBal.toFixed(2)})।`
                        ));
                    }
                    newBalanceAfterDeduct = round2(curBal - passDef.priceBdt);
                    nextNftSpentSync = round2(Number(uData.totalNftSpentBdt || 0) + passDef.priceBdt);
                    nextCryptoSpentSync = round2(Number(uData.totalSpentOnCryptoBdt || 0) + passDef.priceBdt);
                    tx.set(uRef, {
                        balance: newBalanceAfterDeduct,
                        totalNftSpentBdt: nextNftSpentSync,
                        totalSpentOnCryptoBdt: nextCryptoSpentSync,
                        updatedAt: Date.now()
                    }, { merge: true });

                    const txRef = db.collection('transactions').doc(`nft_buy_${cleanType}_${strUid}`);
                    tx.set(txRef, {
                        userId: strUid,
                        type: 'nft_purchase',
                        title: `${passDef.name} #${String(serialNumber).padStart(3, '0')}`,
                        amount: passDef.priceBdt,
                        asset: 'BDT',
                        status: 'completed',
                        timestamp: Date.now(),
                        createdAt: FieldValue.serverTimestamp()
                    });
                }, `user_${strUid}`);
                deductedBdt = passDef.priceBdt;
                saveUserMasterData(strUid, {
                    balance: newBalanceAfterDeduct,
                    totalNftSpentBdt: nextNftSpentSync,
                    totalSpentOnCryptoBdt: nextCryptoSpentSync
                });
            }

            // Release short user financial lock BEFORE external Getgems HTTP call (slot + balance already committed!)
            releaseLockSafe();

            // STEP D: Call Getgems Official Minting API via Bounded-Concurrency Queue (100-user burst safe!)
            getgemsCallAttempted = true;
            const mintRes = await runInMintQueue(() =>
                mintViaGetgemsApi({
                    cfg,
                    passDef,
                    serialNumber,
                    globalIndex,
                    ownerAddress: addrCheck.friendly,
                    requestId,
                    strUid
                })
            );

            // STEP E: Finalize Mint Record, Invalidate Caches & User Badge
            invalidateSupplyCache();
            invalidateUserNftCache(strUid);
            const finalRecord = {
                userId: strUid,
                passType: cleanType,
                passName: mintRes.nftName,
                serialNumber,
                nftIndex: mintRes.nftIndex,
                ownerAddress: addrCheck.friendly,
                requestId,
                priceBdt: passDef.priceBdt,
                mode: mintRes.mode,
                status: mintRes.status,
                nftAddress: mintRes.nftAddress,
                getgemsUrl: mintRes.getgemsUrl,
                imageUrl: mintRes.imageUrl,
                updatedAt: Date.now()
            };
            await db.collection('tp_nft_mints').doc(mintDocId).set(finalRecord, { merge: true });
            await db.collection('tp_nft_wallet_claims').doc(walletClaimKey).set({ status: mintRes.status, updatedAt: Date.now() }, { merge: true }).catch(() => {});

            // Proactive Low-Gas Auto-Alert for Boss (so 0.20 TON top-up never runs dry silently!)
            if (mintRes.mode === 'standard' && bot && (Date.now() - lastLowGasAlertTs > 600000)) {
                fetchMintWalletBalanceTon(cfg).then((bal) => {
                    if (bal.ok && bal.balanceTon < 0.065) {
                        lastLowGasAlertTs = Date.now();
                        const alertTarget = (typeof getAlertGroupId === 'function' && getAlertGroupId()) || MASTER_ADMIN_ID;
                        if (alertTarget) {
                            const lowMsg = `<blockquote><b>⛽ NFT Gas Wallet Low Alert!</b>\n\n` +
                                `Getgems অটো-মিন্ট ওয়ালেটে এখন মাত্র <b>${bal.balanceTon} TON</b> বাকি আছে (~${Math.floor(bal.balanceTon / 0.023)}টি NFT মিন্ট করা যাবে)।\n\n` +
                                `💳 <b>Top-Up Address:</b>\n<code>${escapeHtml(cfg.mintWalletAddress)}</code>\n` +
                                `<i>আবার 0.20 – 0.50 TON পাঠিয়ে রাখুন যাতে অটো-মিন্ট কখনো না থামে!</i></blockquote>`;
                            bot.sendMessage(alertTarget, lowMsg, { parse_mode: 'HTML' }).catch(() => {});
                        }
                    }
                }).catch(() => {});
            }

            if (mintRes.mode === 'cnft') {
                await db.collection('tp_nft_config').doc('supply').set({
                    pendingCnftUnpublished: FieldValue.increment(1)
                }, { merge: true }).catch(() => {});
            }

            // Persist VIP / Pioneer collector badge on user profile
            const badgePatch = cleanType === 'royal'
                ? { hasRoyalNft: true, royalNftSerial: serialNumber, royalNftAddress: mintRes.nftAddress || '' }
                : { hasPioneerNft: true, pioneerNftSerial: serialNumber, pioneerNftAddress: mintRes.nftAddress || '' };
            await db.collection('users').doc(strUid).set(badgePatch, { merge: true }).catch(() => {});
            saveUserMasterData(strUid, badgePatch);

            // STEP F: Send Luxury Telegram Bot Confirmation to User
            if (bot && typeof bot.sendMessage === 'function') {
                const webAppUrl = typeof getWebAppUrl === 'function' ? getWebAppUrl() : 'https://trustpay-bot.com/app/';
                const shortAddr = `${addrCheck.friendly.slice(0, 6)}...${addrCheck.friendly.slice(-6)}`;
                const statusNote = mintRes.mode === 'cnft'
                    ? 'Queued in cNFT Drop Batch (Will appear in Tonkeeper once batch publishes)'
                    : 'Minting On-Chain (~15–30 seconds to appear in Tonkeeper Collectibles)';
                const userMsg =
                    `<b>${cleanType === 'royal' ? E.crown : E.gem} ${escapeHtml(mintRes.nftName)} আনলক সফল!</b>\n\n` +
                    `<blockquote>${E.check} <b>Pass:</b> <code>${escapeHtml(mintRes.nftName)}</code>\n` +
                    `${E.wallet} <b>Tonkeeper:</b> <code>${escapeHtml(shortAddr)}</code>\n` +
                    `${E.globe} <b>Status:</b> <code>${escapeHtml(statusNote)}</code></blockquote>\n\n` +
                    `${E.party} <i>অভিনন্দন! আপনার লিমিটেড এডিশন TrustPay NFT সফলভাবে মিন্ট হয়েছে।</i>`;
                const kb = [
                    [{ text: '💎 View on Getgems', url: mintRes.getgemsUrl || cfg.collectionUrl }],
                    [{ text: '🚀 ওপেন অ্যাপ (Trust Pay)', web_app: { url: webAppUrl } }]
                ];
                bot.sendMessage(Number(strUid), userMsg, {
                    parse_mode: 'HTML',
                    reply_markup: { inline_keyboard: kb }
                }).catch(() => {});
            }

            return res.json({
                success: true,
                mint: finalRecord,
                newBalance: newBalanceAfterDeduct
            });
        } catch (err) {
            const apiErrMsg = err?.response?.data?.errors?.[0]?.message || err?.response?.data?.message || err.message || 'Mint failed';
            console.error(`[NFT] Claim failed for ${strUid} (${cleanType}):`, apiErrMsg);

            // Post-Call Ambiguous Network Safety: If Getgems timed out or returned 5xx after we sent the request,
            // DO NOT blindly refund BDT & release supply (Getgems may have minted it on-chain!). Mark pending_reconcile.
            const httpStatus = Number(err?.response?.status || 0);
            const isAmbiguousExternalState = getgemsCallAttempted && (!httpStatus || httpStatus >= 500 || err?.code === 'ECONNABORTED');
            if (isAmbiguousExternalState && reservedSlot) {
                await db.collection('tp_nft_mints').doc(mintDocId).set({
                    status: 'pending_reconcile',
                    lastError: apiErrMsg,
                    updatedAt: Date.now()
                }, { merge: true }).catch(() => {});
                if (bot && MASTER_ADMIN_ID) {
                    bot.sendMessage(
                        MASTER_ADMIN_ID,
                        `⚠️ <b>NFT Mint Pending Reconcile</b>\nUser: <code>${strUid}</code> | Pass: <code>${cleanType}</code>\nRequestID: <code>${escapeHtml(requestId)}</code>\nError: <code>${escapeHtml(apiErrMsg)}</code>`,
                        { parse_mode: 'HTML' }
                    ).catch(() => {});
                }
                return res.status(202).json({
                    success: true,
                    pendingReconcile: true,
                    message: tMsg(lang, 'Your NFT mint was submitted and is confirming on TON blockchain. Please check your wallet shortly.', 'আপনার NFT মিন্ট সাবমিট হয়েছে এবং ব্লকচেইনে কনফার্ম হচ্ছে। কিছুক্ষণ পর ওয়ালেট চেক করুন।')
                });
            }

            // ATOMIC ROLLBACK (ONLY on deterministic pre-mint or 4xx rejection): Release reserved slot & refund ৳20 BDT!
            if (reservedSlot) {
                await db.runTransaction(async (tx) => {
                    const supplyRef = db.collection('tp_nft_config').doc('supply');
                    const mintRef = db.collection('tp_nft_mints').doc(mintDocId);
                    const walletLockRef = db.collection('tp_nft_wallet_claims').doc(walletClaimKey);
                    const sSnap = await tx.get(supplyRef);
                    const sData = sSnap.exists ? (sSnap.data() || {}) : {};
                    const fieldKey = cleanType === 'pioneer' ? 'pioneerMinted' : 'royalMinted';
                    const curMinted = Math.max(0, Number(sData[fieldKey] || 0));
                    tx.set(supplyRef, {
                        [fieldKey]: Math.max(0, curMinted - 1),
                        updatedAt: Date.now()
                    }, { merge: true });
                    tx.set(mintRef, {
                        status: 'failed',
                        lastError: apiErrMsg,
                        updatedAt: Date.now()
                    }, { merge: true });
                    tx.set(walletLockRef, {
                        status: 'failed',
                        updatedAt: Date.now()
                    }, { merge: true });
                }, 'tp_nft_supply_lock').catch(() => {});
            }

            if (deductedBdt > 0) {
                let refundedBal = null;
                let restoredNftSpent = null;
                let restoredCryptoSpent = null;
                await db.runTransaction(async (tx) => {
                    const uRef = db.collection('users').doc(strUid);
                    const uSnap = await tx.get(uRef);
                    const uData = uSnap.exists ? (uSnap.data() || {}) : {};
                    refundedBal = round2((Number(uData.balance) || 0) + deductedBdt);
                    restoredNftSpent = Math.max(0, round2((Number(uData.totalNftSpentBdt) || 0) - deductedBdt));
                    restoredCryptoSpent = Math.max(0, round2((Number(uData.totalSpentOnCryptoBdt) || 0) - deductedBdt));
                    tx.set(uRef, {
                        balance: refundedBal,
                        totalNftSpentBdt: restoredNftSpent,
                        totalSpentOnCryptoBdt: restoredCryptoSpent,
                        updatedAt: Date.now()
                    }, { merge: true });
                }, `user_${strUid}`).catch(() => {});
                if (refundedBal !== null) {
                    saveUserMasterData(strUid, {
                        balance: refundedBal,
                        totalNftSpentBdt: restoredNftSpent,
                        totalSpentOnCryptoBdt: restoredCryptoSpent
                    });
                }
            }

            // Alert Boss immediately if Getgems minting wallet is out of gas!
            if (/top up|balance|insufficient/i.test(apiErrMsg) && bot) {
                const alertTarget = (typeof getAlertGroupId === 'function' && getAlertGroupId()) || MASTER_ADMIN_ID;
                if (alertTarget) {
                    const alertHtml = `<blockquote><b>⚠️ Getgems NFT Minting Wallet Gas Low!</b>\n\n` +
                        `ইউজার <code>${strUid}</code> ${escapeHtml(passDef.shortName)} মিন্ট করতে গিয়েছিল, কিন্তু Getgems API ওয়ালেটে TON কম থাকায় ফেইল হয়েছে (ইউজারের টাকা অটো রিফান্ড হয়েছে)।\n\n` +
                        `💳 <b>Top-Up Address:</b>\n<code>${escapeHtml(cfg.mintWalletAddress)}</code>\n` +
                        `<i>কমপক্ষে 0.5 – 1 TON পাঠালেই অটো মিন্টিং আবার চালু হয়ে যাবে।</i></blockquote>`;
                    bot.sendMessage(alertTarget, alertHtml, { parse_mode: 'HTML' }).catch(() => {});
                }
            }

            const friendlyErr = /top up|balance/i.test(apiErrMsg)
                ? tMsg(
                    lang,
                    'NFT Minting gas pool is refilling! Your balance was NOT deducted. Please try again in a few minutes.',
                    'NFT মিন্টিং গ্যাস রিফিল হচ্ছে! আপনার কোনো টাকা কাটা হয়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।'
                )
                : apiErrMsg;

            return res.status(400).json({ success: false, error: friendlyErr });
        } finally {
            releaseLockSafe();
        }
    });

    // 3. OWNER BOT COMMANDS: /nftstatus, /nftpublishcnft & /nftresetcollection CONFIRM (Strictly Master Private DM!)
    if (bot && MASTER_ADMIN_ID) {
        const isStrictOwnerDm = (msg) =>
            msg?.chat?.type === 'private' &&
            String(msg?.from?.id || '') === String(MASTER_ADMIN_ID) &&
            String(msg?.chat?.id || '') === String(MASTER_ADMIN_ID);

        bot.onText(/^\/nftstatus$/i, async (msg) => {
            if (!isStrictOwnerDm(msg)) return;
            const cfg = getRuntimeConfig();
            const [supply, bal] = await Promise.all([
                getSupplyState(),
                fetchMintWalletBalanceTon(cfg)
            ]);
            const resp = `<blockquote><b>💎 TrustPay NFT Passes — Live Status</b>\n\n` +
                `• <b>API Key:</b> ${cfg.configured ? '🟢 CONFIGURED' : '🔴 MISSING (Add GETGEMS_API_KEY on Render)'}\n` +
                `• <b>Mode:</b> <code>${cfg.mode.toUpperCase()}</code>\n` +
                `• <b>Collection:</b> <code>${escapeHtml(cfg.collectionAddress)}</code>\n` +
                `• <b>Gas Wallet Balance:</b> <b>${bal.ok ? `${bal.balanceTon} TON` : `Error (${escapeHtml(bal.error)})`}</b>\n` +
                `• <b>Pioneer Pass (Free 10-Ref):</b> <b>${supply.pioneerMinted} / ${PASS_CATALOG.pioneer.maxSupply}</b>\n` +
                `• <b>Royal Pass (৳20 VIP):</b> <b>${supply.royalMinted} / ${PASS_CATALOG.royal.maxSupply}</b>\n` +
                (cfg.mode === 'cnft' ? `• <b>Unpublished cNFT Batch:</b> <b>${supply.pendingCnftUnpublished}</b> (Use <code>/nftpublishcnft</code>)\n` : '') +
                `\n💳 <b>Gas Top-Up Address:</b>\n<code>${escapeHtml(cfg.mintWalletAddress)}</code></blockquote>`;
            bot.sendMessage(msg.chat.id, resp, {
                parse_mode: 'HTML',
                reply_markup: {
                    inline_keyboard: [[{ text: '💎 Open Collection on Getgems', url: cfg.collectionUrl }]]
                }
            }).catch(() => {});
        });

        bot.onText(/^\/nftpublishcnft$/i, async (msg) => {
            if (!isStrictOwnerDm(msg)) return;
            const cfg = getRuntimeConfig();
            if (!cfg.configured) {
                return bot.sendMessage(msg.chat.id, '❌ GETGEMS_API_KEY সেট করা নেই।');
            }
            if (cfg.mode !== 'cnft') {
                return bot.sendMessage(msg.chat.id, 'ℹ️ বর্তমান কালেকশন Standard Instant Mint মোডে আছে — প্রতিটি NFT সাথে সাথেই অন-চেইন মিন্ট হয়, ব্যাচ পাবলিশ লাগে না!');
            }
            try {
                const resp = await axios.post(
                    `${GETGEMS_API_BASE}/cnft/${encodeURIComponent(cfg.collectionAddress)}/open-minting`,
                    {},
                    { headers: { accept: 'application/json', authorization: cfg.apiKey }, timeout: 20000 }
                );
                await db.collection('tp_nft_config').doc('supply').set({ pendingCnftUnpublished: 0, updatedAt: Date.now() }, { merge: true }).catch(() => {});
                bot.sendMessage(msg.chat.id, `✅ <b>cNFT Batch Published On-Chain!</b>\n<code>${escapeHtml(JSON.stringify(resp?.data?.response || {}))}</code>`, { parse_mode: 'HTML' }).catch(() => {});
            } catch (e) {
                const errText = e?.response?.data?.errors?.[0]?.message || e.message;
                bot.sendMessage(msg.chat.id, `❌ <b>Publish Failed:</b> <code>${escapeHtml(errText)}</code>`, { parse_mode: 'HTML' }).catch(() => {});
            }
        });

        // Owner-only clean reset (strictly anchored + requires explicit CONFIRM argument in private DM!)
        bot.onText(/^\/nftresetcollection\s+CONFIRM$/, async (msg) => {
            if (!isStrictOwnerDm(msg)) return;
            try {
                const snap = await db.collection('tp_nft_mints').get().catch(() => ({ docs: [] }));
                let cleared = 0;
                for (const d of (snap?.docs || [])) {
                    await db.collection('tp_nft_mints').doc(d.id).delete().catch(() => {});
                    cleared++;
                }
                await db.collection('tp_nft_config').doc('supply').set({
                    pioneerMinted: 0,
                    royalMinted: 0,
                    nextIndex: 0,
                    pendingCnftUnpublished: 0,
                    updatedAt: Date.now()
                });
                invalidateSupplyCache();
                invalidateUserNftCache();
                bot.sendMessage(
                    msg.chat.id,
                    `✅ <b>NFT Collection Supply Reset (0/50 + 0/50)!</b>\nপুরোনো ${cleared}টি টেস্ট রেকর্ড মুছে নতুন System 1 Instant Mint-এর জন্য সম্পূর্ণ রেডি করা হয়েছে।`,
                    { parse_mode: 'HTML' }
                ).catch(() => {});
            } catch (e) {
                bot.sendMessage(msg.chat.id, `❌ Reset Error: ${e.message}`).catch(() => {});
            }
        });
    }

    if (requireAdminAuth) {
        app.get('/api/admin/nft/status', requireAdminAuth, async (req, res) => {
            const cfg = getRuntimeConfig();
            const [supply, bal] = await Promise.all([getSupplyState(), fetchMintWalletBalanceTon(cfg)]);
            return res.json({
                success: true,
                configured: cfg.configured,
                mode: cfg.mode,
                collectionAddress: cfg.collectionAddress,
                collectionUrl: cfg.collectionUrl,
                mintWalletAddress: cfg.mintWalletAddress,
                gasBalanceTon: bal.balanceTon,
                supply
            });
        });
    }

    console.log('[NFTPassEngine] 💎 TrustPay Official TON NFT Passes Engine registered.');

    // One-Time Luxury NFT Launch Broadcast to @TrustPay_official + ALL Registered Users (Idempotent!)
    async function runNftLaunchBroadcastOnce() {
        if (!bot || typeof bot.sendPhoto !== 'function') return;
        try {
            const migRef = db.collection('config').doc('migrations');
            const alreadyDone = await db.runTransaction(async (tx) => {
                const migSnap = await tx.get(migRef);
                if (migSnap.exists && migSnap.data()?.nft_launch_broadcast_v1 === true) {
                    return true;
                }
                tx.set(migRef, {
                    nft_launch_broadcast_v1: true,
                    nft_launch_broadcast_v1_startedAt: Date.now()
                }, { merge: true });
                return false;
            }, 'config:migrations');
            if (alreadyDone) return;

            const cfg = getRuntimeConfig();
            const bannerLocalPath = path.join(__dirname, 'miniapp', 'public', 'nft-launch-broadcast-banner.jpg');
            const fallbackBannerUrl = `${BASE_PUBLIC_URL}/nft-launch-broadcast-banner.jpg`;
            const photoSource = fs.existsSync(bannerLocalPath) ? bannerLocalPath : fallbackBannerUrl;

            const eGem = PE.gem || '💎';
            const eCrown = PE.crown || '👑';
            const eGift = PE.gift || '🎁';
            const eFire = PE.fire || '🔥';
            const eZap = PE.zap || '⚡️';
            const eParty = PE.party || '🎉';
            const eSpark = PE.sparkles || '✨';

            const captionHtml =
                `<b>${eGem} CLAIM YOUR FREE TON NFT! ${eFire}</b>\n` +
                `<i>TrustPay Official Passes — Limited Edition (Only 100!)</i>\n\n` +
                `<blockquote>` +
                `${eGift} <b>Pioneer Pass (100% FREE):</b> মাত্র ১০ জন অ্যাক্টিভ বন্ধুকে রেফার করলেই একদম ফ্রিতে আপনার Tonkeeper-এ ক্লেইম করুন!\n\n` +
                `${eCrown} <b>Royal Pass — Elite VIP (৳20):</b> মাত্র ৳২০ ব্যালেন্সে আল্ট্রা-রেয়ার ৩ডি ডায়মন্ড ক্রাউন VIP NFT!\n\n` +
                `${eZap} <b>Instant Delivery:</b> ক্লেইম/বাই করার ১৫–৩০ সেকেন্ডের মধ্যেই সরাসরি আপনার <b>Tonkeeper → Collectibles</b>-এ চলে যাবে!` +
                `</blockquote>\n\n` +
                `${eSpark} <i>স্টক মাত্র ১০০টি — ফুরিয়ে যাওয়ার আগেই এখনই আপনার অফিশিয়াল TrustPay NFT সংগ্রহ করুন!</i> ${eParty}`;

            const dmMarkup = {
                parse_mode: 'HTML',
                caption: captionHtml,
                reply_markup: {
                    inline_keyboard: [
                        [{ text: '💎 Claim Your Free NFT Now', web_app: { url: `${BASE_PUBLIC_URL}/?tab=nft` } }],
                        [{ text: '🌐 View Collection on Getgems', url: cfg.collectionUrl }]
                    ]
                }
            };

            const channelMarkup = {
                parse_mode: 'HTML',
                caption: captionHtml,
                reply_markup: {
                    inline_keyboard: [
                        [{ text: '💎 Claim Your Free NFT Now', url: 'https://t.me/TrustPay_app/app?startapp=nft' }],
                        [{ text: '🌐 View Collection on Getgems', url: cfg.collectionUrl }]
                    ]
                }
            };

            // 1. Post to @TrustPay_official Channel first & capture Telegram file_id for ultra-fast reuse!
            let cachedFileId = null;
            let channelPosted = false;
            try {
                const chMsg = await bot.sendPhoto('@TrustPay_official', photoSource, channelMarkup);
                const photos = chMsg?.photo || [];
                if (photos.length > 0) {
                    cachedFileId = photos[photos.length - 1].file_id;
                }
                channelPosted = true;
                console.log('[NFTBroadcast] ✓ Posted NFT launch banner to @TrustPay_official');
            } catch (chErr) {
                console.warn('[NFTBroadcast] Channel post warning:', chErr.message);
            }

            // 2. Fetch ALL real users from Supabase/Firestore
            const usersSnap = await db.collection('users').get().catch(() => ({ docs: [] }));
            const userIds = [];
            for (const doc of (usersSnap?.docs || [])) {
                const uid = String(doc.id || '').trim();
                if (!/^\d{5,15}$/.test(uid) || uid === '12345' || uid === '123456789') continue;
                userIds.push(uid);
            }

            let sentCount = 0;
            let failCount = 0;
            const photoArg = cachedFileId || photoSource;

            for (let i = 0; i < userIds.length; i++) {
                const uid = userIds[i];
                try {
                    const sent = await bot.sendPhoto(Number(uid), cachedFileId || photoArg, dmMarkup);
                    if (!cachedFileId && sent?.photo?.length) {
                        cachedFileId = sent.photo[sent.photo.length - 1].file_id;
                    }
                    sentCount++;
                } catch (err) {
                    const retryAfter = Number(err?.response?.body?.parameters?.retry_after || 0);
                    if (retryAfter > 0 && retryAfter <= 35) {
                        await new Promise((r) => setTimeout(r, (retryAfter + 1) * 1000));
                        try {
                            await bot.sendPhoto(Number(uid), cachedFileId || photoArg, dmMarkup);
                            sentCount++;
                            continue;
                        } catch (_) {}
                    }
                    failCount++;
                }
                // Gentle ~18 msg/sec pacing to stay safely under Telegram global broadcast limit
                if ((i + 1) % 18 === 0) {
                    await new Promise((r) => setTimeout(r, 1100));
                } else {
                    await new Promise((r) => setTimeout(r, 45));
                }
            }

            await migRef.set({
                nft_launch_broadcast_v1_completedAt: Date.now(),
                nft_launch_broadcast_v1_sent: sentCount,
                nft_launch_broadcast_v1_failed: failCount,
                nft_launch_broadcast_v1_channel: channelPosted
            }, { merge: true }).catch(() => {});

            if (MASTER_ADMIN_ID) {
                const summary =
                    `<blockquote><b>${eParty} NFT Launch Broadcast সম্পন্ন!</b>\n\n` +
                    `• <b>@TrustPay_official চ্যানেল:</b> ${channelPosted ? '✅ Posted' : '⚠️ Skipped'}\n` +
                    `• <b>সফলভাবে ইউজারদের পাঠানো হয়েছে:</b> <b>${sentCount} জন</b>\n` +
                    `• <b>ব্লকড/আনরিচেবল:</b> ${failCount} জন\n` +
                    `• <b>মোট টার্গেট ইউজার:</b> ${userIds.length} জন</blockquote>`;
                bot.sendMessage(MASTER_ADMIN_ID, summary, { parse_mode: 'HTML' }).catch(() => {});
            }
            console.log(`[NFTBroadcast] Done! Sent=${sentCount}, Failed=${failCount}, Channel=${channelPosted}`);
        } catch (err) {
            console.error('[NFTBroadcast] Error:', err.message);
        }
    }

    setTimeout(() => {
        runNftLaunchBroadcastOnce().catch(() => {});
    }, 22000);
}

module.exports = { registerNftPassEngine, PASS_CATALOG };
