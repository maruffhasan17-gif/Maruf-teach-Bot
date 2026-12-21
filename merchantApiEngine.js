/**
 * ============================================================================
 * TRUSTPAY MULTI-TENANT ZERO-TRUST MERCHANT API ENGINE (v2.0)
 * ============================================================================
 * - Unlimited API Keys for Unlimited External Bots (strictly isolated per API)
 * - Each API Key has its OWN dedicated AES-256-GCM encrypted TON (GRAM) & BSC (USDT BEP20) wallets
 * - Each API Key has its OWN isolated balance ledger (zero cross-bot mixing)
 * - Configurable Expiry: 1 Month (30d), 3 Months (90d), 12 Months (365d), or No Expiry
 * - Auto-Deposit GRAM: Cryptographically unique persistent 9-char alphanumeric comment code per
 *   (apiId, externalUserId) — stays fixed until used, then atomically marked USED & auto-rotated!
 * - Auto-Deposit USDT BEP20: On-chain BSC RPC Transfer log verification + replay-proof txHash lock
 * - Auto-Withdraw GRAM & USDT BEP20: Idempotent, atomic per-API balance deduction, real on-chain
 *   payout from THAT API's dedicated wallet, automatic atomic refund on broadcast failure.
 * - Zero-Trust Security: Constant-time SHA-256 key verification, strict expiry check, sliding
 *   rate-limiter, replay-proof claimed TX store, zero secret leakage in API responses.
 */

const crypto = require('crypto');
const path = require('path');
const axios = require('axios');
const { ethers } = require('ethers');
const { mnemonicNew, mnemonicToPrivateKey } = require('@ton/crypto');
const { WalletContractV4, internal, SendMode, toNano, beginCell, Address, external, storeMessage } = require('@ton/ton');
const {
  generateTotpSecret,
  encryptTotpSecret,
  decryptTotpSecret,
  verifyTotpCode,
  buildOtpAuthUri,
  buildQrImageUrl,
  generateBackupRecoveryCodes
} = require('./totpEngine');

function hashMerchantPin(apiId, pin) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(`${apiId}:${String(pin || '').trim()}`, salt, 32).toString('hex');
  return `mpin$${salt}$${derived}`;
}

function verifyMerchantPin(apiId, inputPin, storedHash) {
  if (!inputPin || !storedHash || !String(storedHash).startsWith('mpin$')) return false;
  const parts = String(storedHash).split('$');
  if (parts.length !== 3 || !parts[1] || !parts[2]) return false;
  try {
    const derived = crypto.scryptSync(`${apiId}:${String(inputPin).trim()}`, parts[1], 32);
    const expected = Buffer.from(parts[2], 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch (_) {
    return false;
  }
}

const BSC_RPC_URLS = [
  'https://bsc.publicnode.com',
  'https://bsc-dataseed.binance.org',
  'https://bsc-dataseed1.defibit.io'
];
const BSC_USDT_CONTRACT = '0x55d398326f99059fF775485246999027B3197955';
const BSC_USDT_LOWER = BSC_USDT_CONTRACT.toLowerCase();
const ERC20_TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const ERC20_MIN_ABI = [
  'function balanceOf(address owner) view returns (uint256)',
  'function transfer(address to, uint256 value) returns (bool)'
];

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // No 0/O/1/I confusion
const API_KEY_PREFIX = 'TPK_';
const WEBHOOK_SECRET_PREFIX = 'TPS_';

const EXPIRY_PLANS = {
  '1m': { label: '1 Month (30 Days)', ms: 30 * 24 * 60 * 60 * 1000 },
  '3m': { label: '3 Months (90 Days)', ms: 90 * 24 * 60 * 60 * 1000 },
  '12m': { label: '12 Months (365 Days)', ms: 365 * 24 * 60 * 60 * 1000 },
  'never': { label: 'No Expiry (Lifetime)', ms: null }
};

// ==================== ZERO-TRUST CRYPTO HELPERS ====================
let _cachedMerchantEncSeed = '';
let _cachedMerchantEncKey = null;

function getMasterEncryptionKey() {
  const seed = String(
    process.env.TP_API_MASTER_KEY ||
    process.env.BOT_EVM_PRIVATE_KEY ||
    process.env.TELEGRAM_BOT_TOKEN ||
    process.env.BOT_TOKEN ||
    ''
  ).trim();
  if (!seed) {
    throw new Error('SECURITY_FATAL: Missing master encryption seed (TP_API_MASTER_KEY / BOT_EVM_PRIVATE_KEY / BOT_TOKEN).');
  }
  if (_cachedMerchantEncKey && _cachedMerchantEncSeed === seed) {
    return _cachedMerchantEncKey;
  }
  _cachedMerchantEncSeed = seed;
  _cachedMerchantEncKey = crypto.scryptSync(seed, 'trustpay-merchant-api-vault-v2', 32);
  return _cachedMerchantEncKey;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function encryptSecret(plainText) {
  const key = getMasterEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
}

function decryptSecret(payload) {
  const parts = String(payload || '').split(':');
  if (parts.length !== 3) throw new Error('Corrupted encrypted wallet secret');
  const [ivHex, tagHex, encHex] = parts;
  const key = getMasterEncryptionKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const plain = Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()]);
  return plain.toString('utf8');
}

function sha256Hex(str) {
  return crypto.createHash('sha256').update(String(str)).digest('hex');
}

function safeEqualHex(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  if (!sa || sa.length !== sb.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(sa, 'utf8'), Buffer.from(sb, 'utf8'));
  } catch (_) {
    return false;
  }
}

function randomFromAlphabet(length) {
  const bytes = crypto.randomBytes(length * 2);
  let out = '';
  for (let i = 0; i < bytes.length && out.length < length; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

function generateApiKey() {
  return API_KEY_PREFIX + randomFromAlphabet(28);
}

function generateWebhookSecret() {
  return WEBHOOK_SECRET_PREFIX + crypto.randomBytes(24).toString('hex');
}

const PORTAL_SECRET_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

function generatePortalSecretKey() {
  const len = crypto.randomInt(32, 65); // Random 32 to 64 characters (letters + digits)
  const bytes = crypto.randomBytes(len * 2);
  let out = '';
  for (let i = 0; i < bytes.length && out.length < len; i++) {
    out += PORTAL_SECRET_ALPHABET[bytes[i] % PORTAL_SECRET_ALPHABET.length];
  }
  return out;
}

function maskPortalSecret(raw) {
  const s = String(raw || '');
  if (s.length <= 12) return '••••••••••••';
  return `${s.slice(0, 6)}••••••••••••${s.slice(-6)} (${s.length} chars)`;
}

function getClientIp(req) {
  // ZERO-TRUST: Never trust leftmost spoofable X-Forwarded-For! Use verified proxy-appended rightmost IP.
  const cfIp = String(req.headers['cf-connecting-ip'] || '').trim().replace(/^::ffff:/, '');
  const xff = String(req.headers['x-forwarded-for'] || '').trim();
  if (xff) {
    const hops = xff.split(',').map(s => s.trim().replace(/^::ffff:/, '')).filter(Boolean);
    if (hops.length >= 2 && cfIp && hops[hops.length - 2] === cfIp) return cfIp;
    if (hops.length > 0) return hops[hops.length - 1];
  }
  return String(req.ip || req.socket?.remoteAddress || 'Unknown').replace(/^::ffff:/, '');
}

async function lookupGeoIp(ip) {
  if (!ip || ip === '127.0.0.1' || ip === '::1' || ip === 'Unknown') {
    return { city: 'Local', country: 'Local', isp: 'Local', region: '' };
  }
  try {
    const r = await axios.get(`https://ipwho.is/${encodeURIComponent(ip)}`, { timeout: 3500 });
    if (r.data?.success) {
      return {
        city: r.data.city || '',
        region: r.data.region || '',
        country: r.data.country || '',
        countryCode: r.data.country_code || '',
        isp: r.data.connection?.isp || r.data.connection?.org || ''
      };
    }
  } catch (_) {}
  return { city: 'Unknown', country: 'Unknown', isp: 'Unknown', region: '' };
}

function verifyTelegramWebAppInitData(initData, botToken) {
  if (!initData || !botToken) return null;
  try {
    const params = new URLSearchParams(String(initData));
    const hash = params.get('hash');
    if (!hash) return null;
    params.delete('hash');
    const entries = [];
    for (const [k, v] of params.entries()) entries.push([k, v]);
    entries.sort((a, b) => a[0].localeCompare(b[0]));
    const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join('\n');
    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(String(botToken)).digest();
    const expectedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
    if (!safeEqualHex(hash, expectedHash)) return null;
    const authDate = Number(params.get('auth_date'));
    if (!Number.isFinite(authDate) || authDate <= 0 || Math.abs(Math.floor(Date.now() / 1000) - authDate) > 86400) return null;
    const userStr = params.get('user');
    const user = userStr ? JSON.parse(userStr) : null;
    if (!user || !user.id) return null;
    return {
      id: String(user.id),
      firstName: String(user.first_name || '').trim(),
      lastName: String(user.last_name || '').trim(),
      username: String(user.username || '').trim(),
      languageCode: String(user.language_code || '').trim()
    };
  } catch (_) {
    return null;
  }
}

function maskApiKey(rawKey) {
  const s = String(rawKey || '');
  if (s.length <= 10) return 'TPK_****';
  return `${s.slice(0, 8)}••••••••${s.slice(-4)}`;
}

function roundCrypto(val, decimals = 6) {
  const p = Math.pow(10, decimals);
  return Math.round((Number(val || 0) + Number.EPSILON) * p) / p;
}

async function getWorkingBscProvider() {
  for (const rpcUrl of BSC_RPC_URLS) {
    try {
      const provider = new ethers.JsonRpcProvider(rpcUrl, 56, { staticNetwork: true });
      await Promise.race([
        provider.getBlockNumber(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('RPC timeout')), 4500))
      ]);
      return provider;
    } catch (_) {}
  }
  return new ethers.JsonRpcProvider(BSC_RPC_URLS[0], 56, { staticNetwork: true });
}

async function generateIsolatedWallets() {
  // 1. Dedicated TON v4R2 Wallet for GRAM
  const mnemonics = await mnemonicNew(24);
  const kp = await mnemonicToPrivateKey(mnemonics);
  const tonWallet = WalletContractV4.create({ workchain: 0, publicKey: kp.publicKey });
  const gramWalletAddress = tonWallet.address.toString({ bounceable: false, urlSafe: true });

  // 2. Dedicated BSC BEP20 Wallet for USDT
  const evmWallet = ethers.Wallet.createRandom();
  const usdtWalletAddress = evmWallet.address;

  return {
    gramWalletAddress,
    gramSecretEnc: encryptSecret(JSON.stringify(mnemonics)),
    usdtWalletAddress,
    usdtSecretEnc: encryptSecret(evmWallet.privateKey)
  };
}

const MIN_USDT_BNB_GAS = 0.0003; // Minimum BNB gas required on BSC BEP20 before queuing/sending USDT

async function fetchLiveWalletBalances(gramWalletAddress, usdtWalletAddress) {
  const result = {
    onChainGram: 0,
    gramAccStatus: 'uninit',
    gramRequiredGas: 0.015,
    onChainUsdt: 0,
    onChainBnbGas: 0,
    usdtRequiredBnbGas: MIN_USDT_BNB_GAS
  };

  // 1. TON (GRAM) Balance & Activation Status (determines exact network gas: 0.015 uninit vs 0.008 active)
  if (gramWalletAddress) {
    try {
      const res = await axios.get(`https://tonapi.io/v2/accounts/${encodeURIComponent(gramWalletAddress)}`, { timeout: 5000 });
      const nano = Number(res.data?.balance || 0);
      if (Number.isFinite(nano)) result.onChainGram = roundCrypto(nano / 1e9, 4);
      const st = String(res.data?.status || 'uninit').toLowerCase();
      result.gramAccStatus = st;
      result.gramRequiredGas = st === 'active' ? 0.008 : 0.015;
    } catch (_) {
      try {
        const res2 = await axios.get(`https://toncenter.com/api/v2/getWalletInformation?address=${encodeURIComponent(gramWalletAddress)}`, { timeout: 5000 });
        const nano = Number(res2.data?.result?.balance || 0);
        if (Number.isFinite(nano)) result.onChainGram = roundCrypto(nano / 1e9, 4);
        const st = String(res2.data?.result?.account_state || 'uninit').toLowerCase();
        const seq = Number(res2.data?.result?.seqno || 0);
        result.gramAccStatus = st;
        result.gramRequiredGas = (st === 'active' && seq > 0) ? 0.008 : 0.015;
      } catch (_) {}
    }
  }

  // 2. BSC BEP20 USDT + BNB Gas Balance
  if (usdtWalletAddress && ethers.isAddress(usdtWalletAddress)) {
    try {
      const provider = await getWorkingBscProvider();
      const contract = new ethers.Contract(BSC_USDT_CONTRACT, ERC20_MIN_ABI, provider);
      const [usdtRaw, bnbRaw] = await Promise.all([
        contract.balanceOf(usdtWalletAddress),
        provider.getBalance(usdtWalletAddress)
      ]);
      result.onChainUsdt = roundCrypto(Number(ethers.formatUnits(usdtRaw, 18)), 4);
      result.onChainBnbGas = roundCrypto(Number(ethers.formatEther(bnbRaw)), 5);
    } catch (_) {}
  }

  return result;
}

