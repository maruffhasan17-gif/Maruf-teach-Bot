/**
 * ============================================================================
 * TRUSTPAY HARD ZERO-TRUST USDT (BEP-20) PER-USER DEPOSIT & AUTO-SWEEP ENGINE
 * ============================================================================
 * Security & Architecture Invariants:
 *  1. Per-User CSPRNG EVM Deposit Wallets encrypted at rest with AES-256-GCM
 *     (ZERO hardcoded fallback secrets; private keys NEVER exposed to clients).
 *  2. Cold/Hot Separation: Master Receiving Address is PUBLIC-ONLY on server.
 *  3. Immutable TX-Hash + LogIndex Atomic Ledger (`claimed_usdt_bep20_txs`):
 *     Prevents double-credit forever — even after wallets are swept to 0 USDT.
 *  4. Official BSC USDT Contract-Only Verification + Receipt Status === 1 +
 *     Minimum Block Confirmations (>= 6) + Self-Transfer Loop Guard.
 *  5. Configurable Network Fee ($0.05 USDT default) deducted BEFORE BDT credit,
 *     more than covering ~$0.02 BNB Auto-Sweep gas cost.
 *  6. Serialized Nonce-Safe Admin Gas Sponsor + Per-Address Sweep Mutex +
 *     Hourly BNB Gas Circuit Breaker + Max Gas Price Gwei Cap + Dust Protection.
 *  7. Persistent Sweep Queue (`usdt_sweep_queue`) + Background Recovery Worker
 *     so Render restarts or transient RPC errors NEVER leave USDT stuck.
 * ============================================================================
 */

const crypto = require('crypto');
const { ethers } = require('ethers');

const BSC_CHAIN_ID = 56;
const BSC_USDT_CONTRACT = '0x55d398326f99059fF775485246999027B3197955';
const BSC_USDT_CONTRACT_LOWER = BSC_USDT_CONTRACT.toLowerCase();
const BSC_USDT_DECIMALS = 18;
const ERC20_TRANSFER_TOPIC = ethers.id('Transfer(address,address,uint256)');

const BSC_RPC_POOL = [
  'https://bsc.publicnode.com',
  'https://bsc-dataseed.binance.org/',
  'https://bsc-dataseed1.defibit.io/',
  'https://bsc-dataseed2.defibit.io/',
  'https://bsc-dataseed1.ninicoin.io/'
];

const ERC20_ABI = [
  'function balanceOf(address owner) view returns (uint256)',
  'function transfer(address to, uint256 value) returns (bool)'
];

const MASTER_BOSS_UID = String(process.env.MASTER_ADMIN_ID || '8799135330').trim();
const isMasterBossUid = (uid) => String(uid || '').trim() === MASTER_BOSS_UID;
// Switch-15 Manual Control: holds Boss's live BEP-20 test auto-sweep PAUSED until Boss commands release!
const SWITCH15_HOLD_BOSS_AUTO_SWEEP = String(process.env.SWITCH15_HOLD_BOSS_SWEEP || 'true').toLowerCase() !== 'false';

const DEFAULT_VAULT_CONFIG = {
  masterReceivingAddress: '',
  networkFeeUsdt: 0.05,
  minDepositUsdt: 1.0,
  minSweepUsdt: 1.0,
  confirmationsRequired: 6,
  autoSweepEnabled: true,
  maxGasPriceGwei: 10,
  hourlyGasBudgetBnb: 0.05
};

const MAX_SINGLE_GAS_TOPUP_BNB = 0.00065; // Hard safety cap per sweep (~$0.40 max even at extreme spikes)
const LOW_GAS_ALERT_THRESHOLD_BNB = 0.003;