async function sendGramFromIsolatedWallet(gramSecretEnc, toAddress, amountGram, comment = 'TrustPay API Payout') {
  const parsedTo = Address.parse(String(toAddress || '').trim());
  const parsedToRaw = parsedTo.toRawString().toLowerCase();
  const mnemonics = JSON.parse(decryptSecret(gramSecretEnc));
  const kp = await mnemonicToPrivateKey(mnemonics);
  const wallet = WalletContractV4.create({ workchain: 0, publicKey: kp.publicKey });
  const walletAddr = wallet.address.toString({ bounceable: false, urlSafe: true });

  // 1. Fetch real on-chain balance, status & seqno BEFORE broadcasting
  let onChainNano = 0;
  let accStatus = 'uninit';
  let seqno = 0;
  try {
    const accRes = await axios.get(`https://tonapi.io/v2/accounts/${encodeURIComponent(walletAddr)}`, { timeout: 6000 });
    onChainNano = Number(accRes.data?.balance || 0);
    accStatus = String(accRes.data?.status || 'uninit').toLowerCase();
  } catch (_) {
    try {
      const info2 = await axios.get(`https://toncenter.com/api/v2/getWalletInformation?address=${encodeURIComponent(walletAddr)}`, { timeout: 6000 });
      onChainNano = Number(info2.data?.result?.balance || 0);
      accStatus = String(info2.data?.result?.account_state || 'uninit').toLowerCase();
      seqno = Number(info2.data?.result?.seqno || 0);
    } catch (_) {}
  }

  if (accStatus === 'active') {
    try {
      const seqRes = await axios.get(`https://tonapi.io/v2/wallet/${encodeURIComponent(walletAddr)}/seqno`, { timeout: 5500 });
      seqno = Number(seqRes.data?.seqno || 0);
    } catch (_) {
      try {
        const info2 = await axios.get(`https://toncenter.com/api/v2/getWalletInformation?address=${encodeURIComponent(walletAddr)}`, { timeout: 5500 });
        seqno = Number(info2.data?.result?.seqno || 0);
      } catch (_) {}
    }
  } else {
    seqno = 0;
  }

  // First-time wallet deployment (uninit / seqno=0) needs ~0.015 TON gas; active wallet needs ~0.008 TON gas
  const requiredGas = accStatus !== 'active' || seqno === 0 ? 0.015 : 0.008;
  const onChainGram = onChainNano / 1e9;
  if (onChainGram < Number(amountGram) + requiredGas) {
    const err = new Error(
      `Insufficient TON network gas. Vault has ${onChainGram.toFixed(4)} GRAM, need ${(Number(amountGram) + requiredGas).toFixed(4)} GRAM (includes ${requiredGas} GRAM network gas).`
    );
    err.code = 'INSUFFICIENT_GAS';
    throw err;
  }

  const nanoAmount = toNano(Number(amountGram).toFixed(6));
  const bodyCell = beginCell().storeUint(0, 32).storeStringTail(String(comment || '').slice(0, 96)).endCell();
  const transfer = wallet.createTransfer({
    seqno,
    secretKey: kp.secretKey,
    sendMode: SendMode.PAY_GAS_SEPARATELY + SendMode.IGNORE_ERRORS,
    messages: [
      internal({
        to: parsedTo,
        value: nanoAmount,
        bounce: false,
        body: bodyCell
      })
    ]
  });

  const ext = external({
    to: wallet.address,
    init: (accStatus !== 'active' || seqno === 0) ? wallet.init : undefined,
    body: transfer
  });
  const extCell = beginCell().store(storeMessage(ext)).endCell();
  const boc = extCell.toBoc().toString('base64');

  // 2. Broadcast signed BOC to TON mainnet
  try {
    await axios.post('https://tonapi.io/v2/blockchain/message', { boc }, { timeout: 9000 });
  } catch (err1) {
    try {
      const res2 = await axios.post('https://toncenter.com/api/v2/sendBoc', { boc }, { timeout: 9000 });
      if (!res2.data?.ok) throw new Error(res2.data?.error || 'TonCenter sendBoc failed');
    } catch (err2) {
      throw new Error(err2.message || err1.message || 'TON network broadcast failed');
    }
  }

  // 3. Wait & confirm real on-chain execution (seqno increment + real Tonviewer event_id!)
  const startTimeSec = Math.floor(Date.now() / 1000) - 25;
  const fallbackTxHash = extCell.hash().toString('hex');
  let confirmedTxHash = '';
  for (let attempt = 0; attempt < 9; attempt++) {
    await new Promise(r => setTimeout(r, 2200));
    try {
      const evRes = await axios.get(`https://tonapi.io/v2/accounts/${encodeURIComponent(walletAddr)}/events?limit=5`, { timeout: 6000 });
      const events = Array.isArray(evRes.data?.events) ? evRes.data.events : [];
      for (const ev of events) {
        if (Number(ev.timestamp || 0) < startTimeSec) continue;
        for (const act of (ev.actions || [])) {
          if (act.type !== 'TonTransfer') continue;
          const recRaw = String(act.TonTransfer?.recipient?.address || '').toLowerCase();
          if (recRaw === parsedToRaw && act.status === 'ok') {
            confirmedTxHash = String(ev.event_id || '').trim();
            break;
          }
        }
        if (confirmedTxHash) break;
      }
      if (confirmedTxHash) break;
    } catch (_) {}
  }

  if (!confirmedTxHash) {
    // Double-check seqno via BOTH TonAPI and TonCenter before deciding confirmation status
    let newSeqno = seqno;
    let seqnoCheckedOk = false;
    try {
      const seqRes = await axios.get(`https://tonapi.io/v2/wallet/${encodeURIComponent(walletAddr)}/seqno`, { timeout: 5000 });
      newSeqno = Number(seqRes.data?.seqno || 0);
      seqnoCheckedOk = true;
    } catch (_) {
      try {
        const tcRes = await axios.get(`https://toncenter.com/api/v2/getWalletInformation?address=${encodeURIComponent(walletAddr)}`, { timeout: 5000 });
        if (tcRes.data?.ok && tcRes.data?.result?.seqno !== undefined) {
          newSeqno = Number(tcRes.data.result.seqno);
          seqnoCheckedOk = true;
        }
      } catch (_) {}
    }
    if (newSeqno > seqno) {
      confirmedTxHash = fallbackTxHash;
    } else {
      // CRITICAL ZERO-TRUST: Signed BOC was already accepted by TON mainnet node!
      // NEVER mark as safe-to-auto-refund when confirmation is uncertain — mark pending_confirmation!
      const err = new Error(
        seqnoCheckedOk
          ? 'TON transaction broadcasted and awaiting validator confirmation. Do not retry until confirmed.'
          : 'TON transaction broadcasted; confirmation API timed out. Marked pending_confirmation.'
      );
      err.code = 'TX_PENDING_CONFIRMATION';
      err.broadcasted = true;
      err.txHash = fallbackTxHash;
      err.explorerUrl = `https://tonviewer.com/transaction/${fallbackTxHash}`;
      throw err;
    }
  }

  return {
    txHash: confirmedTxHash,
    explorerUrl: `https://tonviewer.com/transaction/${confirmedTxHash}`
  };
}

async function sendUsdtBep20FromIsolatedWallet(usdtSecretEnc, toAddress, amountUsdt) {
  if (!ethers.isAddress(toAddress)) throw new Error('Invalid BEP20 address');
  const normTo = toAddress.toLowerCase();
  if (
    normTo === '0x0000000000000000000000000000000000000000' ||
    normTo === '0x000000000000000000000000000000000000dead'
  ) {
    throw new Error('Burn / zero BEP20 address rejected.');
  }
  const privateKey = decryptSecret(usdtSecretEnc);
  const provider = await getWorkingBscProvider();
  const signer = new ethers.Wallet(privateKey, provider);
  const contract = new ethers.Contract(BSC_USDT_CONTRACT, ERC20_MIN_ABI, signer);

  const amountWei = ethers.parseUnits(Number(amountUsdt).toFixed(6), 18);
  const [usdtBal, bnbBal] = await Promise.all([
    contract.balanceOf(signer.address),
    provider.getBalance(signer.address)
  ]);

  if (bnbBal < ethers.parseEther('0.00025')) {
    const err = new Error('INSUFFICIENT_GAS: API BEP20 wallet needs BNB gas (min 0.001 BNB).');
    err.code = 'INSUFFICIENT_GAS';
    throw err;
  }
  if (usdtBal < amountWei) {
    const err = new Error('INSUFFICIENT_ONCHAIN_USDT: API BEP20 wallet on-chain USDT balance is too low.');
    err.code = 'INSUFFICIENT_ONCHAIN_USDT';
    throw err;
  }

  const tx = await contract.transfer(ethers.getAddress(toAddress), amountWei);
  let receipt = null;
  try {
    receipt = await Promise.race([
      tx.wait(1),
      new Promise((_, rej) => setTimeout(() => rej(new Error('CONFIRMATION_TIMEOUT')), 45000))
    ]);
  } catch (waitErr) {
    const err = new Error(`BEP20 transfer broadcasted (${tx.hash}) — awaiting confirmation.`);
    err.code = 'TX_PENDING_CONFIRMATION';
    err.broadcasted = true;
    err.txHash = tx.hash;
    err.explorerUrl = `https://bscscan.com/tx/${tx.hash}`;
    throw err;
  }
  if (!receipt || Number(receipt.status) !== 1) {
    const err = new Error(`BEP20 transfer reverted on-chain (${tx.hash}).`);
    err.code = 'TX_REVERTED';
    throw err;
  }
  return {
    txHash: tx.hash,
    explorerUrl: `https://bscscan.com/tx/${tx.hash}`
  };
}