function createUsdtBep20Engine({
  db,
  FieldValue,
  roundBdt,
  getSellUsdtRate,
  waitForUserFinancialLock,
  releaseUserFinancialLock,
  checkUserAccountActive,
  allUsersMasterData,
  saveUserMasterData,
  checkAndRewardReferral,
  notifyDataGroup,
  notifyAdminAlert,
  notifyUserTelegram,
  invalidateUserHistoryCache,
  invalidateOrdersCache,
  resetStatsCache,
  assertVaultUnlocked,
  enqueueEvmCustomTx,
  deadcodeEngine = null,
  getDeadcodePipeline = null
}) {
  // In-memory concurrency, address index & circuit-breaker guards
  const inFlightSweeps = new Set();
  const watchedAddressToUser = new Map(); // lowercaseAddress -> userId (0 DB reads during global block scan!)
  let watchedAddressesLoaded = false;
  let gasSponsorTail = Promise.resolve(); // Serializes Admin Gas Wallet TXs to guarantee zero EVM nonce collisions
  let hourlyGasTracker = { windowStart: Date.now(), spentBnb: 0 };
  let lastLowGasAlertAt = 0;
  let configCache = { ts: 0, data: null };
  let rpcCursor = 0;

  // ---------------- CRYPTOGRAPHY (AES-256-GCM, ZERO HARDCODED SECRETS) ----------------
  function getVaultEncryptionKey() {
    const rawSeed =
      process.env.TP_USDT_VAULT_MASTER_KEY ||
      process.env.TP_API_MASTER_KEY ||
      process.env.BOT_EVM_PRIVATE_KEY ||
      process.env.EVM_PRIVATE_KEY ||
      '';
    const trimmed = String(rawSeed).trim();
    if (!trimmed || trimmed.length < 16) {
      throw new Error('SECURITY_FATAL: Missing EVM vault encryption seed in environment variables.');
    }
    return crypto.createHash('sha256').update(`trustpay_usdt_bep20_vault_aes256_v2:${trimmed}`).digest();
  }

  function encryptPrivateKey(plainKey) {
    const key = getVaultEncryptionKey();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const enc = Buffer.concat([cipher.update(String(plainKey), 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `v2:${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
  }

  function decryptPrivateKey(payload) {
    const parts = String(payload || '').split(':');
    if (parts.length !== 4 || parts[0] !== 'v2') {
      throw new Error('SECURITY_FATAL: Corrupted encrypted USDT wallet key format.');
    }
    const key = getVaultEncryptionKey();
    const iv = Buffer.from(parts[1], 'hex');
    const tag = Buffer.from(parts[2], 'hex');
    const enc = Buffer.from(parts[3], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
  }

  // ---------------- MULTI-RPC FAILOVER PROVIDER ----------------
  function getBscProvider(idx = null) {
    const i = idx !== null ? (idx % BSC_RPC_POOL.length) : (rpcCursor % BSC_RPC_POOL.length);
    const url = BSC_RPC_POOL[i];
    return new ethers.JsonRpcProvider(url, BSC_CHAIN_ID, { staticNetwork: true });
  }

  async function withBscRpc(taskFn, maxAttempts = BSC_RPC_POOL.length) {
    let lastErr = null;
    for (let i = 0; i < Math.min(maxAttempts, BSC_RPC_POOL.length); i++) {
      const idx = (rpcCursor + i) % BSC_RPC_POOL.length;
      const provider = getBscProvider(idx);
      try {
        const result = await Promise.race([
          taskFn(provider, BSC_RPC_POOL[idx]),
          new Promise((_, rej) => setTimeout(() => rej(new Error('BSC RPC timeout')), 12000))
        ]);
        rpcCursor = idx;
        return result;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error('All BSC RPC endpoints failed');
  }

  function getGasSponsorPrivateKey() {
    const pk = String(
      process.env.GAS_SPONSOR_EVM_PRIVATE_KEY ||
      process.env.BOT_EVM_PRIVATE_KEY ||
      process.env.EVM_PRIVATE_KEY ||
      ''
    ).trim();
    return pk || '';
  }

  function getGasSponsorAddress() {
    const pk = getGasSponsorPrivateKey();
    if (!pk) return '';
    try {
      return new ethers.Wallet(pk).address;
    } catch (_) {
      return '';
    }
  }

  function getBuyHotWalletAddress() {
    const pk = String(process.env.BOT_EVM_PRIVATE_KEY || process.env.EVM_PRIVATE_KEY || '').trim();
    if (!pk) return '';
    try {
      return new ethers.Wallet(pk).address;
    } catch (_) {
      return '';
    }
  }

  // ---------------- IMMUTABLE RENDER ENV MASTER ADDRESS (ZERO DB-OVERRIDE POSSIBLE!) ----------------
  function getImmutableEnvMasterAddress() {
    const raw = String(
      process.env.TRUSTPAY_PERMANENT_EVM_WALLET ||
      process.env.MASTER_USDT_RECEIVING_ADDRESS ||
      process.env.BOT_EVM_ADDRESS ||
      getGasSponsorAddress() ||
      ''
    ).trim();
    if (raw && ethers.isAddress(raw) && raw !== ethers.ZeroAddress) {
      return ethers.getAddress(raw);
    }
    return '';
  }

  // ---------------- VAULT CONFIGURATION ----------------
  function sanitizeConfig(raw = {}) {
    const envMaster = getImmutableEnvMasterAddress();
    const dbMaster = String(raw.masterReceivingAddress || '').trim();
    // SECURITY INVARIANT: NEVER allow Supabase DB to override Render ENV Master Receiving Address!
    if (envMaster && dbMaster && ethers.isAddress(dbMaster) && dbMaster.toLowerCase() !== envMaster.toLowerCase()) {
      console.error(`[SECURITY-CRITICAL] USDT Auto-Sweep DB masterReceivingAddress (${dbMaster}) != ENV (${envMaster})! DB override IGNORED.`);
      if (typeof notifyAdminAlert === 'function') {
        notifyAdminAlert(
          `🚨 <b>USDT AUTO-SWEEP MASTER ADDRESS TAMPER BLOCKED!</b>\n` +
          `DB Tried: <code>${dbMaster}</code>\n` +
          `Forced Immutable ENV Master: <code>${envMaster}</code>\n` +
          `Status: DB override ignored — funds locked strictly to Render ENV!`
        ).catch(() => {});
      }
    }
    const masterAddr = envMaster || '';

    const clamp = (val, min, max, def) => {
      const n = Number(val);
      if (!Number.isFinite(n)) return def;
      return Math.min(max, Math.max(min, n));
    };

    return {
      masterReceivingAddress: masterAddr,
      networkFeeUsdt: Number(clamp(raw.networkFeeUsdt, 0, 2.0, DEFAULT_VAULT_CONFIG.networkFeeUsdt).toFixed(4)),
      minDepositUsdt: Number(clamp(raw.minDepositUsdt, 0.10, 100, DEFAULT_VAULT_CONFIG.minDepositUsdt).toFixed(4)),
      minSweepUsdt: Number(clamp(raw.minSweepUsdt, 0.10, 500, DEFAULT_VAULT_CONFIG.minSweepUsdt).toFixed(4)),
      confirmationsRequired: Math.round(clamp(raw.confirmationsRequired, 3, 30, DEFAULT_VAULT_CONFIG.confirmationsRequired)),
      autoSweepEnabled: raw.autoSweepEnabled === undefined
        ? DEFAULT_VAULT_CONFIG.autoSweepEnabled
        : (raw.autoSweepEnabled === true || raw.autoSweepEnabled === 'true'),
      maxGasPriceGwei: Number(clamp(raw.maxGasPriceGwei, 2, 25, DEFAULT_VAULT_CONFIG.maxGasPriceGwei).toFixed(2)),
      hourlyGasBudgetBnb: Number(clamp(raw.hourlyGasBudgetBnb, 0.005, 0.5, DEFAULT_VAULT_CONFIG.hourlyGasBudgetBnb).toFixed(4))
    };
  }

  async function getSweepConfig(forceFresh = false) {
    const now = Date.now();
    if (!forceFresh && configCache.data && (now - configCache.ts < 30000)) {
      return configCache.data;
    }
    const doc = await db.collection('config').doc('usdt_bep20_vault').get().catch(() => null);
    const data = sanitizeConfig(doc && doc.exists ? (doc.data() || {}) : {});
    configCache = { ts: now, data };
    return data;
  }

  async function updateSweepConfig(updates = {}) {
    const current = await getSweepConfig(true);
    const merged = { ...current, ...updates };

    // HARD ZERO-TRUST LOCK: Master Receiving Address is IMMUTABLE from Render ENV — cannot be changed via API or DB!
    if (updates.masterReceivingAddress !== undefined) {
      const envMaster = getImmutableEnvMasterAddress();
      const cand = String(updates.masterReceivingAddress || '').trim();
      if (envMaster && cand && cand.toLowerCase() !== envMaster.toLowerCase()) {
        throw new Error('SECURITY LOCK: Master Receiving Address is permanently locked to Render ENV and cannot be changed from Admin Panel or API!');
      }
      merged.masterReceivingAddress = envMaster;
    }

    const clean = sanitizeConfig(merged);
    await db.collection('config').doc('usdt_bep20_vault').set({
      ...clean,
      updatedAt: FieldValue.serverTimestamp(),
      updatedAtMs: Date.now()
    }, { merge: true });
    configCache = { ts: Date.now(), data: clean };
    return clean;
  }

  // ---------------- PER-USER PERMANENT DEPOSIT WALLET ----------------
  async function getOrCreateUserUsdtWallet(rawUserId) {
    const strUserId = String(rawUserId || '').trim();
    if (!strUserId || strUserId === '123456789' || !/^\d+$/.test(strUserId)) {
      throw new Error('Valid Telegram User ID required');
    }

    const walletRef = db.collection('user_usdt_bep20_wallets').doc(strUserId);
    const existing = await walletRef.get().catch(() => null);
    if (existing && existing.exists && existing.data()?.address && existing.data()?.encryptedPrivateKey) {
      const d = existing.data();
      const csAddr = ethers.getAddress(d.address);
      watchedAddressToUser.set(csAddr.toLowerCase(), strUserId);
      return {
        userId: strUserId,
        address: csAddr,
        createdAtMs: Number(d.createdAtMs || 0),
        totalDepositedUsdt: Number(d.totalDepositedUsdt || 0),
        totalSweptUsdt: Number(d.totalSweptUsdt || 0),
        lastSweepAtMs: Number(d.lastSweepAtMs || 0)
      };
    }

    // Generate cryptographically random wallet and store atomically (zero race-condition duplicates!)
    const fresh = ethers.Wallet.createRandom();
    const checksumAddress = ethers.getAddress(fresh.address);
    const addrLower = checksumAddress.toLowerCase();
    const encKey = encryptPrivateKey(fresh.privateKey);
    const lookupRef = db.collection('usdt_bep20_address_lookup').doc(addrLower);

    let finalAddress = checksumAddress;
    await db.runTransaction(async (t) => {
      const snap = await t.get(walletRef);
      if (snap.exists && snap.data()?.address && snap.data()?.encryptedPrivateKey) {
        finalAddress = ethers.getAddress(snap.data().address);
        return;
      }
      const nowMs = Date.now();
      t.set(walletRef, {
        userId: strUserId,
        address: checksumAddress,
        addressLower: addrLower,
        encryptedPrivateKey: encKey,
        network: 'BEP20',
        version: 2,
        totalDepositedUsdt: 0,
        totalSweptUsdt: 0,
        createdAtMs: nowMs,
        createdAt: FieldValue.serverTimestamp()
      });
      t.set(lookupRef, {
        address: checksumAddress,
        addressLower: addrLower,
        userId: strUserId,
        createdAtMs: nowMs,
        createdAt: FieldValue.serverTimestamp()
      });
    });

    watchedAddressToUser.set(finalAddress.toLowerCase(), strUserId);
    return {
      userId: strUserId,
      address: finalAddress,
      createdAtMs: Date.now(),
      totalDepositedUsdt: 0,
      totalSweptUsdt: 0,
      lastSweepAtMs: 0
    };
  }

  // Security helper: block circular self-deposit attacks in Buy Crypto
  async function isTrustPayDepositAddress(rawAddress) {
    try {
      if (!rawAddress || !ethers.isAddress(rawAddress)) return false;
      const lower = ethers.getAddress(rawAddress).toLowerCase();
      const cfg = await getSweepConfig();
      if (cfg.masterReceivingAddress && cfg.masterReceivingAddress.toLowerCase() === lower) return true;
      const gasAddr = getGasSponsorAddress();
      if (gasAddr && gasAddr.toLowerCase() === lower) return true;
      const doc = await db.collection('usdt_bep20_address_lookup').doc(lower).get().catch(() => null);
      return Boolean(doc && doc.exists);
    } catch (_) {
      return false;
    }
  }

  // ---------------- ON-CHAIN LOG SCANNER (MULTI-CHUNK + OPTIONAL TX HASH) ----------------
  function parseTransferLog(log, expectedToLower, ignoredFromSet) {
    if (!log || !Array.isArray(log.topics) || log.topics.length !== 3) return null;
    if (String(log.address || '').toLowerCase() !== BSC_USDT_CONTRACT_LOWER) return null;
    if (String(log.topics[0] || '').toLowerCase() !== ERC20_TRANSFER_TOPIC.toLowerCase()) return null;
    const txHash = String(log.transactionHash || '').toLowerCase();
    if (!/^0x[a-f0-9]{64}$/.test(txHash)) return null;

    const fromAddr = ('0x' + String(log.topics[1]).slice(-40)).toLowerCase();
    const toAddr = ('0x' + String(log.topics[2]).slice(-40)).toLowerCase();
    if (toAddr !== expectedToLower) return null;
    if (ignoredFromSet.has(fromAddr)) return null;

    let valueUnits = 0n;
    try {
      valueUnits = BigInt(log.data);
    } catch (_) {
      return null;
    }
    if (valueUnits <= 0n) return null;

    const usdtAmount = parseFloat(ethers.formatUnits(valueUnits, BSC_USDT_DECIMALS));
    if (!Number.isFinite(usdtAmount) || usdtAmount <= 0) return null;

    return {
      txHash,
      logIndex: Number(log.index ?? log.logIndex ?? 0),
      blockNumber: Number(log.blockNumber || 0),
      from: ethers.getAddress(fromAddr),
      to: ethers.getAddress(toAddr),
      valueUnits,
      usdtAmount: Number(usdtAmount.toFixed(6))
    };
  }

  async function scanIncomingUsdtTransfers({ userAddress, explicitTxHash = '', minDepositUsdt = 1.0, confirmationsRequired = 6 }) {
    const userLower = userAddress.toLowerCase();
    const toTopic = ethers.zeroPadValue(userLower, 32);
    const cfg = await getSweepConfig();
    const ignoredFrom = new Set();
    if (cfg.masterReceivingAddress) ignoredFrom.add(cfg.masterReceivingAddress.toLowerCase());
    const gasAddr = getGasSponsorAddress();
    if (gasAddr) ignoredFrom.add(gasAddr.toLowerCase());
    const buyHotAddr = getBuyHotWalletAddress();
    if (buyHotAddr) ignoredFrom.add(buyHotAddr.toLowerCase());
    ignoredFrom.add(userLower);

    return await withBscRpc(async (provider) => {
      const latestBlock = await provider.getBlockNumber();
      const verifiedTransfers = [];
      const pendingConfirmationTransfers = [];

      // Path A: Direct TX Hash lookup (works regardless of how old the tx is!)
      const cleanTx = String(explicitTxHash || '').trim();
      if (cleanTx) {
        if (!/^0x[a-fA-F0-9]{64}$/.test(cleanTx)) {
          throw new Error('Invalid BEP-20 Transaction Hash format (must start with 0x and be 66 characters).');
        }
        const receipt = await provider.getTransactionReceipt(cleanTx);
        if (!receipt) {
          return { latestBlock, verifiedTransfers, pendingConfirmationTransfers, onChainUsdtBal: 0, txNotFound: true };
        }
        if (Number(receipt.status) !== 1) {
          throw new Error('This blockchain transaction failed on-chain (status = 0).');
        }
        const confs = Math.max(0, latestBlock - Number(receipt.blockNumber || latestBlock));
        for (const lg of (receipt.logs || [])) {
          const parsed = parseTransferLog(lg, userLower, ignoredFrom);
          if (!parsed || parsed.usdtAmount < minDepositUsdt) continue;
          if (confs >= confirmationsRequired) {
            verifiedTransfers.push({ ...parsed, confirmations: confs });
          } else {
            pendingConfirmationTransfers.push({ ...parsed, confirmations: confs, required: confirmationsRequired });
          }
        }
        return { latestBlock, verifiedTransfers, pendingConfirmationTransfers, onChainUsdtBal: 0 };
      }

      // Path B: Automatic chunked eth_getLogs scan (last ~20,000 blocks in 5,000-block chunks)
      // Plus automatic balanceOf safety check to widen scan up to 80,000 blocks if funds are sitting on-chain!
      const usdtContract = new ethers.Contract(BSC_USDT_CONTRACT, ERC20_ABI, provider);
      const [balUnits] = await Promise.all([
        usdtContract.balanceOf(userAddress).catch(() => 0n)
      ]);
      const onChainUsdtBal = parseFloat(ethers.formatUnits(balUnits, BSC_USDT_DECIMALS));

      const collectLogsInRange = async (fromBlk, toBlk) => {
        const chunkSize = 4800;
        const found = [];
        for (let end = toBlk; end >= fromBlk; end -= chunkSize) {
          const start = Math.max(fromBlk, end - chunkSize + 1);
          try {
            const logs = await provider.getLogs({
              address: BSC_USDT_CONTRACT,
              topics: [ERC20_TRANSFER_TOPIC, null, toTopic],
              fromBlock: start,
              toBlock: end
            });
            for (const lg of logs) {
              const parsed = parseTransferLog(lg, userLower, ignoredFrom);
              if (parsed && parsed.usdtAmount >= minDepositUsdt) {
                found.push(parsed);
              }
            }
          } catch (_) {
            // If a chunk fails on this node, continue remaining chunks
          }
        }
        return found;
      };

      const recentFrom = Math.max(1, latestBlock - 19200); // ~4 hours on 0.75s BSC blocks
      let candidateLogs = await collectLogsInRange(recentFrom, latestBlock);

      // Zero-Loss Safety Net: If on-chain wallet HAS USDT >= minDepositUsdt but nothing in recent 4h, widen scan!
      if (candidateLogs.length === 0 && onChainUsdtBal >= minDepositUsdt) {
        const widerFrom = Math.max(1, recentFrom - 60000);
        const olderLogs = await collectLogsInRange(widerFrom, recentFrom - 1);
        candidateLogs = olderLogs;
      }

      // Deduplicate and verify receipt.status === 1 + confirmations
      const receiptCache = new Map();
      for (const item of candidateLogs) {
        const confs = Math.max(0, latestBlock - item.blockNumber);
        if (confs < confirmationsRequired) {
          pendingConfirmationTransfers.push({ ...item, confirmations: confs, required: confirmationsRequired });
          continue;
        }
        let receipt = receiptCache.get(item.txHash);
        if (!receipt) {
          receipt = await provider.getTransactionReceipt(item.txHash).catch(() => null);
          if (receipt) receiptCache.set(item.txHash, receipt);
        }
        if (!receipt || Number(receipt.status) !== 1) continue;
        verifiedTransfers.push({ ...item, confirmations: confs });
      }

      return { latestBlock, verifiedTransfers, pendingConfirmationTransfers, onChainUsdtBal };
    });
  }

  // ---------------- DUAL-RPC QUORUM CROSS-CHECK (HIGH-VALUE >= $100 USDT DEPOSITS) ----------------
  async function verifyTransferOnSecondRpcNode(tr, userLower, ignoredFrom) {
    const primaryIdx = rpcCursor % BSC_RPC_POOL.length;
    for (let step = 1; step < BSC_RPC_POOL.length; step++) {
      const altIdx = (primaryIdx + step) % BSC_RPC_POOL.length;
      const altProvider = getBscProvider(altIdx);
      try {
        const receipt = await Promise.race([
          altProvider.getTransactionReceipt(tr.txHash),
          new Promise((_, rej) => setTimeout(() => rej(new Error('Secondary BSC RPC timeout')), 10000))
        ]);
        if (!receipt || Number(receipt.status) !== 1) {
          return { ok: false, node: BSC_RPC_POOL[altIdx], reason: 'Secondary RPC shows failed/missing TX receipt' };
        }
        const matched = (receipt.logs || []).some((lg) => {
          const parsed = parseTransferLog(lg, userLower, ignoredFrom);
          return parsed && parsed.logIndex === tr.logIndex && Math.abs(parsed.usdtAmount - tr.usdtAmount) < 0.000001;
        });
        if (!matched) {
          return { ok: false, node: BSC_RPC_POOL[altIdx], reason: 'Secondary RPC Transfer log mismatch (possible RPC spoof!)' };
        }
        return { ok: true, node: BSC_RPC_POOL[altIdx] };
      } catch (_) {
        // Try next independent BSC RPC node
      }
    }
    return { ok: false, node: 'none', reason: 'Could not reach a 2nd independent BSC RPC node for >=$100 quorum verification' };
  }

  // ---------------- ATOMIC ZERO-TRUST CREDIT + SWEEP ENQUEUE ----------------
  async function verifyAndCreditUsdtDeposit({ userId, txHash = '' }) {
    const strUserId = String(userId || '').trim();
    if (!strUserId || strUserId === '123456789' || !/^\d+$/.test(strUserId)) {
      return { success: false, error: 'Valid Telegram User ID required.' };
    }

    if (typeof checkUserAccountActive === 'function') {
      const activeCheck = await checkUserAccountActive(strUserId);
      if (!activeCheck.ok) {
        return { success: false, error: activeCheck.error || 'Account restricted.' };
      }
    }

    // Perform slow RPC log scanning OUTSIDE the user financial mutex so concurrent requests never stall!
    const [cfg, userWalletInfo] = await Promise.all([
      getSweepConfig(),
      getOrCreateUserUsdtWallet(strUserId)
    ]);
    const effectiveMinDeposit = isMasterBossUid(strUserId) ? 0.10 : cfg.minDepositUsdt;
    const effectiveNetworkFee = isMasterBossUid(strUserId) ? Math.min(cfg.networkFeeUsdt, 0.02) : cfg.networkFeeUsdt;

    const scan = await scanIncomingUsdtTransfers({
      userAddress: userWalletInfo.address,
      explicitTxHash: txHash,
      minDepositUsdt: effectiveMinDeposit,
      confirmationsRequired: cfg.confirmationsRequired
    });

    if (scan.txNotFound) {
      return {
        success: false,
        notFoundYet: true,
        error: 'Transaction not found on BNB Smart Chain yet. Please check the TX Hash or wait 15–30 seconds.'
      };
    }

    if (scan.verifiedTransfers.length === 0) {
      if (scan.pendingConfirmationTransfers.length > 0) {
        const p = scan.pendingConfirmationTransfers[0];
        return {
          success: false,
          pendingConfirmations: true,
          confirmations: p.confirmations,
          required: p.required,
          amount: p.usdtAmount,
          error: `Deposit detected (${p.usdtAmount} USDT)! Waiting for blockchain confirmations (${p.confirmations}/${p.required})...`
        };
      }
      return {
        success: false,
        notFoundYet: true,
        onChainUsdtBal: scan.onChainUsdtBal,
        needsTxHash: scan.onChainUsdtBal >= effectiveMinDeposit,
        error: scan.onChainUsdtBal >= effectiveMinDeposit
          ? 'USDT detected in your wallet from an earlier block. Please paste your BscScan TX Hash below for instant credit.'
          : `No confirmed USDT (BEP-20) deposit >= $${effectiveMinDeposit} found yet. Wait 20–30s after sending and tap Check again.`
      };
    }

    const hasLock = await waitForUserFinancialLock(strUserId, 15000, 6000);
    if (!hasLock) {
      return {
        success: false,
        lockTimeout: true,
        error: 'Another transaction is already processing for your account. Please wait a few seconds.'
      };
    }

    try {

      const sellUsdtRate = Number(getSellUsdtRate()) || 118;
      const canonicalUserId = /^\d+$/.test(strUserId) ? Number(strUserId) : strUserId;
      const userRef = db.collection('users').doc(strUserId);
      const walletRef = db.collection('user_usdt_bep20_wallets').doc(strUserId);
      const queueRef = db.collection('usdt_sweep_queue').doc(strUserId);

      const creditedItems = [];
      let totalGrossUsdt = 0;
      let totalFeeUsdt = 0;
      let totalNetUsdt = 0;
      let totalCreditedTk = 0;
      let finalNewBalance = null;
      let alreadyClaimedCount = 0;

      for (const tr of scan.verifiedTransfers) {
        // HIGH-VALUE DUAL-RPC QUORUM LOCK (>= $100 USDT must match across 2 independent BSC RPC nodes!)
        if (Number(tr.usdtAmount || 0) >= 100) {
          const quorum = await verifyTransferOnSecondRpcNode(tr, userWalletInfo.address.toLowerCase(), new Set([
            String(getGasSponsorAddress() || '').toLowerCase(),
            String(getBuyHotWalletAddress() || '').toLowerCase(),
            String(cfg.masterReceivingAddress || '').toLowerCase()
          ].filter(Boolean)));
          if (!quorum.ok) {
            if (typeof notifyAdminAlert === 'function') {
              notifyAdminAlert(
                `🚨 <b>HIGH-VALUE DEPOSIT DUAL-RPC QUORUM BLOCKED!</b>\n` +
                `User: <code>${strUserId}</code> | Amount: <b>$${tr.usdtAmount} USDT</b>\n` +
                `TX: <code>${tr.txHash}</code>\n` +
                `Reason: ${quorum.reason}`
              ).catch(() => {});
            }
            continue;
          }
        }
        const txKey = `bsc_${tr.txHash}_${tr.logIndex}`;
        const claimRef = db.collection('claimed_usdt_bep20_txs').doc(txKey);
        const sellDocRef = db.collection('miniapp_sells').doc();

        const grossUsdt = Number(tr.usdtAmount.toFixed(6));
        const feeUsdt = Number(Math.min(effectiveNetworkFee, grossUsdt * 0.25).toFixed(6));
        const netUsdt = Number(Math.max(0, grossUsdt - feeUsdt).toFixed(6));
        const creditedTk = roundBdt(netUsdt * sellUsdtRate);
        if (!Number.isFinite(creditedTk) || creditedTk < 1) continue;

        let txOutcome = null;
        await db.runTransaction(async (t) => {
          const [claimDoc, userDoc, walletDoc] = await Promise.all([
            t.get(claimRef),
            t.get(userRef),
            t.get(walletRef)
          ]);

          if (claimDoc.exists) {
            txOutcome = { alreadyClaimed: true, existing: claimDoc.data() || {} };
            return;
          }

          const uData = userDoc.exists ? (userDoc.data() || {}) : {};
          const wData = walletDoc.exists ? (walletDoc.data() || {}) : {};
          const curBal = Number(uData.balance || 0);
          const nextBal = roundBdt(curBal + creditedTk);
          const savedOrderId = sellDocRef.id;

          t.set(claimRef, {
            txKey,
            txHash: tr.txHash,
            logIndex: tr.logIndex,
            blockNumber: tr.blockNumber,
            confirmations: tr.confirmations,
            userId: strUserId,
            depositAddress: userWalletInfo.address,
            senderAddress: tr.from,
            network: 'BEP20',
            asset: 'USDT',
            grossUsdt,
            networkFeeUsdt: feeUsdt,
            netUsdt,
            rate: sellUsdtRate,
            creditedTk,
            orderId: savedOrderId,
            sweepStatus: 'pending',
            credited: true,
            createdAtMs: Date.now(),
            claimedAt: FieldValue.serverTimestamp()
          });

          t.set(userRef, {
            balance: nextBal,
            totalCryptoSellBdt: roundBdt((Number(uData.totalCryptoSellBdt) || 0) + creditedTk),
            hasSellBalance: true,
            lastSellAt: FieldValue.serverTimestamp()
          }, { merge: true });

          t.set(walletRef, {
            totalDepositedUsdt: Number(((Number(wData.totalDepositedUsdt) || 0) + grossUsdt).toFixed(6)),
            lastDepositAtMs: Date.now(),
            lastDepositTxHash: tr.txHash
          }, { merge: true });

          t.set(sellDocRef, {
            userId: canonicalUserId,
            userName: uData.firstName || uData.first_name || allUsersMasterData[strUserId]?.firstName || 'User',
            username: uData.username || allUsersMasterData[strUserId]?.username || '',
            type: 'sell',
            asset: 'USDT',
            network: 'BEP20',
            amount: netUsdt,
            grossAmount: grossUsdt,
            networkFeeUsdt: feeUsdt,
            rate: sellUsdtRate,
            totalBdt: creditedTk,
            wallet: userWalletInfo.address,
            senderWallet: tr.from,
            txHash: tr.txHash,
            orderId: savedOrderId,
            status: 'completed',
            timestamp: FieldValue.serverTimestamp(),
            createdAt: Date.now()
          });

          t.set(queueRef, {
            userId: strUserId,
            address: userWalletInfo.address,
            status: 'pending',
            retries: 0,
            lastError: '',
            enqueuedAtMs: Date.now(),
            updatedAt: FieldValue.serverTimestamp()
          }, { merge: true });

          txOutcome = {
            credited: true,
            orderId: savedOrderId,
            newBalance: nextBal,
            userSnapshot: uData
          };
        }, `user_${strUserId}`);

        if (txOutcome?.alreadyClaimed) {
          alreadyClaimedCount++;
          continue;
        }

        if (txOutcome?.credited) {
          creditedItems.push({
            txHash: tr.txHash,
            logIndex: tr.logIndex,
            grossUsdt,
            networkFeeUsdt: feeUsdt,
            netUsdt,
            creditedTk,
            orderId: txOutcome.orderId
          });
          totalGrossUsdt = Number((totalGrossUsdt + grossUsdt).toFixed(6));
          totalFeeUsdt = Number((totalFeeUsdt + feeUsdt).toFixed(6));
          totalNetUsdt = Number((totalNetUsdt + netUsdt).toFixed(6));
          totalCreditedTk = roundBdt(totalCreditedTk + creditedTk);
          finalNewBalance = txOutcome.newBalance;

          if (allUsersMasterData[strUserId]) {
            allUsersMasterData[strUserId].balance = txOutcome.newBalance;
            allUsersMasterData[strUserId].totalCryptoSellBdt = roundBdt((Number(allUsersMasterData[strUserId].totalCryptoSellBdt) || 0) + creditedTk);
            allUsersMasterData[strUserId].hasSellBalance = true;
            saveUserMasterData(strUserId, allUsersMasterData[strUserId]);
          }

          if (typeof checkAndRewardReferral === 'function') {
            checkAndRewardReferral(canonicalUserId).catch(() => {});
          }
          if (typeof notifyDataGroup === 'function') {
            const uSnap = txOutcome.userSnapshot || {};
            notifyDataGroup({
              type: 'sell',
              userId: canonicalUserId,
              name: uSnap.firstName || uSnap.first_name || allUsersMasterData[strUserId]?.firstName || 'User',
              username: uSnap.username || allUsersMasterData[strUserId]?.username || '',
              asset: 'USDT',
              amount: netUsdt,
              totalBdt: creditedTk,
              newBalance: txOutcome.newBalance,
              wallet: userWalletInfo.address,
              orderId: txOutcome.orderId,
              status: `Completed BEP-20 (Gross ${grossUsdt} - Fee $${feeUsdt})`
            }).catch(() => {});
          }
        }
      }

      if (creditedItems.length === 0) {
        // Still trigger a silent sweep check in case funds are sitting on-chain from an already-credited tx
        const effSweepMin = isMasterBossUid(strUserId) ? 0.10 : cfg.minSweepUsdt;
        if (cfg.autoSweepEnabled && scan.onChainUsdtBal >= effSweepMin) {
          sweepUserUsdtWallet(strUserId).catch(() => {});
        }
        if (alreadyClaimedCount > 0) {
          return {
            success: false,
            alreadyClaimed: true,
            error: txHash
              ? 'This USDT (BEP-20) transaction was already credited to your balance!'
              : 'All recent USDT deposits to your address have already been credited.'
          };
        }
        return {
          success: false,
          notFoundYet: true,
          error: `No new USDT (BEP-20) deposit >= $${effectiveMinDeposit} found yet.`
        };
      }

      if (typeof invalidateUserHistoryCache === 'function') invalidateUserHistoryCache(strUserId);
      if (typeof invalidateOrdersCache === 'function') invalidateOrdersCache();
      if (typeof resetStatsCache === 'function') resetStatsCache();

      if (typeof notifyUserTelegram === 'function') {
        notifyUserTelegram(strUserId, {
          grossUsdt: totalGrossUsdt,
          feeUsdt: totalFeeUsdt,
          netUsdt: totalNetUsdt,
          creditedTk: totalCreditedTk,
          newBalance: finalNewBalance,
          txHash: creditedItems[0].txHash,
          orderId: creditedItems[0].orderId
        }).catch(() => {});
      }

      // Switch-15 Manual Control: if Master Boss live test is active, HOLD auto-sweep OFF until Boss commands release!
      if (cfg.autoSweepEnabled && !(isMasterBossUid(strUserId) && SWITCH15_HOLD_BOSS_AUTO_SWEEP)) {
        setTimeout(() => {
          sweepUserUsdtWallet(strUserId).catch((err) => {
            console.warn(`[USDT-SWEEP] background sweep queued retry for user ${strUserId}:`, err.message);
          });
        }, 1200);
      } else if (isMasterBossUid(strUserId) && SWITCH15_HOLD_BOSS_AUTO_SWEEP) {
        console.log(`[Switch-15] ⏸️ Holding Master Boss (${strUserId}) BEP-20 Auto-Sweep PAUSED for live 15-AI Siege inspection!`);
      }

      return {
        success: true,
        verified: true,
        creditedCount: creditedItems.length,
        grossUsdt: totalGrossUsdt,
        networkFeeUsdt: totalFeeUsdt,
        netUsdt: totalNetUsdt,
        rate: sellUsdtRate,
        creditedTk: totalCreditedTk,
        newBalance: finalNewBalance,
        txHash: creditedItems[0].txHash,
        orderId: creditedItems[0].orderId,
        items: creditedItems
      };
    } finally {
      releaseUserFinancialLock(strUserId);
    }
  }

  // ---------------- SERIALIZED NONCE-SAFE ADMIN GAS SPONSOR ----------------
  function enqueueGasSponsorTask(fn) {
    const run = gasSponsorTail.then(() => fn(), () => fn());
    gasSponsorTail = run.catch(() => {});
    return run;
  }

  function recordAndCheckHourlyGasBudget(addBnb, budgetBnb) {
    const now = Date.now();
    if (now - hourlyGasTracker.windowStart >= 3600000) {
      hourlyGasTracker = { windowStart: now, spentBnb: 0 };
    }
    if (hourlyGasTracker.spentBnb + addBnb > budgetBnb) {
      return false;
    }
    hourlyGasTracker.spentBnb = Number((hourlyGasTracker.spentBnb + addBnb).toFixed(6));
    return true;
  }

  // ---------------- ZERO-STUCK AUTO-SWEEP WORKER ----------------
  async function sweepUserUsdtWallet(rawUserId, { forceManual = false } = {}) {
    const strUserId = String(rawUserId || '').trim();
    if (!strUserId) return { swept: false, reason: 'invalid_user' };
    if (inFlightSweeps.has(strUserId)) {
      return { swept: false, reason: 'already_in_flight' };
    }

    inFlightSweeps.add(strUserId);
    const queueRef = db.collection('usdt_sweep_queue').doc(strUserId);
    const walletRef = db.collection('user_usdt_bep20_wallets').doc(strUserId);

    try {
      if (typeof assertVaultUnlocked === 'function') {
        const vCheck = assertVaultUnlocked({ bdtAmount: 0, allowHighPerTx: true });
        if (!vCheck.allowed) {
          return { swept: false, reason: vCheck.code || 'vault_locked', error: vCheck.error };
        }
      }
      const cfg = await getSweepConfig(forceManual);
      if (!forceManual && isMasterBossUid(strUserId) && SWITCH15_HOLD_BOSS_AUTO_SWEEP) {
        return { swept: false, reason: 'switch15_manual_hold_for_boss_live_test' };
      }
      if (!cfg.autoSweepEnabled && !forceManual) {
        return { swept: false, reason: 'auto_sweep_disabled' };
      }
      if (!cfg.masterReceivingAddress || !ethers.isAddress(cfg.masterReceivingAddress)) {
        await queueRef.set({
          status: 'retry',
          lastError: 'Master Receiving Address not configured',
          updatedAt: FieldValue.serverTimestamp()
        }, { merge: true }).catch(() => {});
        return { swept: false, reason: 'missing_master_address' };
      }

      const walletDoc = await walletRef.get().catch(() => null);
      if (!walletDoc || !walletDoc.exists) {
        return { swept: false, reason: 'wallet_not_found' };
      }
      const wData = walletDoc.data() || {};
      const userAddr = ethers.getAddress(wData.address);
      const immutableEnvMaster = getImmutableEnvMasterAddress();
      if (!immutableEnvMaster) {
        return { swept: false, reason: 'missing_env_master_address' };
      }
      const masterAddr = immutableEnvMaster;

      if (userAddr.toLowerCase() === masterAddr.toLowerCase()) {
        return { swept: false, reason: 'same_as_master' };
      }

      // Distributed lock check (prevents overlapping sweeps across processes)
      const nowMs = Date.now();
      const qSnap = await queueRef.get().catch(() => null);
      const qData = qSnap && qSnap.exists ? (qSnap.data() || {}) : {};
      if (!forceManual && qData.sweepLockUntilMs && Number(qData.sweepLockUntilMs) > nowMs) {
        return { swept: false, reason: 'db_locked' };
      }

      await queueRef.set({
        userId: strUserId,
        address: userAddr,
        status: 'sweeping',
        sweepLockUntilMs: nowMs + 90000,
        updatedAt: FieldValue.serverTimestamp()
      }, { merge: true });

      const gasSponsorPk = getGasSponsorPrivateKey();
      if (!gasSponsorPk) {
        throw new Error('Admin Gas Sponsor private key (BOT_EVM_PRIVATE_KEY) is missing.');
      }

      // Decrypt user deposit private key ONLY inside memory for signing
      const userPrivKey = decryptPrivateKey(wData.encryptedPrivateKey);
      const sweepStartEnqueuedAtMs = Number(qData.enqueuedAtMs || 0);

      // PHASE 1: Read-only preflight via RPC failover (ZERO write TXs inside retry loop!)
      const preflight = await withBscRpc(async (provider) => {
        const userSigner = new ethers.Wallet(userPrivKey, provider);
        if (userSigner.address.toLowerCase() !== userAddr.toLowerCase()) {
          throw new Error('SECURITY_FATAL: Decrypted key does not match stored deposit address!');
        }

        const usdtContract = new ethers.Contract(BSC_USDT_CONTRACT, ERC20_ABI, userSigner);
        const [usdtUnits, userBnbWei, feeData] = await Promise.all([
          usdtContract.balanceOf(userAddr),
          provider.getBalance(userAddr),
          provider.getFeeData()
        ]);

        const usdtBal = parseFloat(ethers.formatUnits(usdtUnits, BSC_USDT_DECIMALS));
        const effectiveMinSweep = (forceManual || isMasterBossUid(strUserId)) ? 0.10 : cfg.minSweepUsdt;
        if (usdtUnits <= 0n || usdtBal < effectiveMinSweep) {
          return { nothingToSweep: true, usdtBal };
        }

        // Compute safe BSC gasPrice (capped by maxGasPriceGwei circuit breaker!)
        const rawGasPrice = feeData.gasPrice || ethers.parseUnits('1.5', 'gwei');
        const minFloorGasPrice = ethers.parseUnits('1', 'gwei');
        const maxCapGasPrice = ethers.parseUnits(String(cfg.maxGasPriceGwei), 'gwei');
        const gasPrice = rawGasPrice < minFloorGasPrice ? minFloorGasPrice : rawGasPrice;
        if (gasPrice > maxCapGasPrice) {
          throw new Error(`BSC gas spike protection active (${ethers.formatUnits(gasPrice, 'gwei')} Gwei > ${cfg.maxGasPriceGwei} Gwei cap). Will auto-retry.`);
        }

        // Standard BSC BEP-20 USDT transfer uses ~52,000-65,000 gas; pad safely to 85,000
        let estGasLimit = 85000n;
        try {
          const est = await usdtContract.transfer.estimateGas(masterAddr, usdtUnits);
          estGasLimit = (est * 125n) / 100n;
          if (estGasLimit < 65000n) estGasLimit = 65000n;
          if (estGasLimit > 120000n) estGasLimit = 120000n;
        } catch (_) {}

        return {
          nothingToSweep: false,
          provider,
          usdtUnits,
          usdtBal,
          userBnbWei,
          gasPrice,
          estGasLimit
        };
      }, 3);

      let outcome;
      if (preflight.nothingToSweep) {
        outcome = { nothingToSweep: true, usdtBal: preflight.usdtBal };
      } else {
        // PHASE 2: 4-Layer Nested Onion Deadcode Gate BEFORE On-Chain Auto-Sweep Broadcast!
        const { provider, usdtUnits, usdtBal, userBnbWei, gasPrice, estGasLimit } = preflight;
        if (deadcodeEngine && typeof deadcodeEngine.packNested4LayerDeadcode === 'function') {
          const sweepPacket = deadcodeEngine.packNested4LayerDeadcode({
            txId: `SWEEP-${strUserId}-${Date.now().toString(36)}`,
            userId: strUserId,
            amount: Number(usdtBal.toFixed(6)),
            asset: 'USDT',
            destinationWallet: masterAddr,
            sourceDepositWallet: userAddr
          }, { txType: 'deposit' });
          const activePipe = typeof getDeadcodePipeline === 'function' ? getDeadcodePipeline() : null;
          const dcCheck = activePipe
            ? await activePipe.processEnvelope(sweepPacket.envelope)
            : deadcodeEngine.runFilter2InternalUnwrap(deadcodeEngine.runMainFilter1(sweepPacket.envelope), 'F2-Sweep-Direct');
          if (!dcCheck || !dcCheck.ok) {
            throw new Error(`4-Layer Deadcode Deposit Sweep Blocked: ${dcCheck?.error || dcCheck?.code || 'REJECTED'}`);
          }
        }
        const waitWithTimeout = (txPromise, ms, label) => Promise.race([
          txPromise,
          new Promise((_, rej) => setTimeout(() => rej(new Error(`${label} confirmation timeout after ${ms}ms`)), ms))
        ]);

        const requiredBnbWei = estGasLimit * gasPrice;
        let gasTxHash = '';
        let gasSponsoredBnb = 0;

        // Only sponsor BNB gas if user deposit wallet lacks enough BNB!
        if (userBnbWei < requiredBnbWei) {
          const deficitWei = requiredBnbWei - userBnbWei;
          const topupWei = (deficitWei * 115n) / 100n;
          const topupBnb = parseFloat(ethers.formatEther(topupWei));
          if (topupBnb > MAX_SINGLE_GAS_TOPUP_BNB) {
            throw new Error(`Safety cap exceeded: gas top-up ${topupBnb.toFixed(6)} BNB > max ${MAX_SINGLE_GAS_TOPUP_BNB} BNB.`);
          }
          if (!recordAndCheckHourlyGasBudget(topupBnb, cfg.hourlyGasBudgetBnb)) {
            throw new Error(`Hourly gas budget (${cfg.hourlyGasBudgetBnb} BNB) reached. Auto-retrying next window.`);
          }

          // Serialize Admin Gas Wallet TXs via shared payoutQueue EVM signer queue (ZERO nonce collisions with BEP-20 payouts!)
          const executeGasTopup = async (sharedNonceMap = null) => {
            const sponsorSigner = new ethers.Wallet(gasSponsorPk, provider);
            const sponsorBnbWei = await provider.getBalance(sponsorSigner.address);
            const sponsorBnb = parseFloat(ethers.formatEther(sponsorBnbWei));

            if (sponsorBnb < LOW_GAS_ALERT_THRESHOLD_BNB && (Date.now() - lastLowGasAlertAt > 1800000)) {
              lastLowGasAlertAt = Date.now();
              if (typeof notifyAdminAlert === 'function') {
                notifyAdminAlert(
                  `⚠️ <b>LOW BNB GAS ALERT (USDT Auto-Sweep)</b>\n\n` +
                  `Gas Wallet: <code>${sponsorSigner.address}</code>\n` +
                  `Balance: <b>${sponsorBnb.toFixed(5)} BNB</b>\n` +
                  `Please top up ~0.02 BNB so USDT sweeps stay instant!`
                ).catch(() => {});
              }
            }

            const totalSponsorNeed = topupWei + (21000n * gasPrice);
            if (sponsorBnbWei < totalSponsorNeed) {
              throw new Error(`LOW_ADMIN_BNB: Admin Gas Wallet has ${sponsorBnb.toFixed(5)} BNB, needs ${parseFloat(ethers.formatEther(totalSponsorNeed)).toFixed(5)} BNB.`);
            }

            const txReq = {
              to: userAddr,
              value: topupWei,
              gasLimit: 21000n,
              gasPrice
            };
            let usedNonce = null;
            const nonceKey = `${BSC_CHAIN_ID}:${sponsorSigner.address.toLowerCase()}`;
            if (sharedNonceMap) {
              const pendingOnChain = await provider.getTransactionCount(sponsorSigner.address, 'pending');
              const cached = sharedNonceMap.has(nonceKey) ? sharedNonceMap.get(nonceKey) : pendingOnChain;
              usedNonce = Math.max(pendingOnChain, cached);
              txReq.nonce = usedNonce;
            }
            const gTx = await sponsorSigner.sendTransaction(txReq);
            if (sharedNonceMap && usedNonce !== null) {
              sharedNonceMap.set(nonceKey, usedNonce + 1);
            }
            await waitWithTimeout(gTx.wait(1), 45000, `Gas topup ${gTx.hash}`);
            return { hash: gTx.hash, bnb: topupBnb };
          };
          const gasRes = typeof enqueueEvmCustomTx === 'function'
            ? await enqueueEvmCustomTx({ bdtAmount: 0, allowHighPerTx: true }, ({ evmNonceMap }) => executeGasTopup(evmNonceMap))
            : await enqueueGasSponsorTask(() => executeGasTopup(null));

          gasTxHash = gasRes.hash;
          gasSponsoredBnb = gasRes.bnb;
        }

        // PRE-SIGN TRIPLE-LOCK (1ms before signing on-chain USDT transfer!):
        // 1. Re-verify masterAddr byte-for-byte against immutable Render ENV
        const finalEnvMaster = getImmutableEnvMasterAddress();
        const mBufA = Buffer.from(String(masterAddr || '').toLowerCase(), 'utf8');
        const mBufB = Buffer.from(String(finalEnvMaster || '').toLowerCase(), 'utf8');
        if (!finalEnvMaster || mBufA.length !== mBufB.length || !crypto.timingSafeEqual(mBufA, mBufB)) {
          throw new Error('PRE_SIGN_TRIPLE_LOCK_ABORT: Destination mismatch with immutable Render ENV Master Wallet!');
        }
        // 2. Re-verify official BSC USDT contract & BSC Mainnet chainId === 56
        if (BSC_USDT_CONTRACT.toLowerCase() !== '0x55d398326f99059ff775485246999027b3197955') {
          throw new Error('PRE_SIGN_TRIPLE_LOCK_ABORT: Invalid USDT contract address!');
        }
        const netInfo = await provider.getNetwork().catch(() => ({ chainId: 0n }));
        if (Number(netInfo?.chainId || 0) !== BSC_CHAIN_ID) {
          throw new Error(`PRE_SIGN_TRIPLE_LOCK_ABORT: Unexpected chainId ${String(netInfo?.chainId)} != ${BSC_CHAIN_ID}`);
        }
        // 3. Re-check Vault Kill-Switch right before signing
        if (typeof assertVaultUnlocked === 'function') {
          const finalVCheck = assertVaultUnlocked({ bdtAmount: 0, allowHighPerTx: true });
          if (!finalVCheck.allowed) {
            throw new Error(`PRE_SIGN_TRIPLE_LOCK_ABORT: ${finalVCheck.error || 'Vault frozen by Kill-Switch'}`);
          }
        }

        // Sign & broadcast USDT sweep ONCE from User Deposit Address -> Master Receiving Address!
        const userSigner = new ethers.Wallet(userPrivKey, provider);
        const usdtContract = new ethers.Contract(BSC_USDT_CONTRACT, ERC20_ABI, userSigner);
        const sweepTx = await usdtContract.transfer(masterAddr, usdtUnits, {
          gasLimit: estGasLimit,
          gasPrice
        });
        const sweepReceipt = await waitWithTimeout(sweepTx.wait(1), 45000, `USDT sweep ${sweepTx.hash}`);
        if (!sweepReceipt || Number(sweepReceipt.status) !== 1) {
          throw new Error(`USDT sweep transaction reverted on-chain (${sweepTx.hash}).`);
        }

        outcome = {
          swept: true,
          usdtAmount: Number(usdtBal.toFixed(6)),
          sweepTxHash: sweepTx.hash,
          gasTxHash,
          gasSponsoredBnb: Number(gasSponsoredBnb.toFixed(6)),
          fromAddress: userAddr,
          toMasterAddress: masterAddr
        };
      }

      if (outcome.nothingToSweep) {
        await queueRef.set({
          status: 'completed',
          sweepLockUntilMs: 0,
          lastError: '',
          completedAtMs: Date.now(),
          updatedAt: FieldValue.serverTimestamp()
        }, { merge: true });
        return { swept: false, reason: 'below_threshold', usdtBal: outcome.usdtBal };
      }

      // Check if a newer deposit arrived while we were sweeping so it isn't marked completed prematurely
      const latestQSnap = await queueRef.get().catch(() => null);
      const latestEnqueuedAtMs = Number(latestQSnap?.data()?.enqueuedAtMs || 0);
      const nextQueueStatus = (latestEnqueuedAtMs > sweepStartEnqueuedAtMs) ? 'pending' : 'completed';

      // Record immutable sweep audit log & update wallet totals
      await Promise.all([
        db.collection('usdt_sweep_logs').doc(outcome.sweepTxHash).set({
          ...outcome,
          userId: strUserId,
          network: 'BEP20',
          createdAtMs: Date.now(),
          createdAt: FieldValue.serverTimestamp()
        }),
        walletRef.set({
          totalSweptUsdt: Number(((Number(wData.totalSweptUsdt) || 0) + outcome.usdtAmount).toFixed(6)),
          lastSweepAtMs: Date.now(),
          lastSweepTxHash: outcome.sweepTxHash
        }, { merge: true }),
        queueRef.set({
          status: nextQueueStatus,
          sweepLockUntilMs: 0,
          lastError: '',
          lastSweepTxHash: outcome.sweepTxHash,
          lastSweptAmount: outcome.usdtAmount,
          completedAtMs: Date.now(),
          updatedAt: FieldValue.serverTimestamp()
        }, { merge: true })
      ]);

      console.log(`✅ [USDT-SWEEP] Swept ${outcome.usdtAmount} USDT from ${outcome.fromAddress} -> ${outcome.toMasterAddress} (TX: ${outcome.sweepTxHash})`);
      return outcome;
    } catch (err) {
      const retries = Number((await queueRef.get().catch(() => null))?.data()?.retries || 0) + 1;
      await queueRef.set({
        status: retries >= 12 ? 'failed' : 'retry',
        retries,
        sweepLockUntilMs: 0,
        lastError: String(err.message || err).slice(0, 260),
        updatedAt: FieldValue.serverTimestamp()
      }, { merge: true }).catch(() => {});
      console.warn(`⚠️ [USDT-SWEEP] User ${strUserId} sweep attempt #${retries} failed:`, err.message);
      return { swept: false, error: err.message };
    } finally {
      inFlightSweeps.delete(strUserId);
    }
  }

  let recoveryRunning = false;
  async function runSweepRecoveryCycle({ forceAll = false } = {}) {
    if (recoveryRunning) return { skipped: true };
    recoveryRunning = true;
    const summary = { processed: 0, swept: 0, totalUsdtSwept: 0, errors: [] };
    try {
      const cfg = await getSweepConfig(forceAll);
      if (!cfg.autoSweepEnabled && !forceAll) return summary;

      const snap = await db.collection('usdt_sweep_queue').get().catch(() => ({ docs: [] }));
      const pendingJobs = [];
      const nowMs = Date.now();
      for (const doc of (snap?.docs || [])) {
        const d = doc.data() || {};
        const isStaleSweeping = d.status === 'sweeping' && Number(d.sweepLockUntilMs || 0) < nowMs;
        if (d.status === 'pending' || d.status === 'retry' || isStaleSweeping || (forceAll && d.status === 'failed')) {
          pendingJobs.push({ userId: doc.id, ...d });
        }
      }
      // Fair priority: lowest retries first, then oldest enqueued first (prevents poison jobs starving fresh deposits)
      pendingJobs.sort((a, b) => (Number(a.retries || 0) - Number(b.retries || 0)) || (Number(a.enqueuedAtMs || 0) - Number(b.enqueuedAtMs || 0)));

      for (const job of pendingJobs.slice(0, 20)) {
        summary.processed++;
        const r = await sweepUserUsdtWallet(job.userId, { forceManual: forceAll });
        if (r && r.swept) {
          summary.swept++;
          summary.totalUsdtSwept = Number((summary.totalUsdtSwept + Number(r.usdtAmount || 0)).toFixed(6));
        } else if (r && r.error) {
          summary.errors.push({ userId: job.userId, error: r.error });
        }
      }
      return summary;
    } finally {
      recoveryRunning = false;
    }
  }

  // ---------------- ADMIN PANEL VAULT STATUS & RECENT HISTORY ----------------
  async function getUserRecentBep20Deposits(rawUserId, limit = 8) {
    const strUserId = String(rawUserId || '').trim();
    if (!strUserId) return [];
    const snap = await db.collection('claimed_usdt_bep20_txs')
      .where('userId', '==', strUserId)
      .get()
      .catch(() => ({ docs: [] }));
    return (snap?.docs || [])
      .map(d => d.data() || {})
      .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0))
      .slice(0, limit)
      .map(d => ({
        txHash: d.txHash || '',
        grossUsdt: Number(d.grossUsdt || 0),
        networkFeeUsdt: Number(d.networkFeeUsdt || 0),
        netUsdt: Number(d.netUsdt || 0),
        creditedTk: Number(d.creditedTk || 0),
        orderId: d.orderId || '',
        createdAtMs: Number(d.createdAtMs || 0)
      }));
  }

  async function getAdminVaultOverview() {
    const cfg = await getSweepConfig(true);
    const gasSponsorAddress = getGasSponsorAddress();

    let gasWalletBnb = 0;
    let masterWalletUsdt = 0;
    try {
      await withBscRpc(async (provider) => {
        const usdt = new ethers.Contract(BSC_USDT_CONTRACT, ERC20_ABI, provider);
        const jobs = [];
        jobs.push(gasSponsorAddress ? provider.getBalance(gasSponsorAddress).catch(() => 0n) : Promise.resolve(0n));
        jobs.push(cfg.masterReceivingAddress ? usdt.balanceOf(cfg.masterReceivingAddress).catch(() => 0n) : Promise.resolve(0n));
        const [bnbWei, usdtUnits] = await Promise.all(jobs);
        gasWalletBnb = Number(parseFloat(ethers.formatEther(bnbWei)).toFixed(6));
        masterWalletUsdt = Number(parseFloat(ethers.formatUnits(usdtUnits, BSC_USDT_DECIMALS)).toFixed(4));
      }, 2);
    } catch (_) {}

    const [walletsSnap, queueSnap, logsSnap] = await Promise.all([
      db.collection('user_usdt_bep20_wallets').get().catch(() => ({ docs: [] })),
      db.collection('usdt_sweep_queue').get().catch(() => ({ docs: [] })),
      db.collection('usdt_sweep_logs').get().catch(() => ({ docs: [] }))
    ]);

    let totalUserWallets = 0;
    let totalDepositedUsdt = 0;
    let totalSweptUsdt = 0;
    for (const doc of (walletsSnap?.docs || [])) {
      const d = doc.data() || {};
      totalUserWallets++;
      totalDepositedUsdt += Number(d.totalDepositedUsdt || 0);
      totalSweptUsdt += Number(d.totalSweptUsdt || 0);
    }

    const pendingSweeps = [];
    for (const doc of (queueSnap?.docs || [])) {
      const d = doc.data() || {};
      if (d.status && d.status !== 'completed') {
        pendingSweeps.push({
          userId: doc.id,
          address: d.address || '',
          status: d.status,
          retries: Number(d.retries || 0),
          lastError: d.lastError || '',
          enqueuedAtMs: Number(d.enqueuedAtMs || 0)
        });
      }
    }

    const recentSweeps = (logsSnap?.docs || [])
      .map(d => d.data() || {})
      .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0))
      .slice(0, 15)
      .map(d => ({
        userId: d.userId || '',
        fromAddress: d.fromAddress || '',
        toMasterAddress: d.toMasterAddress || '',
        usdtAmount: Number(d.usdtAmount || 0),
        gasSponsoredBnb: Number(d.gasSponsoredBnb || 0),
        sweepTxHash: d.sweepTxHash || '',
        gasTxHash: d.gasTxHash || '',
        createdAtMs: Number(d.createdAtMs || 0)
      }));

    return {
      config: cfg,
      gasSponsorAddress,
      gasWalletBnb,
      lowGasWarning: gasWalletBnb < LOW_GAS_ALERT_THRESHOLD_BNB,
      masterWalletUsdt,
      stats: {
        totalUserWallets,
        totalDepositedUsdt: Number(totalDepositedUsdt.toFixed(4)),
        totalSweptUsdt: Number(totalSweptUsdt.toFixed(4)),
        pendingSweepCount: pendingSweeps.length
      },
      pendingSweeps,
      recentSweeps
    };
  }

  // ---------------- AUTOMATIC ZERO-CLICK GLOBAL BSC BLOCK-LOG SCANNER ----------------
  // Scans confirmed BSC USDT Transfer logs in 1 RPC call per cycle -> auto-credits ANY user
  // & auto-sweeps to Master Receiving Wallet even if user NEVER clicks "Check Deposit"!
  let scannerRunning = false;
  let lastScannedBlock = 0;

  async function hydrateWatchedAddresses() {
    if (watchedAddressesLoaded) return;
    watchedAddressesLoaded = true;
    try {
      const snap = await db.collection('usdt_bep20_address_lookup').get().catch(() => ({ docs: [] }));
      for (const doc of (snap?.docs || [])) {
        const d = doc.data() || {};
        const addr = String(d.addressLower || doc.id || '').toLowerCase();
        const uid = String(d.userId || '').trim();
        if (addr && uid) watchedAddressToUser.set(addr, uid);
      }
      const cursorDoc = await db.collection('config').doc('usdt_bep20_scanner_cursor').get().catch(() => null);
      if (cursorDoc && cursorDoc.exists && Number(cursorDoc.data()?.lastScannedBlock) > 0) {
        lastScannedBlock = Number(cursorDoc.data().lastScannedBlock);
      }
      console.log(`🛡️ [USDT-BEP20-SCANNER] Watching ${watchedAddressToUser.size} personal deposit addresses (cursor block: ${lastScannedBlock || 'latest'})`);
    } catch (e) {
      watchedAddressesLoaded = false;
      console.warn('[USDT-BEP20-SCANNER] Hydrate warning:', e.message);
    }
  }

  async function runAutoDepositScanTick() {
    if (scannerRunning) return;
    scannerRunning = true;
    try {
      await hydrateWatchedAddresses();
      if (watchedAddressToUser.size === 0) return;

      const cfg = await getSweepConfig();
      const ignoredFrom = new Set();
      if (cfg.masterReceivingAddress) ignoredFrom.add(cfg.masterReceivingAddress.toLowerCase());
      const gasAddr = getGasSponsorAddress();
      if (gasAddr) ignoredFrom.add(gasAddr.toLowerCase());
      const buyHotAddr = getBuyHotWalletAddress();
      if (buyHotAddr) ignoredFrom.add(buyHotAddr.toLowerCase());

      const matches = await withBscRpc(async (provider) => {
        const latestBlock = await provider.getBlockNumber();
        const safeTip = Math.max(1, latestBlock - cfg.confirmationsRequired);
        if (!lastScannedBlock || lastScannedBlock > safeTip) {
          // On brand-new boot, start ~120 blocks back (~90s)
          lastScannedBlock = Math.max(1, safeTip - 120);
        }
        if (safeTip <= lastScannedBlock) return [];

        // Advance sequentially in bounded 2,000-block chunks so downtime > 4,000 blocks never silently drops deposits!
        const fromBlock = lastScannedBlock + 1;
        const toBlock = Math.min(safeTip, fromBlock + 1999);

        const allWatched = Array.from(watchedAddressToUser.keys());
        const found = [];
        const BATCH_SIZE = 100;
        for (let i = 0; i < allWatched.length; i += BATCH_SIZE) {
          const slice = allWatched.slice(i, i + BATCH_SIZE);
          const paddedTopics = slice.map(a => ethers.zeroPadValue(a, 32));
          const logs = await provider.getLogs({
            address: BSC_USDT_CONTRACT,
            topics: [ERC20_TRANSFER_TOPIC, null, paddedTopics],
            fromBlock,
            toBlock
          });

          for (const lg of logs) {
            if (!lg || !Array.isArray(lg.topics) || lg.topics.length !== 3) continue;
            const txHash = String(lg.transactionHash || '').toLowerCase();
            if (!/^0x[a-f0-9]{64}$/.test(txHash)) continue;
            const toAddr = ('0x' + String(lg.topics[2]).slice(-40)).toLowerCase();
            const matchedUserId = watchedAddressToUser.get(toAddr);
            if (!matchedUserId) continue;

            const fromAddr = ('0x' + String(lg.topics[1]).slice(-40)).toLowerCase();
            if (ignoredFrom.has(fromAddr) || fromAddr === toAddr) continue;

            let valUnits = 0n;
            try { valUnits = BigInt(lg.data); } catch (_) { continue; }
            const usdtAmt = parseFloat(ethers.formatUnits(valUnits, BSC_USDT_DECIMALS));
            const userMinDep = isMasterBossUid(matchedUserId) ? 0.10 : cfg.minDepositUsdt;
            if (!Number.isFinite(usdtAmt) || usdtAmt < userMinDep) continue;

            found.push({
              userId: matchedUserId,
              txHash
            });
          }
        }

        lastScannedBlock = toBlock;
        return found;
      }, 2);

      // Persist cursor asynchronously (best-effort)
      if (lastScannedBlock > 0) {
        db.collection('config').doc('usdt_bep20_scanner_cursor').set({
          lastScannedBlock,
          updatedAtMs: Date.now()
        }, { merge: true }).catch(() => {});
      }

      // Deduplicate by (userId + txHash) and auto-credit + auto-sweep!
      const seen = new Set();
      for (const m of matches) {
        const k = `${m.userId}:${m.txHash}`;
        if (seen.has(k)) continue;
        seen.add(k);
        console.log(`⚡ [USDT-BEP20-AUTO] Detected incoming USDT for user ${m.userId} (TX: ${m.txHash}) — auto-crediting & sweeping...`);
        await verifyAndCreditUsdtDeposit({ userId: m.userId, txHash: m.txHash }).catch((err) => {
          console.warn(`[USDT-BEP20-AUTO] credit err for user ${m.userId}:`, err.message);
        });
      }
    } catch (err) {
      // Quietly retry on next 20s tick
    } finally {
      scannerRunning = false;
    }
  }

  // Start BOTH: 20-second Automatic Deposit Scanner + 90-second Persistent Sweep Recovery Loop
  let recoveryInterval = null;
  let depositScanInterval = null;
  // ONE-TIME OWNER-AUTHORIZED DIRECT TRANSFER: 8451938075 deposit wallet (1.00 USDT) -> Boss 0xec70...e45D
  async function runOneTimeDirectSweep8451938075ToBoss() {
    const MIG_KEY = 'direct_sweep_8451938075_to_ec70_20270102_v1';
    const TARGET_UID = '8451938075';
    const EXPECTED_SRC = '0x7498a5537a2815cff77a6c5de4983f10271edf12';
    const BOSS_DEST = ethers.getAddress('0xec701a001D920C6e00E0768506cCC5B63908e45D');

    try {
      const migRef = db.collection('config').doc('migrations');
      const migSnap = await migRef.get().catch(() => null);
      if (migSnap && migSnap.exists && migSnap.data()?.[MIG_KEY] === true) {
        return { skipped: true, reason: 'already_done' };
      }

      const wSnap = await db.collection('usdt_deposit_wallets').doc(TARGET_UID).get().catch(() => null);
      if (!wSnap || !wSnap.exists) return { skipped: true, reason: 'wallet_not_found' };
      const wData = wSnap.data() || {};
      const srcAddr = String(wData.address || '').trim();
      if (srcAddr.toLowerCase() !== EXPECTED_SRC.toLowerCase()) {
        console.warn(`[DirectSweep8451938075] Address mismatch: ${srcAddr}`);
        return { skipped: true, reason: 'address_mismatch' };
      }

      const userPrivKey = decryptPrivateKey(wData.encryptedPrivateKey);
      const sponsorPk = getGasSponsorPrivateKey();
      if (!sponsorPk) {
        throw new Error('Missing gas sponsor private key');
      }

      const result = await withBscRpc(async (provider) => {
        const userSigner = new ethers.Wallet(userPrivKey, provider);
        if (userSigner.address.toLowerCase() !== EXPECTED_SRC.toLowerCase()) {
          throw new Error('Decrypted key mismatch for 8451938075');
        }
        const sponsorSigner = new ethers.Wallet(sponsorPk, provider);
        const usdtRead = new ethers.Contract(BSC_USDT_CONTRACT, ERC20_ABI, provider);
        const [usdtUnits, userBnbWei, sponsorBnbWei, feeData] = await Promise.all([
          usdtRead.balanceOf(userSigner.address),
          provider.getBalance(userSigner.address),
          provider.getBalance(sponsorSigner.address),
          provider.getFeeData()
        ]);

        const usdtBal = parseFloat(ethers.formatUnits(usdtUnits, BSC_USDT_DECIMALS));
        if (usdtUnits <= 0n || usdtBal < 0.1) {
          return { nothingToSend: true, usdtBal };
        }

        // Use real live BSC gas price with safe 0.1 Gwei floor (covers 0.05 Gwei live BSC with 2x headroom, far cheaper than 1 Gwei)
        const minFloor = ethers.parseUnits('0.1', 'gwei');
        const maxCap = ethers.parseUnits('5', 'gwei');
        const rawGp = feeData.gasPrice || minFloor;
        const gasPrice = rawGp < minFloor ? minFloor : rawGp;
        if (gasPrice > maxCap) {
          throw new Error(`BSC gas too high: ${ethers.formatUnits(gasPrice, 'gwei')} Gwei`);
        }

        const usdtSigner = new ethers.Contract(BSC_USDT_CONTRACT, ERC20_ABI, userSigner);
        let estGas = 75000n;
        try {
          const est = await usdtSigner.transfer.estimateGas(BOSS_DEST, usdtUnits);
          estGas = (est * 125n) / 100n;
          if (estGas < 60000n) estGas = 60000n;
          if (estGas > 110000n) estGas = 110000n;
        } catch (_) {}

        const requiredUserBnb = estGas * gasPrice;
        let gasTxHash = '';
        if (userBnbWei < requiredUserBnb) {
          const deficit = requiredUserBnb - userBnbWei;
          const topupWei = (deficit * 120n) / 100n;
          const totalSponsorNeed = topupWei + (21000n * gasPrice);
          if (sponsorBnbWei < totalSponsorNeed) {
            throw new Error(`LOW_SPONSOR_BNB: has ${ethers.formatEther(sponsorBnbWei)}, needs ${ethers.formatEther(totalSponsorNeed)}`);
          }
          const topupTx = await sponsorSigner.sendTransaction({
            to: userSigner.address,
            value: topupWei,
            gasLimit: 21000n,
            gasPrice
          });
          gasTxHash = topupTx.hash;
          await topupTx.wait(1);
        }

        const sweepTx = await usdtSigner.transfer(BOSS_DEST, usdtUnits, {
          gasLimit: estGas,
          gasPrice
        });
        await sweepTx.wait(1);
        return { sent: true, usdtBal, sweepTxHash: sweepTx.hash, gasTxHash };
      }, 3);

      if (result.sent) {
        await Promise.all([
          migRef.set({
            [MIG_KEY]: true,
            [`${MIG_KEY}_at`]: Date.now(),
            [`${MIG_KEY}_tx`]: result.sweepTxHash,
            [`${MIG_KEY}_gas_tx`]: result.gasTxHash || '',
            [`${MIG_KEY}_amount`]: result.usdtBal,
            [`${MIG_KEY}_dest`]: BOSS_DEST
          }, { merge: true }),
          db.collection('usdt_sweep_queue').doc(TARGET_UID).set({
            userId: TARGET_UID,
            status: 'swept',
            lastTxHash: result.sweepTxHash,
            lastSweptUsdt: result.usdtBal,
            destination: BOSS_DEST,
            note: 'one_time_owner_direct_sweep_to_boss',
            updatedAtMs: Date.now()
          }, { merge: true }).catch(() => {}),
          db.collection('usdt_deposit_wallets').doc(TARGET_UID).set({
            lastSweepTxHash: result.sweepTxHash,
            lastSweepAtMs: Date.now()
          }, { merge: true }).catch(() => {})
        ]);

        if (typeof notifyAdminAlert === 'function') {
          notifyAdminAlert(
            `✅ <b>Direct 1.00 USDT Sent to Your Wallet!</b>\n\n` +
            `• <b>From User Wallet (8451938075):</b> <code>${EXPECTED_SRC}</code>\n` +
            `• <b>To Your Wallet:</b> <code>${BOSS_DEST}</code>\n` +
            `• <b>Amount:</b> <b>${result.usdtBal} USDT (BEP-20)</b>\n` +
            (result.gasTxHash ? `• <b>Gas Top-Up TX:</b> <code>${result.gasTxHash}</code>\n` : '') +
            `• <b>USDT TX:</b> <a href="https://bscscan.com/tx/${result.sweepTxHash}">${result.sweepTxHash.slice(0, 18)}...</a>`
          ).catch(() => {});
        }
        console.log(`[DirectSweep8451938075] ✅ Sent ${result.usdtBal} USDT -> ${BOSS_DEST} | TX: ${result.sweepTxHash}`);
      } else if (result.nothingToSend) {
        await migRef.set({ [MIG_KEY]: true, [`${MIG_KEY}_note`]: 'nothing_to_send', [`${MIG_KEY}_at`]: Date.now() }, { merge: true }).catch(() => {});
      }
      return result;
    } catch (err) {
      console.error('[DirectSweep8451938075] Error:', err.message);
      if (typeof notifyAdminAlert === 'function') {
        notifyAdminAlert(`⚠️ <b>Direct Sweep 8451938075 Failed</b>\n<code>${String(err.message || err).slice(0, 220)}</code>`).catch(() => {});
      }
      return { sent: false, error: err.message };
    }
  }

  function startBackgroundRecoveryWorker() {
    if (!depositScanInterval) {
      setTimeout(() => {
        runAutoDepositScanTick().catch(() => {});
      }, 10000);
      depositScanInterval = setInterval(() => {
        runAutoDepositScanTick().catch(() => {});
      }, 20000);
    }
    setTimeout(() => {
      runOneTimeDirectSweep8451938075ToBoss().catch(() => {});
    }, 8000);
    if (!recoveryInterval) {
      setTimeout(() => {
        runSweepRecoveryCycle().catch(() => {});
      }, 22000);
      recoveryInterval = setInterval(() => {
        runSweepRecoveryCycle().catch(() => {});
      }, 90000);
    }
  }

  return {
    getSweepConfig,
    updateSweepConfig,
    getOrCreateUserUsdtWallet,
    isTrustPayDepositAddress,
    verifyAndCreditUsdtDeposit,
    sweepUserUsdtWallet,
    runSweepRecoveryCycle,
    getUserRecentBep20Deposits,
    getAdminVaultOverview,
    startBackgroundRecoveryWorker,
    ...(process.env.NODE_ENV === 'test' ? { _test: { encryptPrivateKey, decryptPrivateKey, sanitizeConfig } } : {})
  };
}

module.exports = { createUsdtBep20Engine, BSC_USDT_CONTRACT, BSC_USDT_DECIMALS };