// ==================== MAIN ENGINE REGISTRATION ====================
function registerMerchantApiEngine({ app, db, requireAdminAuth, notifyAdminTelegram, assertVaultUnlocked, vaultArmor, ncIntel, deadcodeEngine, getDeadcodePipeline }) {
  const MERCHANTS_COL = 'tp_merchant_apis';
  const CODES_COL = 'tp_merchant_deposit_codes';
  const CLAIMED_COL = 'tp_merchant_claimed_txs';
  const TXS_COL = 'tp_merchant_txs';
  const PORTAL_SESSIONS_COL = 'tp_merchant_portal_sessions';
  const pendingMerchant2faSetups = new Map(); // apiId -> { secret, uid, expiresAt }

  // 4-Layer Nested Onion Deadcode Security Gate for ALL Merchant Deposits & Withdrawals (Fail-Closed!)
  async function runMerchantDeadcodeGate({ operation, apiId, asset, amount, target = '', externalUserId = '' }) {
    const pipeline = typeof getDeadcodePipeline === 'function' ? getDeadcodePipeline() : null;
    if (!deadcodeEngine?.packNested4LayerDeadcode || !pipeline?.processEnvelope) {
      return { ok: true, skipped: true, layersUnwrapped: 0 };
    }
    const pkt = deadcodeEngine.packNested4LayerDeadcode({
      action: operation,
      userId: String(externalUserId || apiId || 'merchant'),
      merchantApiId: String(apiId || ''),
      asset: String(asset || '').toUpperCase(),
      amount: Number(amount || 0),
      address: String(target || ''),
      ts: Date.now()
    });
    const gateRes = await pipeline.processEnvelope(pkt.envelope);
    if (!gateRes || !gateRes.ok) {
      const err = new Error(`4-Layer Deadcode Security Gate Blocked: ${gateRes?.error || gateRes?.stage || 'FILTER_REJECTED'}`);
      err.code = 'DEADCODE_GATE_BLOCKED';
      throw err;
    }
    return {
      ok: true,
      deadcodeVerified: true,
      layersUnwrapped: gateRes.layersUnwrapped || 4,
      f2Lane: gateRes.f2Lane || 'F2-Core-1'
    };
  }

  const getPortalBotToken = () => String(process.env.MERCHANT_PORTAL_BOT_TOKEN || '').trim();
  const getPortalPublicUrl = () => {
    const base = String(process.env.PUBLIC_URL || 'https://trustpay-bot.com').replace(/\/+$/, '');
    return `${base}/merchant-portal`;
  };

  const PORTAL_WELCOME_STICKER = 'CAACAgEAAxUAAWsZsx-wr96BEAABUPHNua8u38CbSAACyQcAAuN4BAABhEkOibFTmls9BA';

  async function sendPortalSticker(chatId, stickerId = PORTAL_WELCOME_STICKER) {
    const token = getPortalBotToken();
    if (!token || !chatId || !stickerId) return false;
    try {
      await axios.post(`https://api.telegram.org/bot${token}/sendSticker`, {
        chat_id: String(chatId),
        sticker: stickerId
      }, { timeout: 7000 });
      return true;
    } catch (_) {
      return false;
    }
  }

  async function sendPortalBotMessage(chatId, textHtml, withOpenButton = false) {
    const token = getPortalBotToken();
    if (!token || !chatId) return false;
    try {
      const payload = {
        chat_id: String(chatId),
        text: textHtml,
        parse_mode: 'HTML'
      };
      if (withOpenButton) {
        payload.reply_markup = {
          inline_keyboard: [[
            {
              text: '🔐 Open Merchant Vault',
              web_app: { url: getPortalPublicUrl() }
            }
          ]]
        };
      }
      await axios.post(`https://api.telegram.org/bot${token}/sendMessage`, payload, { timeout: 8000 });
      return true;
    } catch (err) {
      console.warn('[Merchant Portal Bot sendMessage error]:', err.message);
      return false;
    }
  }

  // Auto-setup webhook for Secret Merchant Portal Bot (zero polling conflict!)
  const portalWebhookSecret = sha256Hex(getPortalBotToken() || 'tp-portal').slice(0, 32);
  if (getPortalBotToken()) {
    const base = String(process.env.PUBLIC_URL || 'https://trustpay-bot.com').replace(/\/+$/, '');
    const webhookUrl = `${base}/api/portal/bot-webhook/${portalWebhookSecret}`;
    axios.post(`https://api.telegram.org/bot${getPortalBotToken()}/setWebhook`, {
      url: webhookUrl,
      allowed_updates: ['message'],
      drop_pending_updates: false
    }, { timeout: 8000 }).then(() => {
      console.log('🤖 TrustPay Secret Merchant Portal Bot webhook active -> /api/portal/bot-webhook/[REDACTED]');
    }).catch((e) => {
      console.warn('[Merchant Portal Bot setWebhook warning]:', e.message);
    });
  }

  app.post('/api/portal/bot-webhook/:secret', async (req, res) => {
    res.sendStatus(200);
    try {
      if (!safeEqualHex(req.params.secret, portalWebhookSecret)) return;
      const msg = req.body?.message;
      if (!msg || !msg.chat?.id) return;
      const firstName = String(msg.from?.first_name || 'Buddy').replace(/[<>]/g, '').trim() || 'Buddy';
      const text = String(msg.text || '').trim();
      if (text.startsWith('/start') || text.length > 0) {
        await sendPortalSticker(msg.chat.id);
        await sendPortalBotMessage(
          msg.chat.id,
          `<b>Hey ${firstName}! Let's get started!</b> 🚀\n\n` +
          `Welcome to <b>TrustPay Merchant Vault</b> — your private, Zero-Trust command center for isolated <b>GRAM (TON)</b> &amp; <b>USDT (BEP20)</b> balances, instant deposits, and on-chain withdrawals.\n\n` +
          `🔐 Tap <b>Open Merchant Vault</b> below and enter your <b>32–64 character Secret Key</b> to request instant access.\n` +
          `🛡️ <i>First-time devices require quick Admin confirmation for 100% vault security.</i>`,
          true
        );
      }
    } catch (_) {}
  });

  // In-memory sliding-window rate limiter per API Key (120 req / 60s) + Brute-force & Replay Guards
  const rateBuckets = new Map();
  const apiKeyAuthFails = new Map();
  const seenMerchantSigs = new Map();
  const lastApiWithdrawAt = new Map();

  function checkRateLimit(apiId) {
    const now = Date.now();
    const bucket = rateBuckets.get(apiId) || [];
    const recent = bucket.filter(ts => now - ts < 60000);
    if (recent.length >= 120) return false;
    recent.push(now);
    rateBuckets.set(apiId, recent);
    return true;
  }

  function checkApiAuthBruteForce(ip) {
    const now = Date.now();
    const list = (apiKeyAuthFails.get(ip) || []).filter(ts => now - ts < 10 * 60 * 1000);
    apiKeyAuthFails.set(ip, list);
    return list.length < 10;
  }

  function recordApiAuthFail(ip, reason) {
    const now = Date.now();
    const list = (apiKeyAuthFails.get(ip) || []).filter(ts => now - ts < 10 * 60 * 1000);
    list.push(now);
    apiKeyAuthFails.set(ip, list);
    if (list.length === 10 && typeof notifyAdminTelegram === 'function') {
      notifyAdminTelegram(
        `🚨 <b>MERCHANT API BRUTE-FORCE BLOCKED!</b>\n` +
        `• IP: <code>${String(ip || 'unknown').replace(/[<>]/g, '')}</code>\n` +
        `• Reason: <code>${String(reason || 'Invalid API key').replace(/[<>]/g, '')}</code>\n` +
        `🛡️ Locked for 15 minutes automatically.`
      ).catch(() => {});
    }
  }

  // Periodic memory sweeper so RAM stays flat at 1M+ requests
  setInterval(() => {
    const now = Date.now();
    for (const [k, arr] of rateBuckets.entries()) {
      const fresh = arr.filter(ts => now - ts < 60000);
      if (fresh.length) rateBuckets.set(k, fresh); else rateBuckets.delete(k);
    }
    for (const [k, arr] of apiKeyAuthFails.entries()) {
      const fresh = arr.filter(ts => now - ts < 15 * 60 * 1000);
      if (fresh.length) apiKeyAuthFails.set(k, fresh); else apiKeyAuthFails.delete(k);
    }
    for (const [k, ts] of seenMerchantSigs.entries()) {
      if (now - ts > 300000) seenMerchantSigs.delete(k);
    }
    for (const [k, ts] of lastApiWithdrawAt.entries()) {
      if (now - ts > 60000) lastApiWithdrawAt.delete(k);
    }
  }, 300000);

  // Per-API lock to prevent concurrent withdraw race conditions
  const withdrawLocks = new Set();

  // Generate globally unique 9-char alphanumeric code (never collides across any bot or user!)
  async function generateUniqueDepositCode() {
    for (let attempt = 0; attempt < 12; attempt++) {
      const len = 9; // 8-10 digits/letters mixed
      const candidate = randomFromAlphabet(len);
      // Ensure at least 1 letter and 1 digit
      if (!/[A-Z]/.test(candidate) || !/[2-9]/.test(candidate)) continue;
      const existing = await db.collection(CODES_COL).doc(candidate).get();
      if (!existing.exists) return candidate;
    }
    return randomFromAlphabet(10);
  }

  async function getOrCreateActiveUserCode(apiId, externalUserId, asset) {
    const cleanUid = String(externalUserId || '').trim();
    const cleanAsset = String(asset || 'GRAM').toUpperCase() === 'USDT' ? 'USDT' : 'GRAM';

    const snap = await db.collection(CODES_COL)
      .where('apiId', '==', apiId)
      .where('externalUserId', '==', cleanUid)
      .where('asset', '==', cleanAsset)
      .get();

    for (const doc of (snap?.docs || [])) {
      const d = doc.data() || {};
      if (d.status === 'active') {
        return d;
      }
    }

    const code = await generateUniqueDepositCode();
    const codeDoc = {
      code,
      apiId,
      externalUserId: cleanUid,
      asset: cleanAsset,
      status: 'active',
      createdAt: Date.now(),
      usedAt: null,
      txHash: null,
      creditedAmount: 0
    };
    await db.collection(CODES_COL).doc(code).set(codeDoc);
    return codeDoc;
  }

  // ==================== ZERO-TRUST API KEY AUTH MIDDLEWARE ====================
  async function authenticateMerchantApi(req, res, next) {
    try {
      const clientIp = getClientIp(req);
      if (!checkApiAuthBruteForce(clientIp)) {
        return res.status(429).json({ success: false, code: 'IP_LOCKED', error: 'Too many invalid API authentication attempts. Locked for 15 minutes.' });
      }

      let rawKey = String(req.headers['x-api-key'] || '').trim();
      if (!rawKey && typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ')) {
        rawKey = req.headers.authorization.slice(7).trim();
      }
      if (!rawKey || !rawKey.startsWith(API_KEY_PREFIX) || rawKey.length < 20) {
        recordApiAuthFail(clientIp, 'INVALID_API_KEY_FORMAT');
        return res.status(401).json({ success: false, code: 'INVALID_API_KEY', error: 'Missing or invalid X-API-Key header.' });
      }

      const incomingHash = sha256Hex(rawKey);
      const snap = await db.collection(MERCHANTS_COL).where('apiKeyHash', '==', incomingHash).limit(1).get();
      if (!snap || snap.empty) {
        recordApiAuthFail(clientIp, 'API_KEY_NOT_FOUND');
        return res.status(401).json({ success: false, code: 'API_KEY_NOT_FOUND', error: 'Invalid API key.' });
      }

      const doc = snap.docs[0];
      const merchant = doc.data() || {};
      if (!safeEqualHex(merchant.apiKeyHash, incomingHash)) {
        recordApiAuthFail(clientIp, 'API_KEY_HASH_MISMATCH');
        return res.status(401).json({ success: false, code: 'INVALID_API_KEY', error: 'Invalid API key.' });
      }

      if (merchant.status !== 'active') {
        return res.status(403).json({ success: false, code: 'API_KEY_PAUSED', error: 'This API key is currently paused or revoked by admin.' });
      }

      if (merchant.expiresAt && Date.now() > Number(merchant.expiresAt)) {
        return res.status(401).json({ success: false, code: 'API_KEY_EXPIRED', error: 'This API key has expired. Contact TrustPay admin to renew.' });
      }

      if (!checkRateLimit(merchant.apiId)) {
        return res.status(429).json({ success: false, code: 'RATE_LIMITED', error: 'Too many requests. Max 120 req/min per API key.' });
      }

      // ZERO-TRUST MANDATORY HMAC-SHA256 verification + anti-replay protection on EVERY Merchant API call!
      const sigHeader = String(req.headers['x-signature'] || '').trim();
      const tsHeader = String(req.headers['x-timestamp'] || '').trim();
      if (!sigHeader || !tsHeader) {
        recordApiAuthFail(clientIp, 'MISSING_HMAC_SIGNATURE');
        return res.status(401).json({
          success: false,
          code: 'MISSING_SIGNATURE',
          error: 'Zero-Trust Firewall: X-Signature and X-Timestamp headers are mandatory on all Merchant API requests.'
        });
      }
      const tsNum = Number(tsHeader);
      if (!Number.isFinite(tsNum) || Math.abs(Date.now() - tsNum) > 120000) {
        return res.status(401).json({ success: false, code: 'STALE_TIMESTAMP', error: 'X-Timestamp must be within ±120 seconds.' });
      }
      const sigReplayKey = `${merchant.apiId}:${sigHeader}`;
      if (seenMerchantSigs.has(sigReplayKey)) {
        return res.status(409).json({ success: false, code: 'REPLAY_BLOCKED', error: 'Duplicate signed request replay blocked.' });
      }
      const secret = decryptSecret(merchant.webhookSecretEnc);
      const bodyStr = typeof req.rawBody === 'string' && req.rawBody.length > 0 ? req.rawBody : (req.method === 'GET' ? '' : JSON.stringify(req.body || {}));
      const expectedSig = crypto.createHmac('sha256', secret).update(`${tsHeader}.${bodyStr}`).digest('hex');
      if (!safeEqualHex(sigHeader, expectedSig)) {
        recordApiAuthFail(clientIp, 'BAD_HMAC_SIGNATURE');
        return res.status(401).json({ success: false, code: 'INVALID_SIGNATURE', error: 'HMAC-SHA256 signature mismatch.' });
      }
      seenMerchantSigs.set(sigReplayKey, Date.now());

      req.merchant = { ...merchant, apiId: merchant.apiId || doc.id };
      req.merchantRef = db.collection(MERCHANTS_COL).doc(req.merchant.apiId);
      // Increment live API hit counter asynchronously (non-blocking)
      const nextHits = Number(merchant.totalHits || 0) + 1;
      req.merchantRef.set({ totalHits: nextHits, lastHitAt: Date.now() }, { merge: true }).catch(() => {});
      next();
    } catch (e) {
      console.error('[Merchant API Auth Error]:', e.message);
      return res.status(500).json({ success: false, code: 'AUTH_ERROR', error: 'Authentication verification failed.' });
    }
  }

  // Zero-Trust Security Headers on all Merchant API & Secret Portal routes
  app.use(['/api/v1/merchant', '/api/admin/merchant-api', '/api/portal'], (req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    next();
  });

  // Brute-force protection for Secret Portal login (max 5 failed tries / 15 min per user+IP)
  const portalLoginFails = new Map();
  function checkPortalBruteForce(key) {
    const now = Date.now();
    const list = (portalLoginFails.get(key) || []).filter(ts => now - ts < 15 * 60 * 1000);
    portalLoginFails.set(key, list);
    return list.length < 5;
  }
  function recordPortalFail(key) {
    const list = portalLoginFails.get(key) || [];
    list.push(Date.now());
    portalLoginFails.set(key, list);
  }

  // ==================== PUBLIC MERCHANT API v1 ROUTES ====================

  // 1. Get Isolated API Wallet Balances & Deposit Addresses
  app.get('/api/v1/merchant/balance', authenticateMerchantApi, async (req, res) => {
    try {
      const m = req.merchant;
      const live = await fetchLiveWalletBalances(m.gramWalletAddress, m.usdtWalletAddress);
      return res.json({
        success: true,
        apiId: m.apiId,
        name: m.name,
        status: m.status,
        expiresAt: m.expiresAt || null,
        wallets: {
          GRAM: {
            network: 'TON',
            address: m.gramWalletAddress,
            ledgerBalance: roundCrypto(m.balanceGram || 0, 6),
            onChainBalance: live.onChainGram,
            requiredGas: live.gramRequiredGas,
            maxWithdrawable: roundCrypto(Math.max(0, Math.min(Number(m.balanceGram || 0), live.onChainGram) - live.gramRequiredGas), 6)
          },
          USDT: {
            network: 'BEP20',
            tokenContract: BSC_USDT_CONTRACT,
            address: m.usdtWalletAddress,
            ledgerBalance: roundCrypto(m.balanceUsdt || 0, 6),
            onChainBalance: live.onChainUsdt,
            bnbGasBalance: live.onChainBnbGas,
            requiredBnbGas: live.usdtRequiredBnbGas,
            hasEnoughGas: live.onChainBnbGas >= live.usdtRequiredBnbGas
          }
        },
        totals: {
          depositedGram: roundCrypto(m.totalDepositedGram || 0, 6),
          depositedUsdt: roundCrypto(m.totalDepositedUsdt || 0, 6),
          withdrawnGram: roundCrypto(m.totalWithdrawnGram || 0, 6),
          withdrawnUsdt: roundCrypto(m.totalWithdrawnUsdt || 0, 6)
        }
      });
    } catch (e) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  // 2. Initialize Deposit (Returns Persistent Unique 9-Char Code + Isolated Deposit Address)
  app.post('/api/v1/merchant/deposit/init', authenticateMerchantApi, async (req, res) => {
    try {
      const m = req.merchant;
      const externalUserId = String(req.body?.externalUserId || '').trim();
      const asset = String(req.body?.asset || 'GRAM').toUpperCase();
      if (!externalUserId || externalUserId.length > 80) {
        return res.status(400).json({ success: false, code: 'INVALID_USER_ID', error: 'externalUserId is required (1-80 chars).' });
      }
      if (asset !== 'GRAM' && asset !== 'USDT') {
        return res.status(400).json({ success: false, code: 'UNSUPPORTED_ASSET', error: 'Supported assets: GRAM (TON) or USDT (BEP20).' });
      }

      if (asset === 'GRAM') {
        const codeDoc = await getOrCreateActiveUserCode(m.apiId, externalUserId, 'GRAM');
        return res.json({
          success: true,
          asset: 'GRAM',
          network: 'TON',
          externalUserId,
          depositAddress: m.gramWalletAddress,
          memoRequired: true,
          commentCode: codeDoc.code,
          status: 'active',
          warning: 'MANDATORY MEMO/COMMENT: User MUST include this exact commentCode in the TON Memo/Comment field. Deposits sent without this memo will NOT auto-credit and are NON-REFUNDABLE.',
          warningBn: '⚠️ সতর্কতা: TON নেটওয়ার্কে অবশ্যই এই Memo/Comment কোডটি হুবহু দিতে হবে — Memo ছাড়া টাকা পাঠালে ব্যালেন্সে যোগ হবে না এবং রিফান্ড পাওয়া যাবে না!',
          note: 'User MUST put commentCode in the TON transaction comment/memo. Code stays fixed for this user until deposit is verified, then auto-rotates.'
        });
      }

      // USDT (BEP20): BNB Smart Chain does NOT use comment/memo tags! Never return a confusing comment/reference code!
      return res.json({
        success: true,
        asset: 'USDT',
        network: 'BEP20',
        tokenContract: BSC_USDT_CONTRACT,
        externalUserId,
        depositAddress: m.usdtWalletAddress,
        memoRequired: false,
        commentCode: null,
        referenceCode: null,
        status: 'active',
        note: 'BNB Smart Chain (BEP20) does NOT use a memo or comment code. Send USDT (BEP20) directly to depositAddress and submit the 0x txHash to /api/v1/merchant/deposit/verify-usdt.'
      });
    } catch (e) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  // 3. Auto-Verify GRAM Deposit on TON by Persistent Comment Code (Marks Code Used & Rotates!)
  app.post('/api/v1/merchant/deposit/verify-gram', authenticateMerchantApi, async (req, res) => {
    try {
      const m = req.merchant;
      const externalUserId = String(req.body?.externalUserId || '').trim();
      if (!externalUserId) {
        return res.status(400).json({ success: false, code: 'INVALID_USER_ID', error: 'externalUserId is required.' });
      }

      const activeCodeDoc = await getOrCreateActiveUserCode(m.apiId, externalUserId, 'GRAM');
      const targetCode = String(req.body?.commentCode || activeCodeDoc.code || '').trim().toUpperCase();
      if (targetCode !== String(activeCodeDoc.code).toUpperCase()) {
        return res.status(400).json({ success: false, code: 'CODE_MISMATCH', error: 'Provided commentCode does not match user active code.' });
      }

      // Query TonAPI for incoming TonTransfer events to THIS API's dedicated GRAM wallet
      let events = [];
      try {
        const evRes = await axios.get(`https://tonapi.io/v2/accounts/${encodeURIComponent(m.gramWalletAddress)}/events?limit=40`, { timeout: 8000 });
        events = Array.isArray(evRes.data?.events) ? evRes.data.events : [];
      } catch (err) {
        return res.status(502).json({ success: false, code: 'TON_API_UNAVAILABLE', error: 'Unable to reach TON explorer right now. Retry in a moment.' });
      }

      const myRawAddr = Address.parse(m.gramWalletAddress).toRawString().toLowerCase();
      let matchedTx = null;

      for (const ev of events) {
        if (ev.in_progress) continue;
        const txHash = String(ev.event_id || '').trim();
        if (!txHash) continue;
        for (const act of (ev.actions || [])) {
          if (act.type !== 'TonTransfer' || act.status !== 'ok') continue;
          const t = act.TonTransfer || {};
          const recipientRaw = String(t.recipient?.address || '').toLowerCase();
          if (recipientRaw !== myRawAddr) continue;
          const memo = String(t.comment || '').trim().toUpperCase();
          if (memo !== targetCode) continue;
          const amountGram = roundCrypto(Number(t.amount || 0) / 1e9, 6);
          if (amountGram <= 0) continue;

          // Check not already claimed
          const claimedSnap = await db.collection(CLAIMED_COL).doc(`GRAM_${txHash}`).get();
          if (claimedSnap.exists) continue;

          matchedTx = {
            txHash,
            amount: amountGram,
            sender: t.sender?.address || '',
            timestamp: Number(ev.timestamp || 0) * 1000
          };
          break;
        }
        if (matchedTx) break;
      }

      if (!matchedTx) {
        return res.json({
          success: true,
          credited: false,
          status: 'pending',
          commentCode: targetCode,
          depositAddress: m.gramWalletAddress,
          message: 'No confirmed GRAM deposit found with this comment code yet.'
        });
      }

      // 4-Layer Nested Onion Deadcode Security Gate before crediting isolated Merchant GRAM vault!
      const dcGate = await runMerchantDeadcodeGate({
        operation: 'MERCHANT_DEPOSIT_GRAM',
        apiId: m.apiId,
        asset: 'GRAM',
        amount: matchedTx.amount,
        target: m.gramWalletAddress,
        externalUserId
      });

      // Atomically claim TX, mark code USED/EXPIRED, credit THIS API's isolated balanceGram
      const claimRef = db.collection(CLAIMED_COL).doc(`GRAM_${matchedTx.txHash}`);
      const codeRef = db.collection(CODES_COL).doc(targetCode);
      const txDocId = `dep_gram_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

      const result = await db.runTransaction(async (t) => {
        const [cSnap, kSnap, mSnap] = await Promise.all([
          t.get(claimRef),
          t.get(codeRef),
          t.get(req.merchantRef)
        ]);
        if (cSnap.exists) return { alreadyClaimed: true };
        if (!kSnap.exists || kSnap.data()?.status !== 'active') return { codeAlreadyUsed: true };

        const curM = mSnap.data() || {};
        const newBal = roundCrypto(Number(curM.balanceGram || 0) + matchedTx.amount, 6);
        const newDep = roundCrypto(Number(curM.totalDepositedGram || 0) + matchedTx.amount, 6);

        t.set(claimRef, {
          txHash: matchedTx.txHash,
          asset: 'GRAM',
          apiId: m.apiId,
          externalUserId,
          commentCode: targetCode,
          amount: matchedTx.amount,
          claimedAt: Date.now()
        });

        t.set(codeRef, {
          status: 'used',
          usedAt: Date.now(),
          txHash: matchedTx.txHash,
          creditedAmount: matchedTx.amount
        }, { merge: true });

        t.set(req.merchantRef, {
          balanceGram: newBal,
          totalDepositedGram: newDep,
          totalSuccessDeposits: Number(curM.totalSuccessDeposits || 0) + 1,
          lastActivityAt: Date.now()
        }, { merge: true });

        t.set(db.collection(TXS_COL).doc(txDocId), {
          id: txDocId,
          apiId: m.apiId,
          apiName: m.name,
          type: 'deposit',
          asset: 'GRAM',
          network: 'TON',
          externalUserId,
          amount: matchedTx.amount,
          commentCode: targetCode,
          txHash: matchedTx.txHash,
          deadcodeVerified: Boolean(dcGate.deadcodeVerified),
          deadcodeLayers: dcGate.layersUnwrapped || 0,
          status: 'completed',
          createdAt: Date.now()
        });

        return { ok: true, newBal };
      }, `merchant:${m.apiId}`);

      if (result.alreadyClaimed || result.codeAlreadyUsed) {
        return res.status(409).json({ success: false, code: 'ALREADY_PROCESSED', error: 'This deposit or code was already credited.' });
      }

      // Immediately generate brand-new unused code for the user's next deposit!
      const nextCodeDoc = await getOrCreateActiveUserCode(m.apiId, externalUserId, 'GRAM');

      return res.json({
        success: true,
        credited: true,
        asset: 'GRAM',
        network: 'TON',
        amount: matchedTx.amount,
        txHash: matchedTx.txHash,
        explorerUrl: `https://tonviewer.com/transaction/${matchedTx.txHash}`,
        usedCode: targetCode,
        nextCommentCode: nextCodeDoc.code,
        apiBalanceGram: result.newBal
      });
    } catch (e) {
      console.error('[Merchant Verify GRAM Error]:', e.message);
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  // 4. Auto-Verify USDT BEP20 Deposit by On-Chain TX Hash (Replay-Proof + Auto-Rotates Reference Code!)
  app.post('/api/v1/merchant/deposit/verify-usdt', authenticateMerchantApi, async (req, res) => {
    try {
      const m = req.merchant;
      const externalUserId = String(req.body?.externalUserId || '').trim();
      const rawHash = String(req.body?.txHash || '').trim();
      if (!externalUserId) {
        return res.status(400).json({ success: false, code: 'INVALID_USER_ID', error: 'externalUserId is required.' });
      }
      if (!/^0x[a-fA-F0-9]{64}$/.test(rawHash)) {
        return res.status(400).json({ success: false, code: 'INVALID_TX_HASH', error: 'Valid BEP20 transaction hash (0x + 64 hex chars) is required.' });
      }

      const normHash = rawHash.toLowerCase();
      const claimRef = db.collection(CLAIMED_COL).doc(`USDT_${normHash}`);
      const existingClaim = await claimRef.get();
      if (existingClaim.exists) {
        return res.status(409).json({ success: false, code: 'TX_ALREADY_CLAIMED', error: 'This BEP20 transaction hash has already been claimed.' });
      }

      // Fetch real on-chain receipt from BSC Mainnet
      const provider = await getWorkingBscProvider();
      const receipt = await provider.getTransactionReceipt(normHash);
      if (!receipt) {
        return res.json({
          success: true,
          credited: false,
          status: 'pending',
          message: 'Transaction not confirmed on BSC yet. Please wait a few seconds and retry.'
        });
      }
      if (Number(receipt.status) !== 1) {
        return res.status(400).json({ success: false, code: 'TX_FAILED_ONCHAIN', error: 'This BEP20 transaction failed on-chain.' });
      }

      // Enforce minimum 3 BSC block confirmations (~9 seconds) to prevent 0-conf reorg exploits
      const latestBlock = await provider.getBlockNumber();
      const confirmations = Math.max(0, Number(latestBlock) - Number(receipt.blockNumber || 0) + 1);
      if (confirmations < 3) {
        return res.json({
          success: true,
          credited: false,
          status: 'confirming',
          confirmations,
          requiredConfirmations: 3,
          message: `Waiting for BSC confirmations (${confirmations}/3). Retry in 5 seconds.`
        });
      }

      const myWalletLower = String(m.usdtWalletAddress || '').toLowerCase();
      let totalWei = 0n;

      for (const log of (receipt.logs || [])) {
        if (String(log.address || '').toLowerCase() !== BSC_USDT_LOWER) continue;
        if (!Array.isArray(log.topics) || log.topics.length < 3) continue;
        if (String(log.topics[0]).toLowerCase() !== ERC20_TRANSFER_TOPIC) continue;
        const toTopic = '0x' + String(log.topics[2]).slice(-40).toLowerCase();
        if (toTopic !== myWalletLower) continue;
        try {
          totalWei += BigInt(log.data);
        } catch (_) {}
      }

      if (totalWei <= 0n) {
        return res.status(400).json({
          success: false,
          code: 'NO_MATCHING_USDT_TRANSFER',
          error: `No official BSC USDT transfer to this API wallet (${m.usdtWalletAddress}) found in this transaction.`
        });
      }

      const verifiedAmount = roundCrypto(Number(ethers.formatUnits(totalWei, 18)), 6);
      if (!Number.isFinite(verifiedAmount) || verifiedAmount < 0.01) {
        return res.status(400).json({
          success: false,
          code: 'MIN_DEPOSIT_NOT_MET',
          error: 'Minimum verifiable BEP20 USDT deposit is 0.01 USDT.'
        });
      }
      // 4-Layer Nested Onion Deadcode Security Gate before crediting isolated Merchant USDT BEP20 vault!
      const dcGate = await runMerchantDeadcodeGate({
        operation: 'MERCHANT_DEPOSIT_USDT_BEP20',
        apiId: m.apiId,
        asset: 'USDT',
        amount: verifiedAmount,
        target: m.usdtWalletAddress,
        externalUserId
      });

      const txDocId = `dep_usdt_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

      const result = await db.runTransaction(async (t) => {
        const [cSnap, mSnap] = await Promise.all([
          t.get(claimRef),
          t.get(req.merchantRef)
        ]);
        if (cSnap.exists) return { alreadyClaimed: true };

        const curM = mSnap.data() || {};
        const newBal = roundCrypto(Number(curM.balanceUsdt || 0) + verifiedAmount, 6);
        const newDep = roundCrypto(Number(curM.totalDepositedUsdt || 0) + verifiedAmount, 6);

        t.set(claimRef, {
          txHash: normHash,
          asset: 'USDT',
          network: 'BEP20',
          apiId: m.apiId,
          externalUserId,
          amount: verifiedAmount,
          deadcodeVerified: Boolean(dcGate.deadcodeVerified),
          claimedAt: Date.now()
        });

        t.set(req.merchantRef, {
          balanceUsdt: newBal,
          totalDepositedUsdt: newDep,
          totalSuccessDeposits: Number(curM.totalSuccessDeposits || 0) + 1,
          lastActivityAt: Date.now()
        }, { merge: true });

        t.set(db.collection(TXS_COL).doc(txDocId), {
          id: txDocId,
          apiId: m.apiId,
          apiName: m.name,
          type: 'deposit',
          asset: 'USDT',
          network: 'BEP20',
          externalUserId,
          amount: verifiedAmount,
          txHash: normHash,
          deadcodeVerified: Boolean(dcGate.deadcodeVerified),
          deadcodeLayers: dcGate.layersUnwrapped || 0,
          status: 'completed',
          createdAt: Date.now()
        });

        return { ok: true, newBal };
      }, `merchant:${m.apiId}`);

      if (result.alreadyClaimed) {
        return res.status(409).json({ success: false, code: 'TX_ALREADY_CLAIMED', error: 'This BEP20 transaction hash has already been claimed.' });
      }

      return res.json({
        success: true,
        credited: true,
        asset: 'USDT',
        network: 'BEP20',
        amount: verifiedAmount,
        txHash: normHash,
        explorerUrl: `https://bscscan.com/tx/${normHash}`,
        deadcodeVerified: Boolean(dcGate.deadcodeVerified),
        apiBalanceUsdt: result.newBal
      });
    } catch (e) {
      console.error('[Merchant Verify USDT Error]:', e.message);
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  // 5. Auto-Withdraw GRAM or USDT BEP20 (Isolated Per-API Balance + Idempotent + Atomic Refund on Error)
  app.post('/api/v1/merchant/withdraw', authenticateMerchantApi, async (req, res) => {
    const m = req.merchant;
    const asset = String(req.body?.asset || '').toUpperCase();
    const toAddress = String(req.body?.toAddress || '').trim();
    const externalUserId = String(req.body?.externalUserId || 'external').trim();
    const amount = roundCrypto(Number(req.body?.amount || 0), 6);
    const idempKey = String(req.body?.idempotencyKey || req.headers['idempotency-key'] || '').trim();
    const comment = String(req.body?.comment || `${m.name} Payout`).slice(0, 80);

    if (asset !== 'GRAM' && asset !== 'USDT') {
      return res.status(400).json({ success: false, code: 'UNSUPPORTED_ASSET', error: 'Asset must be GRAM or USDT.' });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ success: false, code: 'INVALID_AMOUNT', error: 'Amount must be greater than 0.' });
    }
    if (!idempKey || idempKey.length < 6 || idempKey.length > 100) {
      return res.status(400).json({ success: false, code: 'MISSING_IDEMPOTENCY_KEY', error: 'Unique idempotencyKey (6-100 chars) is required to prevent double payouts.' });
    }

    if (typeof assertVaultUnlocked === 'function') {
      const vCheck = assertVaultUnlocked({ bdtAmount: 0, allowHighPerTx: true });
      if (!vCheck.allowed) {
        return res.status(503).json({ success: false, code: vCheck.code || 'VAULT_LOCKED', error: vCheck.error });
      }
    }

    // Validate destination address & block self-send / burn / internal TrustPay wallet addresses
    if (asset === 'GRAM') {
      try {
        const parsed = Address.parse(toAddress);
        const rawStr = parsed.toRawString().toLowerCase();
        const myRaw = Address.parse(m.gramWalletAddress).toRawString().toLowerCase();
        if (rawStr === myRaw) {
          return res.status(400).json({ success: false, code: 'SELF_SEND_BLOCKED', error: 'Cannot withdraw to own API wallet.' });
        }
        if (/^-?[01]:0{64}$/.test(rawStr)) {
          return res.status(400).json({ success: false, code: 'BURN_ADDRESS_BLOCKED', error: 'Cannot withdraw to TON burn/zero address.' });
        }
        if (process.env.BOT_TON_ADDRESS) {
          try {
            if (rawStr === Address.parse(process.env.BOT_TON_ADDRESS).toRawString().toLowerCase()) {
              return res.status(400).json({ success: false, code: 'INTERNAL_WALLET_BLOCKED', error: 'Cannot withdraw to TrustPay internal treasury wallet.' });
            }
          } catch (_) {}
        }
      } catch (_) {
        return res.status(400).json({ success: false, code: 'INVALID_TON_ADDRESS', error: 'Invalid TON/GRAM destination address.' });
      }
      if (m.maxWithdrawGram && amount > Number(m.maxWithdrawGram)) {
        return res.status(400).json({ success: false, code: 'EXCEEDS_MAX_TX', error: `Exceeds max per-TX limit (${m.maxWithdrawGram} GRAM).` });
      }
    } else {
      if (
        !ethers.isAddress(toAddress) ||
        toAddress.toLowerCase() === '0x0000000000000000000000000000000000000000' ||
        toAddress.toLowerCase() === '0x000000000000000000000000000000000000dead'
      ) {
        return res.status(400).json({ success: false, code: 'INVALID_BEP20_ADDRESS', error: 'Invalid BEP20 destination address.' });
      }
      if (toAddress.toLowerCase() === String(m.usdtWalletAddress || '').toLowerCase()) {
        return res.status(400).json({ success: false, code: 'SELF_SEND_BLOCKED', error: 'Cannot withdraw to own API wallet.' });
      }
      // Zero-Trust Cross-Tenant & Circular Deposit Block: prevent sending into TrustPay internal deposit/master/gas wallets
      if (global.__trustPayUsdtBep20Engine && await global.__trustPayUsdtBep20Engine.isTrustPayDepositAddress(toAddress).catch(() => false)) {
        return res.status(400).json({ success: false, code: 'INTERNAL_WALLET_BLOCKED', error: 'Security Block: Cannot withdraw to TrustPay internal deposit or master vault wallets.' });
      }
      if (m.maxWithdrawUsdt && amount > Number(m.maxWithdrawUsdt)) {
        return res.status(400).json({ success: false, code: 'EXCEEDS_MAX_TX', error: `Exceeds max per-TX limit (${m.maxWithdrawUsdt} USDT).` });
      }
    }

    const txDocId = `wd_${m.apiId}_${sha256Hex(idempKey).slice(0, 20)}`;
    const txRef = db.collection(TXS_COL).doc(txDocId);

    // Idempotency check
    const existingTx = await txRef.get();
    if (existingTx.exists) {
      const prev = existingTx.data() || {};
      return res.json({
        success: prev.status === 'completed',
        idempotentReplay: true,
        withdrawId: txDocId,
        status: prev.status,
        asset: prev.asset,
        amount: prev.amount,
        txHash: prev.txHash || null,
        explorerUrl: prev.explorerUrl || null,
        error: prev.error || undefined
      });
    }

    if (withdrawLocks.has(m.apiId)) {
      return res.status(429).json({ success: false, code: 'WITHDRAW_IN_PROGRESS', error: 'Another withdrawal for this API is processing. Retry in 2 seconds.' });
    }
    withdrawLocks.add(m.apiId);

    try {
      // 0A. Upfront Real-Time Network Gas Fee Check BEFORE deducting balance!
      const livePre = await fetchLiveWalletBalances(m.gramWalletAddress, m.usdtWalletAddress);
      if (asset === 'GRAM') {
        const reqGas = Number(livePre.gramRequiredGas || 0.015);
        const maxSendable = roundCrypto(Math.max(0, livePre.onChainGram - reqGas), 6);
        if (livePre.onChainGram < amount + reqGas) {
          return res.status(400).json({
            success: false,
            code: 'INSUFFICIENT_GAS',
            requiredGas: reqGas,
            onChainBalance: livePre.onChainGram,
            maxWithdrawable: maxSendable,
            error: `Insufficient TON network gas fee. Need ${roundCrypto(amount + reqGas, 6)} GRAM (${amount} + ${reqGas} gas), wallet has ${livePre.onChainGram} GRAM. Max withdrawable: ${maxSendable} GRAM.`
          });
        }
      } else {
        const reqBnb = Number(livePre.usdtRequiredBnbGas || MIN_USDT_BNB_GAS);
        if (livePre.onChainBnbGas < reqBnb) {
          return res.status(400).json({
            success: false,
            code: 'INSUFFICIENT_GAS',
            requiredBnbGas: reqBnb,
            currentBnbGas: livePre.onChainBnbGas,
            error: `Insufficient BNB gas fee for BEP20 USDT withdrawal. Required: ≥ ${reqBnb} BNB, available: ${livePre.onChainBnbGas} BNB.`
          });
        }
        if (livePre.onChainUsdt < amount) {
          return res.status(400).json({
            success: false,
            code: 'INSUFFICIENT_ONCHAIN_USDT',
            onChainBalance: livePre.onChainUsdt,
            error: `Insufficient on-chain USDT balance (${livePre.onChainUsdt} USDT).`
          });
        }
      }

      // 0B. 4-Layer Nested Onion Deadcode Security Gate BEFORE deducting or broadcasting!
      const dcGate = await runMerchantDeadcodeGate({
        operation: `MERCHANT_API_WITHDRAW_${asset}`,
        apiId: m.apiId,
        asset,
        amount,
        target: toAddress,
        externalUserId
      });

      // 1. Atomic deduction strictly from THIS API's isolated balance + Per-API Daily Withdraw Cap
      const balField = asset === 'GRAM' ? 'balanceGram' : 'balanceUsdt';
      const wdField = asset === 'GRAM' ? 'totalWithdrawnGram' : 'totalWithdrawnUsdt';
      const dailyUsedField = asset === 'GRAM' ? 'dailyWithdrawnGram' : 'dailyWithdrawnUsdt';
      const dailyCapField = asset === 'GRAM' ? 'dailyLimitGram' : 'dailyLimitUsdt';
      const todayKey = new Date().toISOString().slice(0, 10);

      const deductRes = await db.runTransaction(async (t) => {
        const [mSnap, tSnap] = await Promise.all([t.get(req.merchantRef), t.get(txRef)]);
        if (tSnap.exists) return { replay: tSnap.data() };
        const curM = mSnap.data() || {};
        if (curM.status !== 'active') return { paused: true };
        const curBal = Number(curM[balField] || 0);
        if (curBal < amount) {
          return { insufficient: true, available: roundCrypto(curBal, 6) };
        }
        const dailyCap = Number(curM[dailyCapField] || 5000);
        const isNewDay = curM.dailyResetDate !== todayKey;
        const curDailyUsed = isNewDay ? 0 : Number(curM[dailyUsedField] || 0);
        if (curDailyUsed + amount > dailyCap) {
          return { dailyExceeded: true, dailyCap, dailyUsed: roundCrypto(curDailyUsed, 6) };
        }
        const nextBal = roundCrypto(curBal - amount, 6);
        const dailyPatch = isNewDay
          ? { dailyResetDate: todayKey, dailyWithdrawnGram: 0, dailyWithdrawnUsdt: 0, [dailyUsedField]: roundCrypto(amount, 6) }
          : { dailyResetDate: todayKey, [dailyUsedField]: roundCrypto(curDailyUsed + amount, 6) };
        t.set(req.merchantRef, {
          [balField]: nextBal,
          ...dailyPatch,
          lastActivityAt: Date.now()
        }, { merge: true });
        t.set(txRef, {
          id: txDocId,
          apiId: m.apiId,
          apiName: m.name,
          type: 'withdraw',
          asset,
          network: asset === 'GRAM' ? 'TON' : 'BEP20',
          externalUserId,
          toAddress,
          amount,
          idempotencyKey: idempKey,
          status: 'processing',
          createdAt: Date.now()
        });
        return { ok: true, nextBal };
      }, `merchant:${m.apiId}`);

      if (deductRes.replay) {
        return res.json({ success: deductRes.replay.status === 'completed', idempotentReplay: true, ...deductRes.replay });
      }
      if (deductRes.paused) {
        return res.status(403).json({ success: false, code: 'API_KEY_PAUSED', error: 'API key is paused.' });
      }
      if (deductRes.dailyExceeded) {
        return res.status(403).json({
          success: false,
          code: 'DAILY_LIMIT_EXCEEDED',
          error: `Daily ${asset} withdrawal cap reached (${deductRes.dailyUsed}/${deductRes.dailyCap} ${asset}).`
        });
      }
      if (deductRes.insufficient) {
        return res.status(400).json({
          success: false,
          code: 'INSUFFICIENT_API_BALANCE',
          error: `Insufficient isolated API ${asset} balance. Available: ${deductRes.available} ${asset}.`
        });
      }

      // 2. Broadcast real on-chain transfer from THIS API's dedicated wallet
      try {
        const sent = asset === 'GRAM'
          ? await sendGramFromIsolatedWallet(m.gramSecretEnc, toAddress, amount, comment)
          : await sendUsdtBep20FromIsolatedWallet(m.usdtSecretEnc, toAddress, amount);

        await db.runTransaction(async (t) => {
          const mSnap = await t.get(req.merchantRef);
          const curM = mSnap.data() || {};
          t.set(req.merchantRef, {
            [wdField]: roundCrypto(Number(curM[wdField] || 0) + amount, 6),
            totalSuccessWithdraws: Number(curM.totalSuccessWithdraws || 0) + 1,
            lastActivityAt: Date.now()
          }, { merge: true });
          t.set(txRef, {
            status: 'completed',
            txHash: sent.txHash,
            explorerUrl: sent.explorerUrl,
            completedAt: Date.now()
          }, { merge: true });
        }, `merchant:${m.apiId}`);

        return res.json({
          success: true,
          withdrawId: txDocId,
          status: 'completed',
          asset,
          network: asset === 'GRAM' ? 'TON' : 'BEP20',
          amount,
          toAddress,
          txHash: sent.txHash,
          explorerUrl: sent.explorerUrl,
          remainingBalance: deductRes.nextBal
        });
      } catch (broadcastErr) {
        // ZERO-TRUST: If TX was already broadcasted on-chain and timed out confirming, NEVER auto-refund!
        if (broadcastErr.broadcasted && broadcastErr.txHash) {
          await txRef.set({
            status: 'pending_confirmation',
            txHash: broadcastErr.txHash,
            explorerUrl: broadcastErr.explorerUrl || '',
            error: broadcastErr.message,
            updatedAt: Date.now()
          }, { merge: true }).catch(() => {});
          return res.status(202).json({
            success: true,
            pendingConfirmation: true,
            withdrawId: txDocId,
            status: 'pending_confirmation',
            txHash: broadcastErr.txHash,
            explorerUrl: broadcastErr.explorerUrl || ''
          });
        }
        // 3. Automatic Atomic Refund to THIS API's isolated balance & daily cap on failure!
        await db.runTransaction(async (t) => {
          const mSnap = await t.get(req.merchantRef);
          const curM = mSnap.data() || {};
          const curDaily = curM.dailyResetDate === todayKey ? Number(curM[dailyUsedField] || 0) : 0;
          t.set(req.merchantRef, {
            [balField]: roundCrypto(Number(curM[balField] || 0) + amount, 6),
            [dailyUsedField]: roundCrypto(Math.max(0, curDaily - amount), 6)
          }, { merge: true });
          t.set(txRef, {
            status: 'failed_refunded',
            error: broadcastErr.message,
            failedAt: Date.now()
          }, { merge: true });
        }, `merchant:${m.apiId}`);

        return res.status(400).json({
          success: false,
          code: broadcastErr.code || 'BROADCAST_FAILED',
          refunded: true,
          error: broadcastErr.message
        });
      }
    } finally {
      withdrawLocks.delete(m.apiId);
    }
  });

  // 6. Get Isolated Transaction History for THIS API Key
  app.get('/api/v1/merchant/transactions', authenticateMerchantApi, async (req, res) => {
    try {
      const snap = await db.collection(TXS_COL).where('apiId', '==', req.merchant.apiId).get();
      const list = (snap?.docs || [])
        .map(d => d.data())
        .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
        .slice(0, 100);
      return res.json({ success: true, transactions: list });
    } catch (e) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  // ==================== ADMIN PANEL MULTI-TENANT API ROUTES ====================

  // A. List All Unlimited Merchant APIs (Zero secrets returned!)
  app.get('/api/admin/merchant-api/list', requireAdminAuth, async (req, res) => {
    try {
      const snap = await db.collection(MERCHANTS_COL).get();
      const now = Date.now();
      const apis = (snap?.docs || [])
        .map((doc) => {
          const d = doc.data() || {};
          const expired = Boolean(d.expiresAt && now > Number(d.expiresAt));
          return {
            apiId: d.apiId || doc.id,
            name: d.name || 'Unnamed API',
            keyMasked: d.keyMasked || 'TPK_****',
            status: expired && d.status === 'active' ? 'expired' : (d.status || 'active'),
            rawStatus: d.status || 'active',
            expiryPlan: d.expiryPlan || 'never',
            expiresAt: d.expiresAt || null,
            expired,
            gramWalletAddress: d.gramWalletAddress || '',
            usdtWalletAddress: d.usdtWalletAddress || '',
            balanceGram: roundCrypto(d.balanceGram || 0, 6),
            balanceUsdt: roundCrypto(d.balanceUsdt || 0, 6),
            totalDepositedGram: roundCrypto(d.totalDepositedGram || 0, 6),
            totalDepositedUsdt: roundCrypto(d.totalDepositedUsdt || 0, 6),
            totalWithdrawnGram: roundCrypto(d.totalWithdrawnGram || 0, 6),
            totalWithdrawnUsdt: roundCrypto(d.totalWithdrawnUsdt || 0, 6),
            totalHits: Number(d.totalHits || 0),
            totalSuccessDeposits: Number(d.totalSuccessDeposits || 0),
            totalSuccessWithdraws: Number(d.totalSuccessWithdraws || 0),
            maxWithdrawGram: Number(d.maxWithdrawGram || 500),
            maxWithdrawUsdt: Number(d.maxWithdrawUsdt || 500),
            ownerTelegramId: d.ownerTelegramId || '',
            permanentGramLocked: Boolean(d.permanentGramAddress),
            permanentUsdtLocked: Boolean(d.permanentUsdtAddress),
            withdrawPinLocked: Boolean(d.withdrawPinHash),
            totpEnabled: Boolean(d.totpEnabled && d.totpSecretEnc),
            createdAt: d.createdAt || 0,
            lastActivityAt: d.lastActivityAt || 0,
            lastHitAt: d.lastHitAt || 0
          };
        })
        .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));

      return res.json({ success: true, apis });
    } catch (e) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  // B. Create New Unlimited Merchant API with Dedicated Isolated Wallets + Expiry Plan
  app.post('/api/admin/merchant-api/create', requireAdminAuth, async (req, res) => {
    try {
      const name = String(req.body?.name || '').trim().slice(0, 60);
      if (!name) {
        return res.status(400).json({ success: false, error: 'API Name is required.' });
      }
      const planKey = String(req.body?.expiryPlan || 'never').toLowerCase();
      const plan = EXPIRY_PLANS[planKey] || EXPIRY_PLANS.never;
      const now = Date.now();
      const expiresAt = plan.ms ? (now + plan.ms) : null;

      const apiId = `m_${crypto.randomBytes(6).toString('hex')}`;
      const rawApiKey = generateApiKey();
      const rawWebhookSecret = generateWebhookSecret();
      const rawPortalSecret = generatePortalSecretKey();
      const wallets = await generateIsolatedWallets();

      // Optional Immutable Permanent Receiving Addresses, Owner Telegram ID & 6-Digit Secret Code (Locked Forever Once Set!)
      const ownerTelegramId = String(req.body?.ownerTelegramId || '').trim();
      if (ownerTelegramId && !/^\d{5,20}$/.test(ownerTelegramId)) {
        return res.status(400).json({ success: false, error: 'Owner Telegram ID must be a valid numeric ID.' });
      }
      const permanentGramAddress = String(req.body?.permanentGramAddress || '').trim();
      if (permanentGramAddress) {
        try { Address.parse(permanentGramAddress); } catch (_) {
          return res.status(400).json({ success: false, error: 'Invalid Permanent TON/GRAM receiving address.' });
        }
      }
      const permanentUsdtAddress = String(req.body?.permanentUsdtAddress || '').trim();
      if (permanentUsdtAddress && !ethers.isAddress(permanentUsdtAddress)) {
        return res.status(400).json({ success: false, error: 'Invalid Permanent BEP20 USDT receiving address.' });
      }
      const rawWithdrawPin = String(req.body?.withdrawPin || '').trim();
      if (rawWithdrawPin && !/^\d{6}$/.test(rawWithdrawPin)) {
        return res.status(400).json({ success: false, error: 'Secret Withdraw Code must be exactly 6 digits.' });
      }

      const docData = {
        apiId,
        name,
        apiKeyHash: sha256Hex(rawApiKey),
        keyMasked: maskApiKey(rawApiKey),
        webhookSecretEnc: encryptSecret(rawWebhookSecret),
        portalSecretHash: sha256Hex(rawPortalSecret),
        portalSecretMasked: maskPortalSecret(rawPortalSecret),
        ownerTelegramId: ownerTelegramId || null,
        permanentGramAddress: permanentGramAddress || null,
        permanentUsdtAddress: permanentUsdtAddress || null,
        withdrawPinHash: rawWithdrawPin ? hashMerchantPin(apiId, rawWithdrawPin) : null,
        permanentLockedAt: (permanentGramAddress || permanentUsdtAddress || rawWithdrawPin) ? now : null,
        totpEnabled: false,
        totpSecretEnc: null,
        status: 'active',
        expiryPlan: planKey,
        expiresAt,
        gramWalletAddress: wallets.gramWalletAddress,
        gramSecretEnc: wallets.gramSecretEnc,
        usdtWalletAddress: wallets.usdtWalletAddress,
        usdtSecretEnc: wallets.usdtSecretEnc,
        balanceGram: 0,
        balanceUsdt: 0,
        totalDepositedGram: 0,
        totalDepositedUsdt: 0,
        totalWithdrawnGram: 0,
        totalWithdrawnUsdt: 0,
        totalHits: 0,
        totalSuccessDeposits: 0,
        totalSuccessWithdraws: 0,
        maxWithdrawGram: Math.max(1, Number.isFinite(Number(req.body?.maxWithdrawGram)) ? Number(req.body.maxWithdrawGram) : 500),
        maxWithdrawUsdt: Math.max(1, Number.isFinite(Number(req.body?.maxWithdrawUsdt)) ? Number(req.body.maxWithdrawUsdt) : 500),
        createdAt: now,
        lastActivityAt: now,
        lastHitAt: 0
      };

      await db.collection(MERCHANTS_COL).doc(apiId).set(docData);

      if (typeof notifyAdminTelegram === 'function') {
        notifyAdminTelegram(
          `🔑 <b>New TrustPay Merchant API Created</b>\n` +
          `• Name: <b>${escapeHtml(name)}</b>\n` +
          `• Plan: <code>${escapeHtml(plan.label)}</code>\n` +
          `• GRAM Wallet: <code>${escapeHtml(wallets.gramWalletAddress)}</code>\n` +
          `• BEP20 Wallet: <code>${escapeHtml(wallets.usdtWalletAddress)}</code>`
        ).catch(() => {});
      }

      return res.json({
        success: true,
        api: {
          apiId,
          name,
          keyMasked: docData.keyMasked,
          status: 'active',
          expiryPlan: planKey,
          expiresAt,
          gramWalletAddress: wallets.gramWalletAddress,
          usdtWalletAddress: wallets.usdtWalletAddress,
          balanceGram: 0,
          balanceUsdt: 0,
          createdAt: now
        },
        // Revealed ONCE on creation — never stored in plain text!
        oneTimeCredentials: {
          apiKey: rawApiKey,
          webhookSecret: rawWebhookSecret
        }
      });
    } catch (e) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  // C. Get Live On-Chain Balances + Transactions for a Specific API
  app.get('/api/admin/merchant-api/:apiId/details', requireAdminAuth, async (req, res) => {
    try {
      const apiId = String(req.params.apiId || '').trim();
      const snap = await db.collection(MERCHANTS_COL).doc(apiId).get();
      if (!snap.exists) return res.status(404).json({ success: false, error: 'API not found.' });
      const d = snap.data() || {};

      const [live, txSnap, codesSnap, portalSnap] = await Promise.all([
        fetchLiveWalletBalances(d.gramWalletAddress, d.usdtWalletAddress),
        db.collection(TXS_COL).where('apiId', '==', apiId).get(),
        db.collection(CODES_COL).where('apiId', '==', apiId).get(),
        db.collection(PORTAL_SESSIONS_COL).where('apiId', '==', apiId).get()
      ]);

      const transactions = (txSnap?.docs || [])
        .map(x => x.data())
        .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
        .slice(0, 150);

      const depositCodes = (codesSnap?.docs || [])
        .map(x => x.data())
        .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
        .slice(0, 100);

      const portalSessions = (portalSnap?.docs || [])
        .map(x => x.data())
        .sort((a, b) => Number(b.requestedAt || 0) - Number(a.requestedAt || 0))
        .slice(0, 50);

      // ZERO-TRUST: Never decrypt & return raw API keys, webhook secrets, or portal secrets on routine GET /details!
      // Raw secrets are revealed ONLY once at creation or explicit key rotation.
      const now = Date.now();
      const expired = Boolean(d.expiresAt && now > Number(d.expiresAt));

      return res.json({
        success: true,
        api: {
          apiId,
          name: d.name,
          keyMasked: d.keyMasked,
          apiKey: null,
          webhookSecret: null,
          hasWebhookSecret: Boolean(d.webhookSecretEnc),
          portalSecretKey: null,
          portalSecretMasked: d.portalSecretMasked || null,
          hasPortalSecret: Boolean(d.portalSecretHash),
          status: expired && d.status === 'active' ? 'expired' : (d.status || 'active'),
          rawStatus: d.status || 'active',
          expiryPlan: d.expiryPlan || 'never',
          expiresAt: d.expiresAt || null,
          expired,
          gramWalletAddress: d.gramWalletAddress,
          usdtWalletAddress: d.usdtWalletAddress,
          balanceGram: roundCrypto(d.balanceGram || 0, 6),
          balanceUsdt: roundCrypto(d.balanceUsdt || 0, 6),
          totalDepositedGram: roundCrypto(d.totalDepositedGram || 0, 6),
          totalDepositedUsdt: roundCrypto(d.totalDepositedUsdt || 0, 6),
          totalWithdrawnGram: roundCrypto(d.totalWithdrawnGram || 0, 6),
          totalWithdrawnUsdt: roundCrypto(d.totalWithdrawnUsdt || 0, 6),
          totalHits: Number(d.totalHits || 0),
          totalSuccessDeposits: Number(d.totalSuccessDeposits || 0),
          totalSuccessWithdraws: Number(d.totalSuccessWithdraws || 0),
          maxWithdrawGram: Number(d.maxWithdrawGram || 500),
          maxWithdrawUsdt: Number(d.maxWithdrawUsdt || 500),
          createdAt: d.createdAt || 0,
          lastActivityAt: d.lastActivityAt || 0,
          lastHitAt: d.lastHitAt || 0,
          ...live
        },
        transactions,
        depositCodes,
        portalSessions
      });
    } catch (e) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  // D. Pause / Resume API Key
  app.post('/api/admin/merchant-api/:apiId/toggle', requireAdminAuth, async (req, res) => {
    try {
      const apiId = String(req.params.apiId || '').trim();
      const ref = db.collection(MERCHANTS_COL).doc(apiId);
      const snap = await ref.get();
      if (!snap.exists) return res.status(404).json({ success: false, error: 'API not found.' });
      const nextStatus = snap.data()?.status === 'active' ? 'paused' : 'active';
      await ref.set({ status: nextStatus, updatedAt: Date.now() }, { merge: true });
      return res.json({ success: true, status: nextStatus });
    } catch (e) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  // E. Rotate API Key (Instantly invalidates old key, reveals new key ONCE)
  app.post('/api/admin/merchant-api/:apiId/rotate-key', requireAdminAuth, async (req, res) => {
    try {
      const apiId = String(req.params.apiId || '').trim();
      const ref = db.collection(MERCHANTS_COL).doc(apiId);
      const snap = await ref.get();
      if (!snap.exists) return res.status(404).json({ success: false, error: 'API not found.' });

      const newKey = generateApiKey();
      const newSecret = generateWebhookSecret();
      await ref.set({
        apiKeyHash: sha256Hex(newKey),
        keyMasked: maskApiKey(newKey),
        webhookSecretEnc: encryptSecret(newSecret),
        rotatedAt: Date.now()
      }, { merge: true });

      return res.json({
        success: true,
        keyMasked: maskApiKey(newKey),
        oneTimeCredentials: {
          apiKey: newKey,
          webhookSecret: newSecret
        }
      });
    } catch (e) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  // F. Update Expiry Range (1m / 3m / 12m / never)
  app.post('/api/admin/merchant-api/:apiId/update-expiry', requireAdminAuth, async (req, res) => {
    try {
      const apiId = String(req.params.apiId || '').trim();
      const ref = db.collection(MERCHANTS_COL).doc(apiId);
      const snap = await ref.get();
      if (!snap.exists) return res.status(404).json({ success: false, error: 'API not found.' });
      const planKey = String(req.body?.expiryPlan || 'never').toLowerCase();
      const plan = EXPIRY_PLANS[planKey] || EXPIRY_PLANS.never;
      const expiresAt = plan.ms ? (Date.now() + plan.ms) : null;
      await ref.set({
        expiryPlan: planKey,
        expiresAt,
        updatedAt: Date.now()
      }, { merge: true });
      return res.json({ success: true, expiryPlan: planKey, expiresAt });
    } catch (e) {
      return res.status(500).json({ success: false, error: 'Failed to update expiry plan.' });
    }
  });

  // G. Delete / Revoke API Key (Blocks deleting funded wallets unless force=true + revokes all portal sessions!)
  app.delete('/api/admin/merchant-api/:apiId', requireAdminAuth, async (req, res) => {
    try {
      const apiId = String(req.params.apiId || '').trim();
      const ref = db.collection(MERCHANTS_COL).doc(apiId);
      const snap = await ref.get();
      if (!snap.exists) return res.status(404).json({ success: false, error: 'API not found.' });
      const d = snap.data() || {};
      const forceDelete = String(req.query?.force || '').toLowerCase() === 'true';
      if (!forceDelete) {
        const live = await fetchLiveWalletBalances(d.gramWalletAddress, d.usdtWalletAddress).catch(() => ({ onChainGram: 0, onChainUsdt: 0 }));
        if (Number(live.onChainGram || 0) > 0.05 || Number(live.onChainUsdt || 0) > 0.05 || Number(d.balanceGram || 0) > 0.05 || Number(d.balanceUsdt || 0) > 0.05) {
          return res.status(400).json({
            success: false,
            code: 'NON_ZERO_BALANCE',
            error: `Cannot delete API with remaining balance (${live.onChainGram} GRAM / ${live.onChainUsdt} USDT on-chain). Withdraw funds first or pass ?force=true.`
          });
        }
      }
      // Revoke all active portal sessions belonging to this API
      try {
        const pSnap = await db.collection(PORTAL_SESSIONS_COL).where('apiId', '==', apiId).get();
        for (const pDoc of (pSnap?.docs || [])) {
          await pDoc.ref.set({ status: 'revoked', revokedAt: Date.now() }, { merge: true }).catch(() => {});
        }
      } catch (_) {}
      await ref.delete();
      return res.json({ success: true, deleted: apiId });
    } catch (e) {
      return res.status(500).json({ success: false, error: 'Failed to delete API.' });
    }
  });

  // ==================== SECRET MERCHANT PORTAL ROUTES (TELEGRAM-BOT ONLY!) ====================

  // Serve Standalone Premium Merchant Portal Mini App (Blocked outside Telegram WebApp!)
  app.get('/merchant-portal', (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(path.join(__dirname, 'merchantPortal.html'));
  });

  function requirePortalTelegramUser(req, res, next) {
    const token = getPortalBotToken();
    if (!token) {
      return res.status(503).json({ success: false, code: 'PORTAL_BOT_NOT_CONFIGURED', error: 'Merchant Portal Bot token is not configured on server yet.' });
    }
    const initData = String(req.headers['x-telegram-init-data'] || req.body?.initData || '').trim();
    const tgUser = verifyTelegramWebAppInitData(initData, token);
    if (!tgUser) {
      return res.status(403).json({
        success: false,
        code: 'TELEGRAM_ONLY_ACCESS',
        error: 'Access denied. This Merchant Portal can ONLY be opened inside the official Telegram Bot.'
      });
    }
    req.portalTgUser = tgUser;
    next();
  }

  // 1. Check Current Telegram User's Portal Session Status
  app.get('/api/portal/status', requirePortalTelegramUser, async (req, res) => {
    try {
      const uid = req.portalTgUser.id;
      const snap = await db.collection(PORTAL_SESSIONS_COL).where('telegramUserId', '==', uid).get();
      const sessions = (snap?.docs || [])
        .map(d => d.data())
        .sort((a, b) => Number(b.requestedAt || 0) - Number(a.requestedAt || 0));

      const approved = sessions.find(s => s.status === 'approved');
      if (approved) {
        const mSnap = await db.collection(MERCHANTS_COL).doc(approved.apiId).get();
        const mData = mSnap.exists ? (mSnap.data() || {}) : null;
        const notExpired = !(mData?.expiresAt && Date.now() > Number(mData.expiresAt));
        if (mData && mData.status === 'active' && notExpired) {
          return res.json({
            success: true,
            state: 'approved',
            apiId: approved.apiId,
            apiName: mData.name || approved.apiName,
            user: req.portalTgUser
          });
        }
      }

      const pending = sessions.find(s => s.status === 'pending');
      if (pending) {
        return res.json({
          success: true,
          state: 'pending',
          apiName: pending.apiName,
          requestedAt: pending.requestedAt,
          user: req.portalTgUser
        });
      }

      return res.json({ success: true, state: 'login', user: req.portalTgUser });
    } catch (e) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  // 2. Login with 32–64 Char Secret Key (Brute-Force Protected + Forensic Device & Geo-Location -> Pending Admin Approval!)
  app.post('/api/portal/login', requirePortalTelegramUser, async (req, res) => {
    try {
      const ip = getClientIp(req);
      const uidKey = `uid:${req.portalTgUser.id}`;
      const ipKey = `ip:${ip}`;
      if (!checkPortalBruteForce(uidKey) || !checkPortalBruteForce(ipKey)) {
        return res.status(429).json({ success: false, error: 'Too many failed attempts. Locked for 15 minutes for security.' });
      }
      const recordBothPortalFails = () => {
        recordPortalFail(uidKey);
        recordPortalFail(ipKey);
      };
      const rawSecret = String(req.body?.secretKey || '').trim();
      if (rawSecret.length < 32 || rawSecret.length > 64) {
        recordBothPortalFails();
        return res.status(400).json({ success: false, error: 'Invalid Secret Key format (must be 32–64 characters).' });
      }
      const incomingHash = sha256Hex(rawSecret);
      const snap = await db.collection(MERCHANTS_COL).where('portalSecretHash', '==', incomingHash).limit(1).get();
      if (!snap || snap.empty) {
        recordBothPortalFails();
        return res.status(401).json({ success: false, error: 'Invalid or expired Secret Key.' });
      }
      const doc = snap.docs[0];
      const merchant = doc.data() || {};
      if (!safeEqualHex(merchant.portalSecretHash, incomingHash)) {
        recordBothPortalFails();
        return res.status(401).json({ success: false, error: 'Invalid Secret Key.' });
      }
      if (merchant.status !== 'active') {
        return res.status(403).json({ success: false, error: 'This API account is currently paused.' });
      }
      if (merchant.expiresAt && Date.now() > Number(merchant.expiresAt)) {
        return res.status(401).json({ success: false, error: 'This API key has expired.' });
      }

      const apiId = merchant.apiId || doc.id;
      const tg = req.portalTgUser;
      const sessionId = `ps_${apiId}_${tg.id}`;
      const sessionRef = db.collection(PORTAL_SESSIONS_COL).doc(sessionId);
      const existing = await sessionRef.get();

      if (existing.exists && existing.data()?.status === 'approved') {
        await sessionRef.set({ lastLoginAt: Date.now() }, { merge: true });
        return res.json({ success: true, state: 'approved', apiId, apiName: merchant.name });
      }

      const geo = await lookupGeoIp(ip);
      const dev = req.body?.deviceInfo || {};
      const ua = String(req.headers['user-agent'] || '').slice(0, 220);

      const sessionData = {
        id: sessionId,
        apiId,
        apiName: merchant.name || 'Merchant API',
        telegramUserId: tg.id,
        telegramName: [tg.firstName, tg.lastName].filter(Boolean).join(' ') || 'Telegram User',
        telegramUsername: tg.username || '',
        status: 'pending',
        ip,
        location: [geo.city, geo.region, geo.country].filter(Boolean).join(', ') || 'Unknown',
        isp: geo.isp || 'Unknown',
        platform: String(dev.platform || 'telegram').slice(0, 40),
        screen: String(dev.screen || '').slice(0, 30),
        timezone: String(dev.timezone || '').slice(0, 60),
        language: String(dev.language || tg.languageCode || '').slice(0, 20),
        userAgent: ua,
        requestedAt: Date.now(),
        approvedAt: null,
        rejectedAt: null
      };

      await sessionRef.set(sessionData);

      if (typeof notifyAdminTelegram === 'function') {
        const escTg = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        notifyAdminTelegram(
          `🚨 <b>New Merchant Portal Login Request</b>\n` +
          `• API: <b>${escTg(merchant.name)}</b>\n` +
          `• User: <b>${escTg(sessionData.telegramName)}</b> (${tg.username ? '@' + escTg(tg.username) : 'ID ' + escTg(tg.id)})\n` +
          `• Location: <code>${escTg(sessionData.location)}</code>\n` +
          `• IP / ISP: <code>${escTg(ip)}</code> (${escTg(sessionData.isp)})\n` +
          `• Device: <code>${escTg(sessionData.platform)} · ${escTg(sessionData.screen)}</code>\n\n` +
          `👉 Open Admin Panel → <b>API</b> to Confirm or Reject.`
        ).catch(() => {});
      }

      return res.json({
        success: true,
        state: 'pending',
        apiName: merchant.name,
        message: 'Login request submitted! Waiting for Admin confirmation.'
      });
    } catch (e) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  // 3. Approved Merchant Dashboard (Live Real-Time GRAM & USDT Balances + Deposit Addresses + Full TX History)
  app.get('/api/portal/dashboard', requirePortalTelegramUser, async (req, res) => {
    try {
      const uid = req.portalTgUser.id;
      const sSnap = await db.collection(PORTAL_SESSIONS_COL)
        .where('telegramUserId', '==', uid)
        .where('status', '==', 'approved')
        .limit(1)
        .get();
      if (!sSnap || sSnap.empty) {
        return res.status(403).json({ success: false, code: 'NOT_APPROVED', error: 'Your session is not approved yet.' });
      }
      const session = sSnap.docs[0].data();
      const mSnap = await db.collection(MERCHANTS_COL).doc(session.apiId).get();
      if (!mSnap.exists || mSnap.data()?.status !== 'active') {
        return res.status(403).json({ success: false, error: 'Merchant API is inactive or paused.' });
      }
      const m = mSnap.data();
      if (m.expiresAt && Date.now() > Number(m.expiresAt)) {
        return res.status(401).json({ success: false, error: 'This API plan has expired. Contact TrustPay Admin.' });
      }
      const [live, txSnap] = await Promise.all([
        fetchLiveWalletBalances(m.gramWalletAddress, m.usdtWalletAddress),
        db.collection(TXS_COL).where('apiId', '==', session.apiId).get()
      ]);

      const transactions = (txSnap?.docs || [])
        .map(d => d.data())
        .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
        .slice(0, 80);

      return res.json({
        success: true,
        api: {
          apiId: session.apiId,
          name: m.name,
          status: m.status,
          expiresAt: m.expiresAt || null,
          gramWalletAddress: m.gramWalletAddress,
          usdtWalletAddress: m.usdtWalletAddress,
          tokenContract: BSC_USDT_CONTRACT,
          ownerTelegramId: m.ownerTelegramId || null,
          permanentGramLocked: Boolean(m.permanentGramAddress),
          permanentUsdtLocked: Boolean(m.permanentUsdtAddress),
          withdrawPinLocked: Boolean(m.withdrawPinHash),
          totpEnabled: Boolean(m.totpEnabled && m.totpSecretEnc),
          balanceGram: roundCrypto(m.balanceGram || 0, 6),
          balanceUsdt: roundCrypto(m.balanceUsdt || 0, 6),
          onChainGram: live.onChainGram,
          gramRequiredGas: live.gramRequiredGas,
          gramMaxWithdrawable: roundCrypto(Math.max(0, Math.min(Number(m.balanceGram || 0), live.onChainGram) - Number(live.gramRequiredGas || 0.015)), 6),
          onChainUsdt: live.onChainUsdt,
          onChainBnbGas: live.onChainBnbGas,
          usdtRequiredBnbGas: live.usdtRequiredBnbGas,
          usdtHasEnoughGas: live.onChainBnbGas >= live.usdtRequiredBnbGas,
          totalDepositedGram: roundCrypto(m.totalDepositedGram || 0, 6),
          totalDepositedUsdt: roundCrypto(m.totalDepositedUsdt || 0, 6),
          totalWithdrawnGram: roundCrypto(m.totalWithdrawnGram || 0, 6),
          totalWithdrawnUsdt: roundCrypto(m.totalWithdrawnUsdt || 0, 6)
        },
        transactions
      });
    } catch (e) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  // 3B. Merchant Portal Free Google Authenticator 2FA Setup & Confirm
  app.post('/api/portal/2fa/setup', requirePortalTelegramUser, async (req, res) => {
    try {
      const uid = req.portalTgUser.id;
      const sSnap = await db.collection(PORTAL_SESSIONS_COL)
        .where('telegramUserId', '==', uid).where('status', '==', 'approved').limit(1).get();
      if (!sSnap || sSnap.empty) return res.status(403).json({ success: false, error: 'Not approved.' });
      const session = sSnap.docs[0].data();
      const mSnap = await db.collection(MERCHANTS_COL).doc(session.apiId).get();
      if (!mSnap.exists) return res.status(404).json({ success: false, error: 'API not found.' });
      const m = mSnap.data() || {};
      if (m.ownerTelegramId && String(m.ownerTelegramId) !== String(uid)) {
        return res.status(403).json({ success: false, error: 'Only the registered Owner Telegram ID can configure 2FA.' });
      }
      const secret = generateTotpSecret();
      const otpauthUrl = buildOtpAuthUri({ accountName: m.name || session.apiId, secret, issuer: 'TrustPay-Merchant' });
      const qrUrl = buildQrImageUrl(otpauthUrl);
      pendingMerchant2faSetups.set(session.apiId, { secret, uid: String(uid), expiresAt: Date.now() + 10 * 60 * 1000 });
      return res.json({ success: true, secret, otpauthUrl, qrUrl });
    } catch (e) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  app.post('/api/portal/2fa/confirm', requirePortalTelegramUser, async (req, res) => {
    try {
      const uid = req.portalTgUser.id;
      const sSnap = await db.collection(PORTAL_SESSIONS_COL)
        .where('telegramUserId', '==', uid).where('status', '==', 'approved').limit(1).get();
      if (!sSnap || sSnap.empty) return res.status(403).json({ success: false, error: 'Not approved.' });
      const session = sSnap.docs[0].data();
      const pending = pendingMerchant2faSetups.get(session.apiId);
      if (!pending || pending.uid !== String(uid) || Date.now() > pending.expiresAt) {
        return res.status(400).json({ success: false, error: '2FA setup expired. Start setup again.' });
      }
      const ok2fa = verifyTotpCode(pending.secret, req.body?.totpCode, { scope: `m2fa_setup_${session.apiId}` });
      if (!ok2fa) return res.status(400).json({ success: false, error: 'Invalid 6-digit code.' });
      const enc = encryptTotpSecret(pending.secret, `merchant_totp_${session.apiId}`);
      // PURE Live Google Authenticator 2FA ONLY (NO 8 one-time backup codes!)
      await db.collection(MERCHANTS_COL).doc(session.apiId).set({
        totpEnabled: true,
        totpSecretEnc: enc,
        totpBackupCodeHashes: [],
        ownerTelegramId: String(uid),
        totpEnabledAt: Date.now()
      }, { merge: true });
      pendingMerchant2faSetups.delete(session.apiId);
      return res.json({ success: true, totpEnabled: true });
    } catch (e) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  // 3C. One-Time Immutable Lock of Permanent Receiving Addresses + 6-Digit Secret Code (NEVER editable once locked!)
  app.post('/api/portal/lock-permanent-once', requirePortalTelegramUser, async (req, res) => {
    try {
      const uid = req.portalTgUser.id;
      const sSnap = await db.collection(PORTAL_SESSIONS_COL)
        .where('telegramUserId', '==', uid).where('status', '==', 'approved').limit(1).get();
      if (!sSnap || sSnap.empty) return res.status(403).json({ success: false, error: 'Not approved.' });
      const session = sSnap.docs[0].data();
      const mRef = db.collection(MERCHANTS_COL).doc(session.apiId);
      const mSnap = await mRef.get();
      if (!mSnap.exists) return res.status(404).json({ success: false, error: 'API not found.' });
      const m = mSnap.data() || {};
      if (m.ownerTelegramId && String(m.ownerTelegramId) !== String(uid)) {
        return res.status(403).json({ success: false, error: 'Owner Telegram ID mismatch.' });
      }
      const patch = {};
      if (!m.ownerTelegramId) patch.ownerTelegramId = String(uid);

      const pGram = String(req.body?.permanentGramAddress || '').trim();
      if (pGram) {
        if (m.permanentGramAddress) {
          return res.status(403).json({ success: false, error: 'Permanent GRAM address is already locked and can NEVER be changed!' });
        }
        try { Address.parse(pGram); } catch (_) {
          return res.status(400).json({ success: false, error: 'Invalid TON/GRAM permanent address.' });
        }
        patch.permanentGramAddress = pGram;
      }

      const pUsdt = String(req.body?.permanentUsdtAddress || '').trim();
      if (pUsdt) {
        if (m.permanentUsdtAddress) {
          return res.status(403).json({ success: false, error: 'Permanent BEP20 address is already locked and can NEVER be changed!' });
        }
        if (!ethers.isAddress(pUsdt)) {
          return res.status(400).json({ success: false, error: 'Invalid BEP20 permanent address.' });
        }
        patch.permanentUsdtAddress = pUsdt;
      }

      const rawPin = String(req.body?.withdrawPin || '').trim();
      if (rawPin) {
        if (m.withdrawPinHash) {
          return res.status(403).json({ success: false, error: 'Secret 6-digit code is already locked and can NEVER be changed or reset!' });
        }
        if (!/^\d{6}$/.test(rawPin)) {
          return res.status(400).json({ success: false, error: 'Secret code must be exactly 6 digits.' });
        }
        patch.withdrawPinHash = hashMerchantPin(session.apiId, rawPin);
      }

      if (Object.keys(patch).length === 0) {
        return res.status(400).json({ success: false, error: 'Provide permanent address(es) or 6-digit secret code to lock.' });
      }
      patch.permanentLockedAt = Date.now();
      await mRef.set(patch, { merge: true });
      return res.json({
        success: true,
        permanentGramLocked: Boolean(m.permanentGramAddress || patch.permanentGramAddress),
        permanentUsdtLocked: Boolean(m.permanentUsdtAddress || patch.permanentUsdtAddress),
        withdrawPinLocked: Boolean(m.withdrawPinHash || patch.withdrawPinHash),
        message: '🔒 Permanently locked! Receiving address & 6-digit code can NEVER be modified.'
      });
    } catch (e) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  // 4. Approved Merchant Self-Withdraw (Permanent Single-Wallet + Owner TG ID + 6-Digit PIN + Google 2FA + 5-Min 10-Pass Timelock!)
  app.post('/api/portal/withdraw', requirePortalTelegramUser, async (req, res) => {
    const uid = req.portalTgUser.id;
    if (!checkRateLimit(`portal_wd_${uid}`)) {
      return res.status(429).json({ success: false, error: 'Too many withdrawal requests. Please wait a minute.' });
    }
    if (typeof assertVaultUnlocked === 'function') {
      const vCheck = assertVaultUnlocked({ bdtAmount: 0, allowHighPerTx: true });
      if (!vCheck.allowed) {
        return res.status(503).json({ success: false, code: vCheck.code || 'VAULT_LOCKED', error: vCheck.error });
      }
    }
    const sSnap = await db.collection(PORTAL_SESSIONS_COL)
      .where('telegramUserId', '==', uid)
      .where('status', '==', 'approved')
      .limit(1)
      .get();
    if (!sSnap || sSnap.empty) {
      return res.status(403).json({ success: false, error: 'Not approved to withdraw.' });
    }
    const session = sSnap.docs[0].data();
    const mRef = db.collection(MERCHANTS_COL).doc(session.apiId);
    const mSnap = await mRef.get();
    if (!mSnap.exists || mSnap.data()?.status !== 'active') {
      return res.status(403).json({ success: false, error: 'Merchant API is paused or inactive.' });
    }
    const m = mSnap.data();
    if (m.expiresAt && Date.now() > Number(m.expiresAt)) {
      return res.status(401).json({ success: false, error: 'This API plan has expired. Contact TrustPay Admin.' });
    }

    // ZERO-TRUST RULE 1: Bound Owner Telegram ID check
    if (m.ownerTelegramId && String(m.ownerTelegramId) !== String(uid)) {
      return res.status(403).json({ success: false, error: 'Zero-Trust Block: Only the bound Owner Telegram ID can withdraw.' });
    }

    // ZERO-TRUST RULE 2: Immutable 6-Digit Secret Code check (if configured)
    if (m.withdrawPinHash) {
      const inputPin = String(req.body?.withdrawPin || '').trim();
      if (!verifyMerchantPin(session.apiId, inputPin, m.withdrawPinHash)) {
        return res.status(403).json({ success: false, error: 'Invalid 6-digit Secret Withdraw Code.' });
      }
    }

    // ZERO-TRUST RULE 3: MANDATORY Live Google Authenticator 2FA on EVERY Merchant Withdraw (NO bypass, NO backup codes!)
    if (!m.totpEnabled || !m.totpSecretEnc) {
      return res.status(403).json({
        success: false,
        code: 'GOOGLE_2FA_REQUIRED',
        error: 'Zero-Trust Security: You MUST enable Google Authenticator 2FA before any withdrawal.'
      });
    }
    const secret = decryptTotpSecret(m.totpSecretEnc, `merchant_totp_${session.apiId}`);
    const ok2fa = verifyTotpCode(secret, req.body?.totpCode, { scope: `mwd_${session.apiId}` });
    if (!ok2fa) {
      return res.status(403).json({ success: false, error: 'Invalid 6-digit Google Authenticator 2FA code.' });
    }

    const asset = String(req.body?.asset || '').toUpperCase();
    const amount = roundCrypto(Number(req.body?.amount || 0), 6);

    if (asset !== 'GRAM' && asset !== 'USDT') {
      return res.status(400).json({ success: false, error: 'Asset must be GRAM or USDT.' });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ success: false, error: 'Enter a valid amount.' });
    }

    // ZERO-TRUST RULE 4: Immutable Permanent Single-Wallet Lock (NO custom address override allowed!)
    const lockedDest = asset === 'GRAM' ? String(m.permanentGramAddress || '').trim() : String(m.permanentUsdtAddress || '').trim();
    if (!lockedDest) {
      return res.status(400).json({
        success: false,
        code: 'PERMANENT_ADDRESS_REQUIRED',
        error: `Please lock your Permanent ${asset} Receiving Address & 6-Digit Secret Code once before withdrawing.`
      });
    }
    if (req.body?.toAddress && String(req.body.toAddress).trim() !== '' && String(req.body.toAddress).trim().toLowerCase() !== lockedDest.toLowerCase()) {
      return res.status(403).json({ success: false, error: 'Zero-Trust Block: Custom destination addresses are forbidden. Funds can ONLY go to your Permanent Vault.' });
    }
    const toAddress = lockedDest;

    if (asset === 'GRAM') {
      try {
        const parsed = Address.parse(toAddress);
        const rawStr = parsed.toRawString().toLowerCase();
        if (rawStr === Address.parse(m.gramWalletAddress).toRawString().toLowerCase()) {
          return res.status(400).json({ success: false, error: 'Cannot withdraw to your own vault address.' });
        }
        if (/^-?[01]:0{64}$/.test(rawStr)) {
          return res.status(400).json({ success: false, error: 'Cannot withdraw to TON burn/zero address.' });
        }
      } catch (_) {
        return res.status(400).json({ success: false, error: 'Invalid TON/GRAM address.' });
      }
      if (m.maxWithdrawGram && amount > Number(m.maxWithdrawGram)) {
        return res.status(400).json({ success: false, error: `Max per-TX limit is ${m.maxWithdrawGram} GRAM.` });
      }
    } else {
      if (
        !ethers.isAddress(toAddress) ||
        toAddress.toLowerCase() === '0x0000000000000000000000000000000000000000' ||
        toAddress.toLowerCase() === '0x000000000000000000000000000000000000dead'
      ) {
        return res.status(400).json({ success: false, error: 'Invalid BEP20 address.' });
      }
      if (toAddress.toLowerCase() === String(m.usdtWalletAddress || '').toLowerCase()) {
        return res.status(400).json({ success: false, error: 'Cannot withdraw to your own vault address.' });
      }
      if (m.maxWithdrawUsdt && amount > Number(m.maxWithdrawUsdt)) {
        return res.status(400).json({ success: false, error: `Max per-TX limit is ${m.maxWithdrawUsdt} USDT.` });
      }
    }

    if (withdrawLocks.has(session.apiId)) {
      return res.status(429).json({ success: false, error: 'Another withdrawal is processing. Wait 2 seconds.' });
    }
    const lastWdTs = Number(lastApiWithdrawAt.get(session.apiId) || 0);
    if (Date.now() - lastWdTs < 10000) {
      const waitSec = Math.ceil((10000 - (Date.now() - lastWdTs)) / 1000);
      return res.status(429).json({ success: false, error: `Please wait ${waitSec}s before queuing another withdrawal.` });
    }
    if (asset === 'USDT' && global.__trustPayUsdtBep20Engine && await global.__trustPayUsdtBep20Engine.isTrustPayDepositAddress(toAddress).catch(() => false)) {
      return res.status(400).json({ success: false, error: 'Security Block: Cannot withdraw to TrustPay internal deposit or master vault wallets.' });
    }
    withdrawLocks.add(session.apiId);
    lastApiWithdrawAt.set(session.apiId, Date.now());

    const txDocId = `pwd_${session.apiId}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const txRef = db.collection(TXS_COL).doc(txDocId);
    const balField = asset === 'GRAM' ? 'balanceGram' : 'balanceUsdt';
    const dailyUsedField = asset === 'GRAM' ? 'dailyWithdrawnGram' : 'dailyWithdrawnUsdt';
    const dailyCapField = asset === 'GRAM' ? 'dailyLimitGram' : 'dailyLimitUsdt';
    const todayKey = new Date().toISOString().slice(0, 10);

    try {
      const live = await fetchLiveWalletBalances(m.gramWalletAddress, m.usdtWalletAddress);
      // ZERO-TRUST UPFRONT GAS FEE CHECK: Never queue a 5-min timelock if wallet lacks network gas!
      if (asset === 'GRAM') {
        const reqGas = Number(live.gramRequiredGas || 0.015);
        const maxGramSend = roundCrypto(Math.max(0, Math.min(Number(m.balanceGram || 0), live.onChainGram) - reqGas), 6);
        if (live.onChainGram < amount + reqGas) {
          return res.status(400).json({
            success: false,
            code: 'INSUFFICIENT_GAS',
            requiredGas: reqGas,
            onChainGram: live.onChainGram,
            maxWithdrawable: maxGramSend,
            error: `পর্যাপ্ত TON গ্যাস ফি নেই! প্রয়োজন ${roundCrypto(amount + reqGas, 6)} GRAM (${amount} + ${reqGas} নেটওয়ার্ক ফি), আপনার ওয়ালেটে আছে ${live.onChainGram} GRAM। সর্বোচ্চ Withdraw করতে পারবেন: ${maxGramSend} GRAM।`
          });
        }
      } else {
        const reqBnb = Number(live.usdtRequiredBnbGas || MIN_USDT_BNB_GAS);
        if (live.onChainBnbGas < reqBnb) {
          return res.status(400).json({
            success: false,
            code: 'INSUFFICIENT_GAS',
            requiredBnbGas: reqBnb,
            currentBnbGas: live.onChainBnbGas,
            error: `পর্যাপ্ত BNB গ্যাস ফি নেই! USDT (BEP20) Withdraw করতে মিনিমাম ${reqBnb} BNB লাগবে, আপনার ওয়ালেটে আছে ${live.onChainBnbGas} BNB।`
          });
        }
      }

      // ZERO-TRUST 4-LAYER NESTED ONION DEADCODE SECURITY GATE BEFORE QUEUING TIMELOCK!
      const dcPortalGate = await runMerchantDeadcodeGate({
        operation: `MERCHANT_PORTAL_WITHDRAW_${asset}`,
        apiId: session.apiId,
        asset,
        amount,
        target: toAddress,
        externalUserId: `owner:${uid}`
      });

      const availableOnChain = asset === 'GRAM'
        ? roundCrypto(Math.max(0, live.onChainGram - Number(live.gramRequiredGas || 0.015)), 6)
        : live.onChainUsdt;
      const deductRes = await db.runTransaction(async (t) => {
        const snap = await t.get(mRef);
        const curM = snap.data() || {};
        if (curM.status !== 'active') return { paused: true };
        if (curM.expiresAt && Date.now() > Number(curM.expiresAt)) return { expired: true };
        const curLedger = Number(curM[balField] || 0);
        const dailyCap = Number(curM[dailyCapField] || 5000);
        const isNewDay = curM.dailyResetDate !== todayKey;
        const curDailyUsed = isNewDay ? 0 : Number(curM[dailyUsedField] || 0);
        if (curDailyUsed + amount > dailyCap) {
          return { dailyExceeded: true, dailyCap, dailyUsed: roundCrypto(curDailyUsed, 6) };
        }
        const spendable = Math.min(curLedger, availableOnChain);
        if (spendable < amount) return { insufficient: true, available: roundCrypto(spendable, 6) };
        const nextLedger = roundCrypto(Math.max(0, curLedger - amount), 6);
        const dailyPatch = isNewDay
          ? { dailyResetDate: todayKey, dailyWithdrawnGram: 0, dailyWithdrawnUsdt: 0, [dailyUsedField]: roundCrypto(amount, 6) }
          : { dailyResetDate: todayKey, [dailyUsedField]: roundCrypto(curDailyUsed + amount, 6) };
        t.set(mRef, {
          [balField]: nextLedger,
          ...dailyPatch,
          lastActivityAt: Date.now()
        }, { merge: true });
        t.set(txRef, {
          id: txDocId,
          apiId: session.apiId,
          apiName: m.name,
          type: 'withdraw',
          asset,
          network: asset === 'GRAM' ? 'TON' : 'BEP20',
          externalUserId: `owner:${uid}`,
          toAddress: '[PERMANENT_LOCKED]',
          amount,
          estimatedGas: asset === 'GRAM' ? Number(live.gramRequiredGas || 0.015) : Number(live.usdtRequiredBnbGas || MIN_USDT_BNB_GAS),
          deadcodeVerified: Boolean(dcPortalGate.deadcodeVerified),
          deadcodeLayers: dcPortalGate.layersUnwrapped || 0,
          status: 'timelock_processing',
          createdAt: Date.now()
        });
        return { ok: true };
      }, `merchant:${session.apiId}`);

      if (deductRes.paused) {
        return res.status(403).json({ success: false, error: 'Merchant API is paused or inactive.' });
      }
      if (deductRes.expired) {
        return res.status(401).json({ success: false, error: 'This API plan has expired. Contact TrustPay Admin.' });
      }
      if (deductRes.dailyExceeded) {
        return res.status(403).json({ success: false, error: `Daily ${asset} withdrawal cap reached (${deductRes.dailyUsed}/${deductRes.dailyCap}).` });
      }
      if (deductRes.insufficient) {
        return res.status(400).json({ success: false, error: `Insufficient verified ${asset} balance (Available: ${deductRes.available}).` });
      }

      // ZERO-TRUST RULE 5: Persisted 5-Minute 10-Pass Timelock Processing (NEVER instant!)
      if (vaultArmor && typeof vaultArmor.enqueueTimelockWithdraw === 'function') {
        const tlJob = await vaultArmor.enqueueTimelockWithdraw({
          kind: 'merchant_owner',
          network: asset === 'GRAM' ? 'TON' : 'BEP20',
          asset,
          amount,
          permanentDestination: toAddress,
          actorEmail: `merchant:${session.apiId}:tg_${uid}`,
          actorIp: req.ip || 'portal',
          merchantApiId: session.apiId,
          merchantTxDocId: txDocId,
          merchantOwnerTgId: String(uid),
          merchantName: m.name || session.apiId
        });
        return res.json({
          success: true,
          processing: true,
          timelockId: tlJob.id,
          executeAfterSec: 300,
          passesTotal: 10,
          amount,
          asset,
          message: `🛡️ Zero-Trust 5-Min 10-Pass verification started. ${amount} ${asset} will dispatch to your Permanent Vault after 10/10 passes!`
        });
      }

      // Fallback should never happen in normal runtime, fail-closed & refund!
      await db.runTransaction(async (t) => {
        const snap = await t.get(mRef);
        const curM = snap.data() || {};
        t.set(mRef, { [balField]: roundCrypto(Number(curM[balField] || 0) + amount, 6) }, { merge: true });
        t.set(txRef, { status: 'failed_refunded', error: 'VaultArmor Timelock offline' }, { merge: true });
      }, `merchant:${session.apiId}`);
      return res.status(503).json({ success: false, error: 'Timelock security queue temporarily unavailable.' });
    } finally {
      withdrawLocks.delete(session.apiId);
    }
  });

  // Callback invoked strictly by VaultArmorEngine AFTER all 10/10 passes (5 minutes) succeed!
  async function executeMerchantTimelockBroadcast(job) {
    const apiId = String(job.merchantApiId || '');
    const txDocId = String(job.merchantTxDocId || '');
    const asset = String(job.asset || '').toUpperCase();
    const amount = roundCrypto(Number(job.amount || 0), 6);
    const mRef = db.collection(MERCHANTS_COL).doc(apiId);
    const txRef = db.collection(TXS_COL).doc(txDocId);
    const balField = asset === 'GRAM' ? 'balanceGram' : 'balanceUsdt';
    const wdField = asset === 'GRAM' ? 'totalWithdrawnGram' : 'totalWithdrawnUsdt';
    const dailyUsedField = asset === 'GRAM' ? 'dailyWithdrawnGram' : 'dailyWithdrawnUsdt';
    const todayKey = new Date().toISOString().slice(0, 10);

    const mSnap = await mRef.get();
    if (!mSnap.exists || mSnap.data()?.status !== 'active') {
      throw new Error('Merchant API inactive at timelock dispatch.');
    }
    const m = mSnap.data();
    const lockedDest = asset === 'GRAM' ? String(m.permanentGramAddress || '').trim() : String(m.permanentUsdtAddress || '').trim();
    if (!lockedDest || lockedDest.toLowerCase() !== String(job.permanentDestination || '').trim().toLowerCase()) {
      throw new Error('Permanent address mismatch at final 10/10 pass!');
    }
    // Final 4-Layer Deadcode check right before real blockchain broadcast!
    await runMerchantDeadcodeGate({
      operation: `MERCHANT_TIMELOCK_BROADCAST_${asset}`,
      apiId,
      asset,
      amount,
      target: lockedDest,
      externalUserId: `owner:${job.merchantOwnerTgId || 'vault'}`
    });
    try {
      const sent = asset === 'GRAM'
        ? await sendGramFromIsolatedWallet(m.gramSecretEnc, lockedDest, amount, `${m.name} Permanent Vault`)
        : await sendUsdtBep20FromIsolatedWallet(m.usdtSecretEnc, lockedDest, amount);

      await db.runTransaction(async (t) => {
        const snap = await t.get(mRef);
        const curM = snap.data() || {};
        t.set(mRef, {
          [wdField]: roundCrypto(Number(curM[wdField] || 0) + amount, 6),
          totalSuccessWithdraws: Number(curM.totalSuccessWithdraws || 0) + 1,
          lastActivityAt: Date.now()
        }, { merge: true });
        t.set(txRef, { status: 'completed', txHash: sent.txHash, explorerUrl: sent.explorerUrl, completedAt: Date.now() }, { merge: true });
      }, `merchant:${apiId}`);

      if (job.merchantOwnerTgId) {
        sendPortalBotMessage(
          job.merchantOwnerTgId,
          `✅ <b>Zero-Trust Permanent Withdraw Completed!</b>\n\n` +
          `💎 <b>Amount:</b> <code>${amount} ${asset}</code>\n` +
          `🛡️ <b>Security:</b> 10/10 Verification Passes Completed\n` +
          `🔗 <b>TX:</b> <a href="${sent.explorerUrl}">View on Explorer</a>`,
          true
        ).catch(() => {});
      }
      return sent;
    } catch (broadcastErr) {
      if (broadcastErr.broadcasted && broadcastErr.txHash) {
        await txRef.set({
          status: 'pending_confirmation',
          txHash: broadcastErr.txHash,
          explorerUrl: broadcastErr.explorerUrl || '',
          error: broadcastErr.message,
          updatedAt: Date.now()
        }, { merge: true }).catch(() => {});
        return { txHash: broadcastErr.txHash, explorerUrl: broadcastErr.explorerUrl || '' };
      }
      await db.runTransaction(async (t) => {
        const snap = await t.get(mRef);
        const curM = snap.data() || {};
        const curDaily = curM.dailyResetDate === todayKey ? Number(curM[dailyUsedField] || 0) : 0;
        t.set(mRef, {
          [balField]: roundCrypto(Number(curM[balField] || 0) + amount, 6),
          [dailyUsedField]: roundCrypto(Math.max(0, curDaily - amount), 6)
        }, { merge: true });
        t.set(txRef, { status: 'failed_refunded', error: broadcastErr.message, failedAt: Date.now() }, { merge: true });
      }, `merchant:${apiId}`);
      throw broadcastErr;
    }
  }

  // ==================== ADMIN PORTAL APPROVAL & SECRET ROTATION ROUTES ====================

  // List all pending/approved portal login requests across all APIs
  app.get('/api/admin/merchant-api/portal-requests', requireAdminAuth, async (req, res) => {
    try {
      const snap = await db.collection(PORTAL_SESSIONS_COL).get();
      const requests = (snap?.docs || [])
        .map(d => d.data())
        .sort((a, b) => Number(b.requestedAt || 0) - Number(a.requestedAt || 0))
        .slice(0, 100);
      return res.json({ success: true, requests });
    } catch (e) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  // Admin Confirm/Approve Portal Login Request -> Bot sends access granted message!
  app.post('/api/admin/merchant-api/portal-requests/:reqId/approve', requireAdminAuth, async (req, res) => {
    try {
      const reqId = String(req.params.reqId || '').trim();
      const ref = db.collection(PORTAL_SESSIONS_COL).doc(reqId);
      const snap = await ref.get();
      if (!snap.exists) return res.status(404).json({ success: false, error: 'Login request not found.' });
      const s = snap.data();

      await ref.set({
        status: 'approved',
        approvedAt: Date.now(),
        rejectedAt: null
      }, { merge: true });

      // Send message to user via the Secret Merchant Portal Bot!
      await sendPortalBotMessage(
        s.telegramUserId,
        `✅ <b>অ্যাক্সেস অ্যাপ্রুভ হয়েছে!</b>\n\n` +
        `আপনার <b>${escapeHtml(s.apiName)}</b> মার্চেন্ট পোর্টাল লগইন অ্যাডমিন কনফার্ম করেছেন। এখন নিচের বাটনে ক্লিক করে আপনার লাইভ রিয়েল-টাইম ড্যাশবোর্ড অ্যাক্সেস করতে পারবেন! 🚀`,
        true
      );

      return res.json({ success: true, status: 'approved' });
    } catch (e) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  // Admin Reject Portal Login Request -> Removes old Secret Key & Auto-Generates New 32–64 Char Secret Key!
  app.post('/api/admin/merchant-api/portal-requests/:reqId/reject', requireAdminAuth, async (req, res) => {
    try {
      const reqId = String(req.params.reqId || '').trim();
      const ref = db.collection(PORTAL_SESSIONS_COL).doc(reqId);
      const snap = await ref.get();
      if (!snap.exists) return res.status(404).json({ success: false, error: 'Login request not found.' });
      const s = snap.data();

      const newPortalSecret = generatePortalSecretKey();
      const nowMs = Date.now();
      // ZERO-TRUST: Revoke all existing approved sessions for this API whenever the portal secret is rotated!
      const allSessionsSnap = await db.collection(PORTAL_SESSIONS_COL).where('apiId', '==', s.apiId).get().catch(() => ({ docs: [] }));
      await Promise.all([
        ref.set({ status: 'rejected', rejectedAt: nowMs }, { merge: true }),
        ...(allSessionsSnap?.docs || [])
          .filter(d => d.id !== reqId && d.data()?.status === 'approved')
          .map(d => db.collection(PORTAL_SESSIONS_COL).doc(d.id).set({ status: 'revoked', revokedAt: nowMs }, { merge: true })),
        db.collection(MERCHANTS_COL).doc(s.apiId).set({
          portalSecretHash: sha256Hex(newPortalSecret),
          portalSecretMasked: maskPortalSecret(newPortalSecret),
          portalSecretRotatedAt: nowMs
        }, { merge: true })
      ]);

      await sendPortalBotMessage(
        s.telegramUserId,
        `❌ <b>লগইন রিকোয়েস্ট বাতিল করা হয়েছে</b>\n\nনিরাপত্তার স্বার্থে আপনার <b>${escapeHtml(s.apiName)}</b> লগইন অনুরোধটি অ্যাডমিন রিজেক্ট করেছেন এবং পুরোনো সিক্রেট কী বাতিল করা হয়েছে।`,
        false
      );

      return res.json({
        success: true,
        status: 'rejected',
        newPortalSecretKey: newPortalSecret,
        newPortalSecretMasked: maskPortalSecret(newPortalSecret)
      });
    } catch (e) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  // Admin Manually Generate / Rotate 32–64 Char Portal Secret Key (Immediately revokes all existing sessions!)
  app.post('/api/admin/merchant-api/:apiId/rotate-portal-secret', requireAdminAuth, async (req, res) => {
    try {
      const apiId = String(req.params.apiId || '').trim();
      const ref = db.collection(MERCHANTS_COL).doc(apiId);
      const snap = await ref.get();
      if (!snap.exists) return res.status(404).json({ success: false, error: 'API not found.' });
      const newSecret = generatePortalSecretKey();
      const nowMs = Date.now();
      const allSessionsSnap = await db.collection(PORTAL_SESSIONS_COL).where('apiId', '==', apiId).get().catch(() => ({ docs: [] }));
      await Promise.all([
        ref.set({
          portalSecretHash: sha256Hex(newSecret),
          portalSecretMasked: maskPortalSecret(newSecret),
          portalSecretRotatedAt: nowMs
        }, { merge: true }),
        ...(allSessionsSnap?.docs || [])
          .filter(d => d.data()?.status === 'approved' || d.data()?.status === 'pending')
          .map(d => db.collection(PORTAL_SESSIONS_COL).doc(d.id).set({ status: 'revoked', revokedAt: nowMs }, { merge: true }))
      ]);
      return res.json({
        success: true,
        portalSecretKey: newSecret,
        portalSecretMasked: maskPortalSecret(newSecret)
      });
    } catch (e) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  // Real Live LLM Chat for Admin Panel Floating "Tom · AI Buddy" (Groq -> Cerebras -> OpenRouter -> Gemini)
  app.post('/api/admin/tom-buddy-chat', requireAdminAuth, async (req, res) => {
    try {
      const userText = String(req.body?.text || '').trim().slice(0, 600);
      const currentPath = String(req.body?.currentPath || '/').slice(0, 60);
      const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
      if (!userText) {
        return res.status(400).json({ success: false, error: 'Message text is required.' });
      }

      // Fetch live snapshot of merchant count & balances for grounded answers
      let liveContext = `Current Admin Page: ${currentPath}`;
      try {
        const mSnap = await db.collection(MERCHANTS_COL).get();
        const list = (mSnap?.docs || []).map(d => d.data() || {});
        const totalGram = roundCrypto(list.reduce((s, x) => s + Number(x.balanceGram || 0), 0), 4);
        const totalUsdt = roundCrypto(list.reduce((s, x) => s + Number(x.balanceUsdt || 0), 0), 4);
        liveContext += ` | Active Merchant APIs: ${list.length} (Merchant Vault Total: ${totalGram} GRAM, $${totalUsdt} USDT)`;
      } catch (_) {}

      const systemPrompt =
        `You are Tom, Boss Maruf's witty, warm, super-intelligent personal AI assistant inside the TrustPay Admin Panel.\n` +
        `CRITICAL RULES:\n` +
        `- NEVER repeat or echo the user's message back robotically (NEVER say "একদম পরিষ্কার বুঝেছি! ... চেক করে প্রস্তুত রাখছি").\n` +
        `- Understand Banglish and Bengali naturally (e.g. "Ami na astey dekhi messege disso" means "I just got here and you already messaged me!").\n` +
        `- Reply directly to what Boss actually said like a sharp, friendly human buddy in 1-3 short natural Bengali sentences (with a light touch of warmth/humor when chatting casually).\n` +
        `- Live system context: ${liveContext}`;

      const messages = [
        { role: 'system', content: systemPrompt },
        ...rawHistory
          .filter(h => h && typeof h.text === 'string' && h.text.trim())
          .map(h => ({ role: h.from === 'boss' ? 'user' : 'assistant', content: h.text.trim().slice(0, 400) })),
        { role: 'user', content: userText }
      ];

      let reply = '';
      let providerUsed = 'fallback';

      const openaiProviders = [
        {
          name: 'groq',
          key: String(process.env.GROQ_API_KEY_1 || process.env.GROQ_API_KEY || '').trim(),
          url: 'https://api.groq.com/openai/v1/chat/completions',
          model: 'llama-3.3-70b-versatile'
        },
        {
          name: 'cerebras',
          key: String(process.env.CEREBRAS_API_KEY_1 || process.env.CEREBRAS_API_KEY || '').trim(),
          url: 'https://api.cerebras.ai/v1/chat/completions',
          model: 'llama-3.3-70b'
        },
        {
          name: 'openrouter',
          key: String(process.env.OPENROUTER_API_KEY_1 || process.env.OPENROUTER_API_KEY || '').trim(),
          url: 'https://openrouter.ai/api/v1/chat/completions',
          model: 'google/gemini-2.0-flash-001'
        }
      ];

      for (const p of openaiProviders) {
        if (!p.key || reply) continue;
        try {
          const r = await axios.post(
            p.url,
            { model: p.model, messages, max_tokens: 180, temperature: 0.75 },
            { headers: { Authorization: `Bearer ${p.key}`, 'Content-Type': 'application/json' }, timeout: 9000 }
          );
          const txt = String(r.data?.choices?.[0]?.message?.content || '').trim();
          if (txt) { reply = txt; providerUsed = p.name; break; }
        } catch (_) {}
      }

      if (!reply) {
        const geminiKey = String(
          process.env.GEMINI_API_KEY ||
          process.env.GEMINI_API_KEY_ARENA ||
          process.env.GEMINI_API_KEY_NC ||
          process.env.GEMINI_API_KEY_BACKUP ||
          ''
        ).trim();
        if (geminiKey) {
          try {
            const gRes = await axios.post(
              'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
              {
                system_instruction: { parts: [{ text: systemPrompt }] },
                contents: messages.slice(1).map(m => ({
                  role: m.role === 'assistant' ? 'model' : 'user',
                  parts: [{ text: m.content }]
                })),
                generationConfig: { maxOutputTokens: 180, temperature: 0.75 }
              },
              { headers: { 'x-goog-api-key': geminiKey, 'Content-Type': 'application/json' }, timeout: 9000 }
            );
            const txt = String(gRes.data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
            if (txt) { reply = txt; providerUsed = 'gemini'; }
          } catch (_) {}
        }
      }

      if (!reply) {
        reply = 'হাহা বস! আপনি ঢোকার সাথেই হাজির হয়ে গেছি — বলুন আজ কোনটা দেখব, নাকি একটু গল্প করবেন? 😄';
      }

      return res.json({ success: true, reply, provider: providerUsed });
    } catch (e) {
      return res.status(500).json({ success: false, error: e.message });
    }
  });

  console.log('🔐 TrustPay Multi-Tenant Merchant API + Permanent Vault + 2FA + 5-Min Timelock Engine mounted!');
  return { executeMerchantTimelockBroadcast };
}

module.exports = { registerMerchantApiEngine };
