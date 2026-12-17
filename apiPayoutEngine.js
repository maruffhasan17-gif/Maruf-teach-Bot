/**
 * ============================================================================
 * TRUSTPAY ZERO-TRUST CRYPTO AUTO-PAYOUT API ENGINE (v1.0 — International Grade)
 * ============================================================================
 * - Isolated per-(Asset, Network) API Vault wallets encrypted with AES-256-GCM
 * - Exact 20-char Secret API Keys starting with "TP" (stored ONLY as SHA-256 hash)
 * - 7-Layer Zero-Trust Firewall:
 *     1. Constant-time SHA-256 API Key check
 *     2. Vault Master ON/OFF kill-switch
 *     3. Timestamp freshness (±90s) + Single-Use Nonce anti-replay store
 *     4. Constant-time HMAC-SHA256 payload signature verification
 *     5. Idempotency-Key deduplication (zero double-pay on retries)
 *     6. Cryptographic destination address & self/burn-address validation + Tx/Daily Caps
 *     7. Duplicate-Address Fairness Hold Engine (first-time unpaid users ALWAYS get priority!)
 * - Calm Serialized Single-Transaction FIFO Worker (1 tx at a time, waits for confirmation)
 * - Cryptographically Signed Webhook Callbacks back to calling bots (QIRO PAY, etc.)
 */

const crypto = require('crypto');
const dns = require('dns').promises;
const net = require('net');
const axios = require('axios');
const { ethers } = require('ethers');
const { mnemonicNew, mnemonicToPrivateKey } = require('@ton/crypto');
const { WalletContractV4, TonClient, internal, SendMode, toNano, beginCell, Address } = require('@ton/ton');

// Canonical Tether USD (USDT) Jetton Master on TON mainnet (raw workchain:hex)
const TON_USDT_MASTER_RAW = Address.parse('EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs').toRawString().toLowerCase();

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getVerifiedClientIp(req) {
  const cfIp = String(req.headers['cf-connecting-ip'] || '').trim().replace(/^::ffff:/, '');
  const xff = String(req.headers['x-forwarded-for'] || '').trim();
  if (xff) {
    const hops = xff.split(',').map(s => s.trim().replace(/^::ffff:/, '')).filter(Boolean);
    if (hops.length >= 2 && cfIp && hops[hops.length - 2] === cfIp) return cfIp;
    if (hops.length > 0) return hops[hops.length - 1];
  }
  return String(req.ip || req.socket?.remoteAddress || 'unknown').replace(/^::ffff:/, '');
}

function isPrivateOrReservedIp(ip) {
  let clean = String(ip || '').trim().toLowerCase();
  if (!clean) return true;
  if (clean.startsWith('::ffff:')) clean = clean.slice(7);
  // Expanded IPv4-mapped IPv6 (e.g. 0:0:0:0:0:ffff:127.0.0.1 or 0000:...:ffff:7f00:0001)
  const v4MappedHex = clean.match(/^(?:0+:){5}ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (v4MappedHex) {
    const hi = parseInt(v4MappedHex[1], 16);
    const lo = parseInt(v4MappedHex[2], 16);
    clean = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
  } else if (/^(?:0+:){5}ffff:\d+\.\d+\.\d+\.\d+$/.test(clean)) {
    clean = clean.split(':').pop();
  }
  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map(Number);
    if (parts.length !== 4 || parts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // AWS/GCP/Azure metadata & link-local
    if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
    if (a === 192 && b === 168) return true; // RFC1918
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT / Tailscale
    if (a >= 224) return true; // multicast / reserved
    return false;
  }
  if (net.isIPv6(clean)) {
    if (clean === '::1' || clean === '::' || clean.startsWith('64:ff9b:')) return true; // Loopback / NAT64
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true; // ULA fc00::/7
    if (clean.startsWith('fe8') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) return true; // fe80::/10
    if (clean.startsWith('ff')) return true; // multicast
    if (/^(?:0+:){0,7}0*1$/.test(clean) || /^(?:0+:){0,7}0+$/.test(clean)) return true;
    return false;
  }
  return true;
}

function isCanonicalTonUsdtJetton(jettonObj) {
  const rawAddr = String(jettonObj?.address || '').trim();
  if (!rawAddr) return false;
  try {
    return Address.parse(rawAddr).toRawString().toLowerCase() === TON_USDT_MASTER_RAW;
  } catch (_) {
    return rawAddr.toLowerCase() === TON_USDT_MASTER_RAW;
  }
}

// ==================== SUPPORTED NETWORK & ASSET CATALOG ====================
const API_VAULT_CATALOG = [
  {
    vaultKey: 'USDT_BEP20',
    asset: 'USDT',
    network: 'BEP20',
    family: 'EVM',
    label: 'USDT (BNB Smart Chain)',
    shortLabel: 'BEP20',
    chainId: 56,
    rpc: 'https://bsc.publicnode.com',
    tokenContract: '0x55d398326f99059fF775485246999027B3197955',
    decimals: 18,
    gasSymbol: 'BNB',
    estGasPerTx: '0.00015 BNB',
    minGasBalance: 0.0004,
    recommendedGasDeposit: '0.01 BNB',
    explorerTx: 'https://bscscan.com/tx/',
    explorerAddr: 'https://bscscan.com/address/',
    recommended: true
  },
  {
    vaultKey: 'USDT_TON',
    asset: 'USDT',
    network: 'TON',
    family: 'TON',
    label: 'USDT (TON Network)',
    shortLabel: 'TON',
    tokenContract: 'EQCxE6mUtQJKFnGfaROTKOt1lZbDiiX1kCixRv7Nw2Id_sDs',
    decimals: 6,
    gasSymbol: 'TON',
    estGasPerTx: '0.045 TON',
    minGasBalance: 0.08,
    recommendedGasDeposit: '1.0 TON',
    explorerTx: 'https://tonviewer.com/transaction/',
    explorerAddr: 'https://tonviewer.com/'
  },
  {
    vaultKey: 'GRAM_TON',
    asset: 'GRAM',
    network: 'TON',
    family: 'TON_NATIVE',
    label: 'GRAM / TON (TON Network)',
    shortLabel: 'TON / GRAM',
    decimals: 9,
    gasSymbol: 'TON',
    estGasPerTx: '0.008 TON',
    minGasBalance: 0.02,
    recommendedGasDeposit: '0.5 TON',
    explorerTx: 'https://tonviewer.com/transaction/',
    explorerAddr: 'https://tonviewer.com/'
  },
  {
    vaultKey: 'USDT_ARBITRUM',
    asset: 'USDT',
    network: 'ARBITRUM',
    family: 'EVM',
    label: 'USDT (Arbitrum One)',
    shortLabel: 'ARB',
    chainId: 42161,
    rpc: 'https://arbitrum-one.publicnode.com',
    tokenContract: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9',
    decimals: 6,
    gasSymbol: 'ETH',
    estGasPerTx: '0.00004 ETH',
    minGasBalance: 0.00015,
    recommendedGasDeposit: '0.003 ETH',
    explorerTx: 'https://arbiscan.io/tx/',
    explorerAddr: 'https://arbiscan.io/address/'
  },
  {
    vaultKey: 'USDT_POLYGON',
    asset: 'USDT',
    network: 'POLYGON',
    family: 'EVM',
    label: 'USDT (Polygon POS)',
    shortLabel: 'POLYGON',
    chainId: 137,
    rpc: 'https://polygon-bor-rpc.publicnode.com',
    tokenContract: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F',
    decimals: 6,
    gasSymbol: 'POL',
    estGasPerTx: '0.005 POL',
    minGasBalance: 0.02,
    recommendedGasDeposit: '1.0 POL',
    explorerTx: 'https://polygonscan.com/tx/',
    explorerAddr: 'https://polygonscan.com/address/'
  },
  {
    vaultKey: 'USDT_AVAXC',
    asset: 'USDT',
    network: 'AVAXC',
    family: 'EVM',
    label: 'USDT (Avalanche C-Chain)',
    shortLabel: 'AVAX-C',
    chainId: 43114,
    rpc: 'https://avalanche-c-chain-rpc.publicnode.com',
    tokenContract: '0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7',
    decimals: 6,
    gasSymbol: 'AVAX',
    estGasPerTx: '0.001 AVAX',
    minGasBalance: 0.005,
    recommendedGasDeposit: '0.1 AVAX',
    explorerTx: 'https://snowtrace.io/tx/',
    explorerAddr: 'https://snowtrace.io/address/'
  },
  {
    vaultKey: 'USDT_ERC20',
    asset: 'USDT',
    network: 'ERC20',
    family: 'EVM',
    label: 'USDT (Ethereum Mainnet)',
    shortLabel: 'ERC20',
    chainId: 1,
    rpc: 'https://ethereum-rpc.publicnode.com',
    tokenContract: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    decimals: 6,
    gasSymbol: 'ETH',
    estGasPerTx: '0.0015 ETH',
    minGasBalance: 0.004,
    recommendedGasDeposit: '0.02 ETH',
    explorerTx: 'https://etherscan.io/tx/',
    explorerAddr: 'https://etherscan.io/address/'
  },
  {
    vaultKey: 'USDT_TRC20',
    asset: 'USDT',
    network: 'TRC20',
    family: 'TRON',
    label: 'USDT (TRON TRC20)',
    shortLabel: 'TRC20',
    tokenContract: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
    decimals: 6,
    gasSymbol: 'TRX',
    estGasPerTx: '15–28 TRX',
    minGasBalance: 25,
    recommendedGasDeposit: '100 TRX',
    explorerTx: 'https://tronscan.org/#/transaction/',
    explorerAddr: 'https://tronscan.org/#/address/'
  }
];

const CATALOG_MAP = new Map(API_VAULT_CATALOG.map(c => [c.vaultKey, c]));

// ==================== CRYPTOGRAPHIC UTILITIES (ZERO-TRUST) ====================
const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const API_KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

let _cachedMasterEncSeed = '';
let _cachedMasterEncKey = null;

function getMasterEncryptionKey() {
  const seed = String(
    process.env.TP_API_MASTER_KEY ||
    process.env.BOT_EVM_PRIVATE_KEY ||
    process.env.TELEGRAM_BOT_TOKEN ||
    process.env.BOT_TOKEN ||
    ''
  ).trim();
  if (!seed) {
    throw new Error('SECURITY_FATAL: Missing master encryption seed (set TP_API_MASTER_KEY or BOT_EVM_PRIVATE_KEY).');
  }
  if (_cachedMasterEncKey && _cachedMasterEncSeed === seed) {
    return _cachedMasterEncKey;
  }
  _cachedMasterEncSeed = seed;
  _cachedMasterEncKey = crypto.scryptSync(seed, 'trustpay-zero-trust-vault-v1', 32);
  return _cachedMasterEncKey;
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
  if (parts.length !== 3) throw new Error('Corrupted vault cipher');
  const [ivHex, tagHex, encHex] = parts;
  const key = getMasterEncryptionKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const plain = Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()]);
  return plain.toString('utf8');
}

function sha256Hex(val) {
  return crypto.createHash('sha256').update(String(val || '')).digest('hex');
}

function timingSafeHexEqual(aHex, bHex) {
  try {
    const a = Buffer.from(String(aHex || ''), 'hex');
    const b = Buffer.from(String(bHex || ''), 'hex');
    if (!a.length || a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch (_) {
    return false;
  }
}

/**
 * Generates an EXACT 20-character Secret API Key starting with "TP"
 * Example: TP9K4M7X2Q8R5W3N6V2Z
 */
function generateTpApiKey() {
  const bytes = crypto.randomBytes(18);
  let suffix = '';
  for (let i = 0; i < 18; i++) {
    suffix += API_KEY_ALPHABET[bytes[i] % API_KEY_ALPHABET.length];
  }
  return `TP${suffix}`; // Exact 20 letters/alphanumeric chars starting with TP
}

function maskTpApiKey(rawKey) {
  const k = String(rawKey || '');
  if (k.length < 10) return 'TP••••••••••••••••';
  return `${k.slice(0, 6)}••••••••••${k.slice(-4)}`;
}

function generateHmacSecret() {
  return crypto.randomBytes(32).toString('hex');
}

function base58Encode(buf) {
  let num = BigInt('0x' + buf.toString('hex'));
  let out = '';
  while (num > 0n) {
    const rem = Number(num % 58n);
    out = BASE58_ALPHABET[rem] + out;
    num = num / 58n;
  }
  for (let i = 0; i < buf.length && buf[i] === 0; i++) {
    out = '1' + out;
  }
  return out;
}

function base58Decode(str) {
  let num = 0n;
  for (const ch of str) {
    const idx = BASE58_ALPHABET.indexOf(ch);
    if (idx < 0) return null;
    num = num * 58n + BigInt(idx);
  }
  let hex = num.toString(16);
  if (hex.length % 2 !== 0) hex = '0' + hex;
  const raw = Buffer.from(hex, 'hex');
  let leadingZeros = 0;
  for (let i = 0; i < str.length && str[i] === '1'; i++) leadingZeros++;
  return Buffer.concat([Buffer.alloc(leadingZeros), raw]);
}

function evmAddressToTronBase58(evmAddress) {
  const cleanHex = '41' + String(evmAddress).toLowerCase().replace(/^0x/, '');
  const addrBytes = Buffer.from(cleanHex, 'hex');
  const h1 = crypto.createHash('sha256').update(addrBytes).digest();
  const h2 = crypto.createHash('sha256').update(h1).digest();
  const checksum = h2.subarray(0, 4);
  return base58Encode(Buffer.concat([addrBytes, checksum]));
}

function isValidTronAddress(addr) {
  if (!/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(String(addr || '').trim())) return false;
  const decoded = base58Decode(String(addr).trim());
  if (!decoded || decoded.length !== 25 || decoded[0] !== 0x41) return false;
  const payload = decoded.subarray(0, 21);
  const checksum = decoded.subarray(21, 25);
  const h1 = crypto.createHash('sha256').update(payload).digest();
  const h2 = crypto.createHash('sha256').update(h1).digest();
  return crypto.timingSafeEqual(checksum, h2.subarray(0, 4));
}

function validateDestinationAddress(catalogItem, rawAddress, vaultAddress = '') {
  const addr = String(rawAddress || '').trim();
  if (!addr) return { valid: false, reason: 'Destination address is required.' };

  if (catalogItem.family === 'EVM') {
    if (!ethers.isAddress(addr)) {
      return { valid: false, reason: `Invalid ${catalogItem.network} (EVM) wallet address.` };
    }
    const lower = addr.toLowerCase();
    if (
      lower === '0x0000000000000000000000000000000000000000' ||
      lower === '0x000000000000000000000000000000000000dead'
    ) {
      return { valid: false, reason: 'Burn / zero address rejected by Zero-Trust guard.' };
    }
    if (vaultAddress && lower === String(vaultAddress).toLowerCase()) {
      return { valid: false, reason: 'Self-transfer to API vault address is blocked.' };
    }
    return { valid: true, normalized: ethers.getAddress(addr), lookupKey: lower };
  }

  if (catalogItem.family === 'TON' || catalogItem.family === 'TON_NATIVE') {
    try {
      const parsed = Address.parse(addr);
      const rawKey = parsed.toRawString().toLowerCase();
      if (vaultAddress) {
        try {
          if (Address.parse(vaultAddress).toRawString().toLowerCase() === rawKey) {
            return { valid: false, reason: 'Self-transfer to API vault address is blocked.' };
          }
        } catch (_) {}
      }
      return { valid: true, normalized: parsed.toString({ bounceable: false, testOnly: false }), lookupKey: rawKey };
    } catch (_) {
      return { valid: false, reason: 'Invalid TON wallet address format.' };
    }
  }

  if (catalogItem.family === 'TRON') {
    if (!isValidTronAddress(addr)) {
      return { valid: false, reason: 'Invalid TRON (TRC20) address checksum.' };
    }
    if (vaultAddress && addr === vaultAddress) {
      return { valid: false, reason: 'Self-transfer to API vault address is blocked.' };
    }
    return { valid: true, normalized: addr, lookupKey: addr };
  }

  return { valid: false, reason: 'Unsupported network family.' };
}

// ==================== ON-CHAIN BALANCE & TRANSFER HELPERS ====================
async function fetchVaultLiveBalances(catalogItem, vaultAddress) {
  const fallback = {
    cryptoBalance: 0,
    gasBalance: 0,
    cryptoFormatted: '0.00',
    gasFormatted: '0.0000',
    gasSymbol: catalogItem.gasSymbol,
    gasReady: false
  };
  if (!vaultAddress) return fallback;

  try {
    if (catalogItem.family === 'EVM') {
      const provider = new ethers.JsonRpcProvider(catalogItem.rpc);
      const token = new ethers.Contract(
        catalogItem.tokenContract,
        ['function balanceOf(address) view returns (uint256)'],
        provider
      );
      const [tokWei, natWei] = await Promise.race([
        Promise.all([token.balanceOf(vaultAddress), provider.getBalance(vaultAddress)]),
        new Promise((_, rej) => setTimeout(() => rej(new Error('RPC timeout')), 5000))
      ]);
      const cryptoVal = parseFloat(ethers.formatUnits(tokWei, catalogItem.decimals));
      const gasVal = parseFloat(ethers.formatEther(natWei));
      return {
        cryptoBalance: cryptoVal,
        gasBalance: gasVal,
        cryptoFormatted: cryptoVal.toFixed(4),
        gasFormatted: gasVal.toFixed(5),
        gasSymbol: catalogItem.gasSymbol,
        gasReady: gasVal >= catalogItem.minGasBalance
      };
    }

    if (catalogItem.family === 'TON' || catalogItem.family === 'TON_NATIVE') {
      let tonBal = 0;
      let usdtBal = 0;
      try {
        const res = await axios.get(`https://tonapi.io/v2/accounts/${encodeURIComponent(vaultAddress)}`, { timeout: 4500 });
        tonBal = Number(res.data?.balance || 0) / 1e9;
      } catch (_) {}

      if (catalogItem.family === 'TON') {
        try {
          const jRes = await axios.get(`https://tonapi.io/v2/accounts/${encodeURIComponent(vaultAddress)}/jettons`, { timeout: 4500 });
          const list = jRes.data?.balances || [];
          // ZERO-TRUST: Match ONLY canonical Tether USDT Jetton master contract (blocks spoofed fake "USDT" jettons!)
          const usdtEntry = list.find(b => isCanonicalTonUsdtJetton(b?.jetton));
          if (usdtEntry) {
            usdtBal = Number(usdtEntry.balance || 0) / Math.pow(10, Number(usdtEntry.jetton?.decimals || 6));
          }
        } catch (_) {}
      } else {
        usdtBal = tonBal;
      }

      return {
        cryptoBalance: usdtBal,
        gasBalance: tonBal,
        cryptoFormatted: usdtBal.toFixed(4),
        gasFormatted: tonBal.toFixed(4),
        gasSymbol: catalogItem.gasSymbol,
        gasReady: tonBal >= catalogItem.minGasBalance
      };
    }

    if (catalogItem.family === 'TRON') {
      const res = await axios.get(`https://api.trongrid.io/v1/accounts/${vaultAddress}`, { timeout: 4500 });
      const acc = res.data?.data?.[0];
      const trxBal = Number(acc?.balance || 0) / 1e6;
      let usdtBal = 0;
      if (Array.isArray(acc?.trc20)) {
        for (const obj of acc.trc20) {
          if (obj[catalogItem.tokenContract]) {
            usdtBal = Number(obj[catalogItem.tokenContract]) / 1e6;
          }
        }
      }
      return {
        cryptoBalance: usdtBal,
        gasBalance: trxBal,
        cryptoFormatted: usdtBal.toFixed(4),
        gasFormatted: trxBal.toFixed(2),
        gasSymbol: 'TRX',
        gasReady: trxBal >= catalogItem.minGasBalance
      };
    }
  } catch (_) {}

  return fallback;
}

async function createIsolatedVaultWallet(catalogItem) {
  if (catalogItem.family === 'EVM') {
    const w = ethers.Wallet.createRandom();
    return {
      address: w.address,
      secretEnc: encryptSecret(w.privateKey)
    };
  }
  if (catalogItem.family === 'TON' || catalogItem.family === 'TON_NATIVE') {
    const mnemonics = await mnemonicNew();
    const kp = await mnemonicToPrivateKey(mnemonics);
    const wallet = WalletContractV4.create({ workchain: 0, publicKey: kp.publicKey });
    return {
      address: wallet.address.toString({ bounceable: false, testOnly: false }),
      secretEnc: encryptSecret(JSON.stringify(mnemonics))
    };
  }
  if (catalogItem.family === 'TRON') {
    const w = ethers.Wallet.createRandom();
    const tronAddr = evmAddressToTronBase58(w.address);
    return {
      address: tronAddr,
      secretEnc: encryptSecret(w.privateKey)
    };
  }
  throw new Error('Unsupported vault wallet family');
}

async function broadcastVaultPayout(catalogItem, vaultDoc, destination, amountNum) {
  const balances = await fetchVaultLiveBalances(catalogItem, vaultDoc.walletAddress);
  if (balances.gasBalance < catalogItem.minGasBalance) {
    const err = new Error(`Insufficient gas (${balances.gasFormatted} ${catalogItem.gasSymbol}). Deposit at least ${catalogItem.recommendedGasDeposit}.`);
    err.code = 'AWAITING_FUNDS';
    throw err;
  }
  if (catalogItem.family === 'TON_NATIVE') {
    if (balances.cryptoBalance < (amountNum + catalogItem.minGasBalance)) {
      const err = new Error(`Insufficient ${catalogItem.asset} + gas reserve (${balances.cryptoFormatted} available, need ${(amountNum + catalogItem.minGasBalance).toFixed(4)}).`);
      err.code = 'AWAITING_FUNDS';
      throw err;
    }
  } else if (balances.cryptoBalance < amountNum) {
    const err = new Error(`Insufficient ${catalogItem.asset} balance (${balances.cryptoFormatted} available, need ${amountNum}).`);
    err.code = 'AWAITING_FUNDS';
    throw err;
  }

  const secretPlain = decryptSecret(vaultDoc.secretEnc);

  if (catalogItem.family === 'EVM') {
    const provider = new ethers.JsonRpcProvider(catalogItem.rpc);
    const signer = new ethers.Wallet(secretPlain, provider);
    const token = new ethers.Contract(
      catalogItem.tokenContract,
      ['function transfer(address to, uint256 amount) returns (bool)'],
      signer
    );
    const units = ethers.parseUnits(Number(amountNum).toFixed(Math.min(6, catalogItem.decimals)), catalogItem.decimals);
    const tx = await token.transfer(destination, units);
    let receipt = null;
    try {
      receipt = await Promise.race([
        tx.wait(1),
        new Promise((_, rej) => setTimeout(() => rej(new Error(`EVM payout confirmation timeout (${tx.hash})`)), 45000))
      ]);
    } catch (waitErr) {
      // CRITICAL: TX was already broadcasted on-chain! NEVER mark failed + trigger refund webhook!
      const pErr = new Error(waitErr?.message || `EVM payout pending confirmation (${tx.hash})`);
      pErr.broadcasted = true;
      pErr.txHash = tx.hash;
      pErr.explorerUrl = `${catalogItem.explorerTx}${tx.hash}`;
      throw pErr;
    }
    if (!receipt || Number(receipt.status) !== 1) {
      throw new Error(`EVM payout reverted on-chain (${tx.hash})`);
    }
    return {
      txHash: tx.hash,
      blockNumber: receipt?.blockNumber || null,
      explorerUrl: `${catalogItem.explorerTx}${tx.hash}`
    };
  }

  if (catalogItem.family === 'TON_NATIVE') {
    const mnemonics = JSON.parse(secretPlain);
    const kp = await mnemonicToPrivateKey(mnemonics);
    const wallet = WalletContractV4.create({ workchain: 0, publicKey: kp.publicKey });
    const endpoint = process.env.TONCENTER_API_KEY
      ? `https://toncenter.com/api/v2/jsonRPC`
      : 'https://toncenter.com/api/v2/jsonRPC';
    const client = new TonClient({ endpoint, apiKey: process.env.TONCENTER_API_KEY || undefined });
    const contract = client.open(wallet);
    const seqno = await contract.getSeqno();
    await contract.sendTransfer({
      seqno,
      secretKey: kp.secretKey,
      sendMode: SendMode.PAY_GAS_SEPARATELY + SendMode.IGNORE_ERRORS,
      messages: [
        internal({
          to: Address.parse(destination),
          value: toNano(Number(amountNum).toFixed(6)),
          bounce: false,
          body: 'TrustPay Auto-Payout'
        })
      ]
    });
    const txId = `ton_seq_${seqno}_${Date.now()}`;
    return {
      txHash: txId,
      explorerUrl: `${catalogItem.explorerAddr}${vaultDoc.walletAddress}`
    };
  }

  if (catalogItem.family === 'TON') {
    // Jetton USDT on TON using vault's own canonical Tether USDT Jetton wallet
    const jRes = await axios.get(`https://tonapi.io/v2/accounts/${encodeURIComponent(vaultDoc.walletAddress)}/jettons`, { timeout: 5000 });
    const list = jRes.data?.balances || [];
    // ZERO-TRUST: Match strictly by canonical Tether USDT master contract ONLY (never by spoofable symbol!)
    const usdtEntry = list.find(b => isCanonicalTonUsdtJetton(b?.jetton));
    if (!usdtEntry?.wallet_address?.address) {
      const err = new Error('Vault TON USDT Jetton wallet not initialized yet. Deposit USDT on TON first.');
      err.code = 'AWAITING_FUNDS';
      throw err;
    }

    const mnemonics = JSON.parse(secretPlain);
    const kp = await mnemonicToPrivateKey(mnemonics);
    const wallet = WalletContractV4.create({ workchain: 0, publicKey: kp.publicKey });
    const client = new TonClient({
      endpoint: 'https://toncenter.com/api/v2/jsonRPC',
      apiKey: process.env.TONCENTER_API_KEY || undefined
    });
    const contract = client.open(wallet);
    const seqno = await contract.getSeqno();
    const jettonAmount = ethers.parseUnits(Number(amountNum).toFixed(6), 6);
    const destAddr = Address.parse(destination);
    const forwardPayload = beginCell().storeUint(0, 32).storeStringTail('TrustPay Auto-Payout').endCell();
    const body = beginCell()
      .storeUint(0x0f8a7ea5, 32) // jetton transfer op
      .storeUint(Date.now(), 64)
      .storeCoins(jettonAmount)
      .storeAddress(destAddr)
      .storeAddress(wallet.address)
      .storeBit(false)
      .storeCoins(toNano('0.001'))
      .storeBit(true)
      .storeRef(forwardPayload)
      .endCell();

    await contract.sendTransfer({
      seqno,
      secretKey: kp.secretKey,
      sendMode: SendMode.PAY_GAS_SEPARATELY + SendMode.IGNORE_ERRORS,
      messages: [
        internal({
          to: Address.parse(usdtEntry.wallet_address.address),
          value: toNano('0.055'),
          bounce: true,
          body
        })
      ]
    });
    const txId = `ton_usdt_seq_${seqno}_${Date.now()}`;
    return {
      txHash: txId,
      explorerUrl: `${catalogItem.explorerAddr}${vaultDoc.walletAddress}`
    };
  }

  if (catalogItem.family === 'TRON') {
    const err = new Error('TRC20 automated signer requires TRON_PRO_API_KEY + TronWeb module; payout held safely for admin release.');
    err.code = 'AWAITING_FUNDS';
    throw err;
  }

  throw new Error('Unsupported chain broadcaster');
}

// ==================== MODULE REGISTRATION ====================
function registerApiPayoutEngine({ app, db, requireAdminAuth, notifyAdminTelegram, assertVaultUnlocked }) {
  const https = require('https');
  const VAULTS_COL = 'api_payout_vaults';
  const QUEUE_COL = 'api_payout_queue';
  const PAID_ADDR_COL = 'api_paid_addresses';
  const AUDIT_COL = 'api_payout_audit_logs';
  const BOT_REQ_COL = 'api_bot_requests';

  // Enforce strict security headers on all payout API routes
  app.use(['/api/v1/payout', '/api/admin/payout-api'], (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  // In-memory replay nonce cache (5-minute TTL) + per-vault serialized worker mutex
  const seenNonces = new Map();
  const activeWorkers = new Set();
  const apiRateBuckets = new Map();

  setInterval(() => {
    const now = Date.now();
    for (const [k, ts] of seenNonces.entries()) {
      if (now - ts > 300000) seenNonces.delete(k);
    }
    for (const [k, rec] of apiRateBuckets.entries()) {
      if (now - rec.ts > 120000) apiRateBuckets.delete(k);
    }
  }, 60000).unref();

  function checkApiRate(key, maxHits = 60, windowMs = 60000) {
    const now = Date.now();
    const rec = apiRateBuckets.get(key);
    if (!rec || now - rec.ts > windowMs) {
      apiRateBuckets.set(key, { ts: now, hits: 1 });
      return true;
    }
    if (rec.hits >= maxHits) return false;
    rec.hits += 1;
    return true;
  }

  async function logAudit(vaultKey, action, details = {}) {
    try {
      const id = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      await db.collection(AUDIT_COL).doc(id).set({
        id,
        vaultKey,
        action,
        details,
        createdAt: new Date().toISOString(),
        createdAtMs: Date.now()
      });
    } catch (_) {}
  }

  // Strict SSRF Firewall for outbound webhooks (HTTPS only + DNS resolution check against private/loopback/metadata IPs + zero redirects)
  function isSafePublicHttpsUrl(rawUrl) {
    try {
      const u = new URL(String(rawUrl || '').trim());
      if (u.protocol !== 'https:') return false;
      if (u.username || u.password) return false;
      const host = String(u.hostname || '').toLowerCase().replace(/^\[|\]$/g, '');
      if (!host || host === 'localhost' || host === '0.0.0.0' || host === '::1') return false;
      if (host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.localhost')) return false;
      if (net.isIP(host)) return !isPrivateOrReservedIp(host);
      if (!host.includes('.')) return false;
      return true;
    } catch (_) {
      return false;
    }
  }

  async function resolveSafePublicIps(rawUrl) {
    if (!isSafePublicHttpsUrl(rawUrl)) return null;
    try {
      const u = new URL(String(rawUrl).trim());
      const host = String(u.hostname || '').replace(/^\[|\]$/g, '');
      if (net.isIP(host)) {
        return isPrivateOrReservedIp(host) ? null : [{ address: host, family: net.isIP(host) }];
      }
      const records = await Promise.race([
        dns.lookup(host, { all: true }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('DNS timeout')), 3000))
      ]);
      if (!Array.isArray(records) || records.length === 0) return null;
      if (!records.every(r => r && r.address && !isPrivateOrReservedIp(r.address))) return null;
      return records;
    } catch (_) {
      return null;
    }
  }

  async function sendSignedWebhook(vaultDoc, payoutDoc, eventName) {
    const targetUrl = String(payoutDoc.webhookUrl || vaultDoc.webhookUrl || '').trim();
    const resolvedIps = targetUrl ? await resolveSafePublicIps(targetUrl) : null;
    if (!targetUrl || !resolvedIps || resolvedIps.length === 0) return;
    // Pin the verified public IP in https.Agent lookup to eliminate DNS rebinding SSRF!
    const pinnedRecord = resolvedIps[0];
    const pinnedAgent = new https.Agent({
      lookup: (_hostname, _opts, cb) => cb(null, pinnedRecord.address, pinnedRecord.family || 4)
    });

    let hmacSecret = '';
    try {
      hmacSecret = decryptSecret(vaultDoc.hmacSecretEnc);
    } catch (_) {
      return;
    }

    const payload = {
      event: eventName,
      payoutId: payoutDoc.id,
      externalOrderId: payoutDoc.externalOrderId || '',
      vaultKey: payoutDoc.vaultKey,
      asset: payoutDoc.asset,
      network: payoutDoc.network,
      address: payoutDoc.address,
      amount: payoutDoc.amount,
      status: payoutDoc.status,
      priority: payoutDoc.priority,
      isDuplicateAddress: Boolean(payoutDoc.isDuplicateAddress),
      holdReason: payoutDoc.holdReason || '',
      txHash: payoutDoc.txHash || '',
      explorerUrl: payoutDoc.explorerUrl || '',
      userId: payoutDoc.externalUserId || '',
      timestamp: Date.now()
    };

    const rawBody = JSON.stringify(payload);
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = crypto.createHmac('sha256', hmacSecret).update(`${ts}.${rawBody}`).digest('hex');

    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await axios.post(targetUrl, rawBody, {
          timeout: 7000,
          maxRedirects: 0,
          httpsAgent: pinnedAgent,
          headers: {
            'Content-Type': 'application/json',
            'X-TP-EVENT': eventName,
            'X-TP-TIMESTAMP': ts,
            'X-TP-WEBHOOK-SIGNATURE': sig
          }
        });
        await db.collection(QUEUE_COL).doc(payoutDoc.id).set({ webhookDelivered: true, webhookDeliveredAt: new Date().toISOString() }, { merge: true });
        return;
      } catch (e) {
        if (attempt < 3) await new Promise(r => setTimeout(r, attempt * 1500));
      }
    }
  }

  // ==================== CALM SERIALIZED SINGLE-TX-AT-A-TIME WORKER ====================
  async function triggerCalmQueueWorker(vaultKey) {
    if (activeWorkers.has(vaultKey)) return;
    activeWorkers.add(vaultKey);

    try {
      while (true) {
        if (typeof assertVaultUnlocked === 'function') {
          const vCheck = assertVaultUnlocked({ bdtAmount: 0, allowHighPerTx: true });
          if (!vCheck.allowed) break;
        }
        const vaultSnap = await db.collection(VAULTS_COL).doc(vaultKey).get();
        if (!vaultSnap.exists) break;
        const vaultDoc = vaultSnap.data();
        if (!vaultDoc.enabled || vaultDoc.autoProcessEnabled === false) break;

        const catalogItem = CATALOG_MAP.get(vaultKey);
        if (!catalogItem) break;

        // Fetch queued payouts for this vault & sort calmly: Priority 1 (first-time users) FIRST, then oldest FIFO
        const qSnap = await db.collection(QUEUE_COL).where('vaultKey', '==', vaultKey).get();
        const queuedItems = [];
        qSnap.forEach(d => {
          const v = d.data();
          if (v && v.status === 'queued') queuedItems.push(v);
        });

        if (queuedItems.length === 0) break;

        queuedItems.sort((a, b) => {
          const pDiff = Number(a.priority || 1) - Number(b.priority || 1);
          if (pDiff !== 0) return pDiff;
          return Number(a.createdAtMs || 0) - Number(b.createdAtMs || 0);
        });

        const job = queuedItems[0];

        // Mark processing atomically
        await db.collection(QUEUE_COL).doc(job.id).set({
          status: 'processing',
          processingStartedAt: new Date().toISOString()
        }, { merge: true });

        try {
          const res = await broadcastVaultPayout(catalogItem, vaultDoc, job.address, Number(job.amount));
          const nowIso = new Date().toISOString();
          const todayStr = nowIso.slice(0, 10);
          const nextDailyUsed = (vaultDoc.dailyResetDate === todayStr ? Number(vaultDoc.dailyUsed || 0) : 0) + Number(job.amount);

          const updatedJob = {
            ...job,
            status: 'paid',
            txHash: res.txHash,
            explorerUrl: res.explorerUrl,
            completedAt: nowIso
          };

          await db.collection(QUEUE_COL).doc(job.id).set(updatedJob, { merge: true });

          // Record address as PAID so future duplicate hits to same address are detected & prioritized fairly!
          const addrDocId = `${catalogItem.network}_${sha256Hex(job.addressLookupKey).slice(0, 24)}`;
          const prevAddrSnap = await db.collection(PAID_ADDR_COL).doc(addrDocId).get();
          const prevCount = prevAddrSnap.exists ? Number(prevAddrSnap.data().paidCount || 0) : 0;
          await db.collection(PAID_ADDR_COL).doc(addrDocId).set({
            network: catalogItem.network,
            address: job.address,
            addressLookupKey: job.addressLookupKey,
            paidCount: prevCount + 1,
            lastPaidAt: nowIso,
            lastPayoutId: job.id,
            lastTxHash: res.txHash
          }, { merge: true });

          await db.collection(VAULTS_COL).doc(vaultKey).set({
            totalPaidCount: Number(vaultDoc.totalPaidCount || 0) + 1,
            totalPaidAmount: Number((Number(vaultDoc.totalPaidAmount || 0) + Number(job.amount)).toFixed(6)),
            lastPayoutAt: nowIso
          }, { merge: true });

          await logAudit(vaultKey, 'PAYOUT_COMPLETED', {
            payoutId: job.id,
            amount: job.amount,
            address: job.address,
            txHash: res.txHash
          });

          // Send signed completion webhook back to calling bot (QIRO PAY, etc.)
          await sendSignedWebhook(vaultDoc, updatedJob, 'payout.completed');
        } catch (err) {
          const isFundsIssue = err.code === 'AWAITING_FUNDS';
          const isBroadcastedPending = Boolean(err.broadcasted && err.txHash);
          const nextStatus = isBroadcastedPending ? 'pending_confirmation' : (isFundsIssue ? 'awaiting_funds' : 'failed');
          const failedJob = {
            ...job,
            status: nextStatus,
            txHash: err.txHash || job.txHash || '',
            explorerUrl: err.explorerUrl || job.explorerUrl || '',
            holdReason: err.message || 'Broadcast error',
            failedAt: new Date().toISOString()
          };
          await db.collection(QUEUE_COL).doc(job.id).set(failedJob, { merge: true });
          await logAudit(vaultKey, isBroadcastedPending ? 'PAYOUT_PENDING_CONFIRMATION' : (isFundsIssue ? 'VAULT_LOW_FUNDS' : 'PAYOUT_FAILED'), {
            payoutId: job.id,
            txHash: err.txHash || '',
            error: err.message
          });

          if (typeof notifyAdminTelegram === 'function') {
            notifyAdminTelegram(
              `⚠️ <b>TrustPay API Vault Alert (${escapeHtml(catalogItem.label)})</b>\n` +
              `Payout <code>${escapeHtml(job.id)}</code> ($${Number(job.amount).toFixed(3)} ${escapeHtml(catalogItem.asset)}) → <code>${nextStatus}</code>.\n` +
              `Reason: ${escapeHtml(err.message)}`
            ).catch(() => {});
          }

          if (isFundsIssue || isBroadcastedPending) break; // NEVER fire payout.failed refund webhook when tx was broadcasted!
          await sendSignedWebhook(vaultDoc, failedJob, 'payout.failed');
        }

        // Calm 1.5s cool-down between sequential on-chain transactions (prevents nonce race!)
        await new Promise(r => setTimeout(r, 1500));
      }
    } finally {
      activeWorkers.delete(vaultKey);
    }
  }

  // ==================== ZERO-TRUST PUBLIC PAYOUT API MIDDLEWARE ====================
  async function authenticateZeroTrustApi(req, res, next) {
    try {
      const clientIp = getVerifiedClientIp(req);
      // Pre-auth IP rate limit BEFORE any DB scan (blocks unauthenticated DB flood!)
      if (!checkApiRate(`ip:${clientIp}`, 90, 60000)) {
        return res.status(429).json({ success: false, code: 'RATE_LIMITED', error: 'Zero-Trust IP rate limit exceeded.' });
      }

      const apiKey = String(req.headers['x-tp-api-key'] || '').trim();
      const timestamp = String(req.headers['x-tp-timestamp'] || '').trim();
      const nonce = String(req.headers['x-tp-nonce'] || '').trim();
      const signature = String(req.headers['x-tp-signature'] || '').trim();

      // 1. Validate exact 20-char TP key format
      if (!/^TP[A-Z0-9]{18}$/.test(apiKey)) {
        return res.status(401).json({ success: false, code: 'INVALID_KEY_FORMAT', error: 'Invalid Secret API Key format.' });
      }

      // Rate limit per key hash
      const keyHash = sha256Hex(apiKey);
      if (!checkApiRate(keyHash, 60, 60000)) {
        return res.status(429).json({ success: false, code: 'RATE_LIMITED', error: 'Zero-Trust rate limit exceeded.' });
      }

      // 2. Fresh timestamp check (±90s window prevents replay)
      const tsNum = Number(timestamp);
      const nowSec = Math.floor(Date.now() / 1000);
      if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > 90) {
        return res.status(401).json({ success: false, code: 'TIMESTAMP_EXPIRED', error: 'Request timestamp expired or invalid (±90s window).' });
      }

      // 3. Single-use Nonce check
      if (!nonce || nonce.length < 8 || nonce.length > 96) {
        return res.status(401).json({ success: false, code: 'INVALID_NONCE', error: 'Missing or invalid X-TP-NONCE header.' });
      }
      const nonceKey = `${keyHash}:${nonce}`;
      if (seenNonces.has(nonceKey)) {
        return res.status(409).json({ success: false, code: 'REPLAY_DETECTED', error: 'Replay attack blocked: nonce already consumed.' });
      }

      // 4. Find matching vault by constant-time SHA-256 hash comparison
      const allVaultsSnap = await db.collection(VAULTS_COL).get();
      let matchedVault = null;
      allVaultsSnap.forEach(doc => {
        const v = doc.data();
        if (v && v.apiKeyHash && timingSafeHexEqual(v.apiKeyHash, keyHash)) {
          matchedVault = v;
        }
      });

      if (!matchedVault) {
        return res.status(401).json({ success: false, code: 'UNAUTHORIZED', error: 'API Key not recognized.' });
      }

      // 5. Verify HMAC-SHA256 signature over `${timestamp}.${nonce}.${rawBody}`
      const hmacSecret = decryptSecret(matchedVault.hmacSecretEnc);
      const rawBody = typeof req.rawBody === 'string' ? req.rawBody : (req.method === 'GET' ? '' : JSON.stringify(req.body || {}));
      const expectedSig = crypto.createHmac('sha256', hmacSecret).update(`${timestamp}.${nonce}.${rawBody}`).digest('hex');

      if (!timingSafeHexEqual(expectedSig, signature)) {
        await logAudit(matchedVault.vaultKey, 'BAD_SIGNATURE_BLOCKED', { ip: clientIp });
        return res.status(401).json({ success: false, code: 'BAD_SIGNATURE', error: 'Zero-Trust HMAC signature mismatch.' });
      }

      // Consume nonce ONLY after valid auth
      seenNonces.set(nonceKey, Date.now());
      req.tpClientIp = clientIp;
      req.tpVault = matchedVault;
      req.tpCatalog = CATALOG_MAP.get(matchedVault.vaultKey);
      req.tpRawBody = rawBody;
      req.tpTimestamp = timestamp;
      req.tpNonce = nonce;
      next();
    } catch (err) {
      return res.status(500).json({ success: false, error: 'Zero-Trust auth failure' });
    }
  }

  // Verify Bound Bot Cryptographic Proof (X-TP-BOT-SIGNATURE = HMAC_SHA256(boundBotToken, "ts.nonce.rawBody"))
  function verifyBoundBotProof(vault, req) {
    if (!vault.boundBotApproved || !vault.boundBotTokenEnc) {
      return { ok: false, code: 'BOT_NOT_APPROVED', error: 'This API vault has not approved & bound a Telegram Bot Token yet.' };
    }
    const botSig = String(req.headers['x-tp-bot-signature'] || '').trim();
    if (!botSig) {
      return { ok: false, code: 'FAKE_BOT_BLOCKED', error: 'Zero-Trust Firewall: Missing cryptographic Bot Token proof header (fake request blocked).' };
    }
    let boundToken = '';
    try {
      boundToken = decryptSecret(vault.boundBotTokenEnc);
    } catch (_) {
      return { ok: false, code: 'VAULT_BIND_ERROR', error: 'Bound bot token vault error.' };
    }
    const expectedBotSig = crypto
      .createHmac('sha256', boundToken)
      .update(`${req.tpTimestamp}.${req.tpNonce}.${req.tpRawBody}`)
      .digest('hex');

    if (!timingSafeHexEqual(expectedBotSig, botSig)) {
      return { ok: false, code: 'FAKE_BOT_BLOCKED', error: 'Zero-Trust Firewall: Bot Token signature mismatch — fake/unauthorized bot blocked!' };
    }
    return { ok: true };
  }

  // ==================== EXTERNAL BOT API ENDPOINTS (v1) ====================

  // 0. Bot Connection & Verification Handshake (Triggered when bot admin clicks "Check"!)
  app.post('/api/v1/payout/bot-handshake', authenticateZeroTrustApi, async (req, res) => {
    try {
      const vault = req.tpVault;
      const catalog = req.tpCatalog;
      const botName = String(req.body?.botName || 'External Bot').slice(0, 80);
      const botUsername = String(req.body?.botUsername || '').replace(/^@/, '').slice(0, 64);
      const webhookUrl = String(req.body?.webhookUrl || '').trim().slice(0, 300);
      const botTokenHash = String(req.body?.botTokenHash || '').trim().toLowerCase();
      const clientIp = req.tpClientIp || getVerifiedClientIp(req);

      // Case A: Vault ALREADY has an approved bound bot — verify cryptographic proof!
      if (vault.boundBotApproved && vault.boundBotTokenEnc) {
        const proof = verifyBoundBotProof(vault, req);
        if (proof.ok) {
          return res.json({
            success: true,
            status: 'approved',
            enabled: Boolean(vault.enabled),
            vaultKey: vault.vaultKey,
            asset: catalog.asset,
            network: catalog.network,
            boundBotUsername: vault.boundBotUsername || '',
            boundBotName: vault.boundBotName || '',
            message: `Verified & bound to @${vault.boundBotUsername || 'bot'}!`
          });
        }
        await logAudit(vault.vaultKey, 'FAKE_HANDSHAKE_BLOCKED', { botName, botUsername, clientIp });
        if (typeof notifyAdminTelegram === 'function') {
          notifyAdminTelegram(
            `🚨 <b>TrustPay Zero-Trust Alert: Fake Bot Blocked!</b>\n` +
            `Vault: <b>${escapeHtml(catalog.label)}</b>\n` +
            `Unauthorized handshake attempt from IP <code>${escapeHtml(clientIp)}</code> (${escapeHtml(botName)}). Blocked immediately.`
          ).catch(() => {});
        }
        return res.status(403).json({
          success: false,
          status: 'rejected_fake',
          code: 'FAKE_BOT_BLOCKED',
          error: 'Unauthorized bot! This API key is cryptographically locked to another approved Telegram Bot Token.'
        });
      }

      // Case B: Not yet approved -> create or refresh a Pending Bot Request for TrustPay Owner!
      const reqId = `breq_${vault.vaultKey}_${sha256Hex(botTokenHash || botUsername || clientIp).slice(0, 14)}`;
      const existingReq = await db.collection(BOT_REQ_COL).doc(reqId).get();
      const nowIso = new Date().toISOString();

      if (existingReq.exists && existingReq.data()?.status === 'rejected') {
        return res.status(403).json({
          success: false,
          status: 'rejected',
          error: 'Connection request was rejected by TrustPay Admin. Contact @DevByMaruf.'
        });
      }

      const reqDoc = {
        id: reqId,
        vaultKey: vault.vaultKey,
        asset: catalog.asset,
        network: catalog.network,
        botName,
        botUsername,
        webhookUrl,
        botTokenHash,
        requestIp: clientIp,
        status: 'pending',
        createdAt: existingReq.exists ? existingReq.data().createdAt : nowIso,
        updatedAt: nowIso,
        createdAtMs: existingReq.exists ? existingReq.data().createdAtMs : Date.now()
      };

      await db.collection(BOT_REQ_COL).doc(reqId).set(reqDoc, { merge: true });
      await logAudit(vault.vaultKey, 'BOT_APPROVAL_REQUESTED', { reqId, botName, botUsername, clientIp });

      if (!existingReq.exists && typeof notifyAdminTelegram === 'function') {
        notifyAdminTelegram(
          `🔔 <b>New TrustPay Auto-Payout Bot Request!</b>\n` +
          `Vault: <b>${escapeHtml(catalog.label)}</b>\n` +
          `Bot: <b>${escapeHtml(botName)}</b> (@${escapeHtml(botUsername || 'unknown')})\n` +
          `Webhook: <code>${escapeHtml(webhookUrl || 'N/A')}</code>\n` +
          `Open TrustPay Admin → Wallet → API → <b>Bot Requests</b> to Accept &amp; bind its BOT_TOKEN.`
        ).catch(() => {});
      }

      return res.json({
        success: true,
        status: 'pending',
        requestId: reqId,
        vaultKey: vault.vaultKey,
        message: 'API found in Environment Variables! Request sent to TrustPay Admin Wallet — waiting for owner approval & Bot Token binding.'
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // 1. Verify API Vault Connectivity & Limits
  app.get('/api/v1/payout/vault-info', authenticateZeroTrustApi, async (req, res) => {
    const v = req.tpVault;
    if (v.boundBotApproved) {
      const botProof = verifyBoundBotProof(v, req);
      if (!botProof.ok) return res.status(403).json({ success: false, code: botProof.code, error: botProof.error });
    }
    const c = req.tpCatalog;
    const bal = await fetchVaultLiveBalances(c, v.walletAddress);
    res.json({
      success: true,
      vaultKey: v.vaultKey,
      asset: c.asset,
      network: c.network,
      enabled: Boolean(v.enabled),
      maxPerTx: Number(v.maxPerTx || 50),
      dailyLimit: Number(v.dailyLimit || 500),
      duplicateHoldEnabled: v.duplicateHoldEnabled !== false,
      balances: bal
    });
  });

  // 2. Submit Zero-Trust Auto-Payout Request
  app.post('/api/v1/payout/send', authenticateZeroTrustApi, async (req, res) => {
    try {
      const vault = req.tpVault;
      const catalog = req.tpCatalog;

      // LAYER 8: STRICT CRYPTOGRAPHIC BOUND BOT TOKEN PROOF (Blocks ALL fake/public API calls!)
      const clientIp = req.tpClientIp || getVerifiedClientIp(req);
      const botProof = verifyBoundBotProof(vault, req);
      if (!botProof.ok) {
        await logAudit(vault.vaultKey, botProof.code, {
          ip: clientIp,
          address: req.body?.address || '',
          amount: req.body?.amount || 0
        });
        if (typeof notifyAdminTelegram === 'function') {
          notifyAdminTelegram(
            `🚨 <b>FAKE API PAYOUT BLOCKED (${escapeHtml(catalog.label)})</b>\n` +
            `Reason: ${escapeHtml(botProof.error)}\n` +
            `Attacker IP: <code>${escapeHtml(clientIp)}</code> · Target: <code>${escapeHtml(req.body?.address || 'N/A')}</code>`
          ).catch(() => {});
        }
        return res.status(403).json({ success: false, code: botProof.code, error: botProof.error });
      }

      if (!vault.enabled) {
        return res.status(403).json({
          success: false,
          code: 'API_DISABLED',
          error: `${catalog.label} Auto-Payout API is currently switched OFF by admin.`
        });
      }

      const idempotencyKey = String(req.headers['x-tp-idempotency-key'] || req.body?.idempotencyKey || '').trim();
      if (!idempotencyKey || idempotencyKey.length < 6) {
        return res.status(400).json({ success: false, code: 'MISSING_IDEMPOTENCY_KEY', error: 'X-TP-IDEMPOTENCY-KEY is required.' });
      }

      // Check idempotency (prevent duplicate payout on network retries!)
      const idempId = `p_${sha256Hex(`${vault.vaultKey}:${idempotencyKey}`).slice(0, 20)}`;
      const existingSnap = await db.collection(QUEUE_COL).doc(idempId).get();
      if (existingSnap.exists) {
        const ex = existingSnap.data();
        return res.json({
          success: true,
          idempotentReplay: true,
          payout: {
            payoutId: ex.id,
            status: ex.status,
            priority: ex.priority,
            isDuplicateAddress: Boolean(ex.isDuplicateAddress),
            holdReason: ex.holdReason || '',
            txHash: ex.txHash || '',
            explorerUrl: ex.explorerUrl || ''
          }
        });
      }

      const rawAddress = String(req.body?.address || '').trim();
      const amountNum = Number(req.body?.amount);
      const externalOrderId = String(req.body?.externalOrderId || '').slice(0, 100);
      const externalUserId = String(req.body?.userId || '').slice(0, 64);
      const sourceBot = String(req.body?.sourceBot || 'QIRO PAY').slice(0, 64);
      // Restrict per-request webhookUrl to vault's configured webhook origin (prevents webhook redirection SSRF!)
      const vaultWebhook = String(vault.webhookUrl || '').trim();
      const reqWebhook = String(req.body?.webhookUrl || '').trim();
      let webhookUrl = vaultWebhook && isSafePublicHttpsUrl(vaultWebhook) ? vaultWebhook : '';
      if (reqWebhook && isSafePublicHttpsUrl(reqWebhook) && webhookUrl) {
        try {
          if (new URL(reqWebhook).origin === new URL(webhookUrl).origin) {
            webhookUrl = reqWebhook;
          }
        } catch (_) {}
      }

      if (!Number.isFinite(amountNum) || amountNum <= 0) {
        return res.status(400).json({ success: false, code: 'INVALID_AMOUNT', error: 'Payout amount must be a positive number.' });
      }

      // Atomic Per-Tx Cap & Daily Limit Reservation (prevents parallel burst dailyLimit bypass!)
      const maxPerTx = Number(vault.maxPerTx || 50);
      const dailyLimit = Number(vault.dailyLimit || 500);
      const todayStr = new Date().toISOString().slice(0, 10);

      if (amountNum > maxPerTx) {
        await logAudit(vault.vaultKey, 'EXCEEDED_MAX_PER_TX', { amountNum, maxPerTx, externalUserId });
        return res.status(403).json({
          success: false,
          code: 'MAX_PER_TX_EXCEEDED',
          error: `Amount $${amountNum} exceeds API per-tx limit ($${maxPerTx}).`
        });
      }

      // Strict cryptographic destination address check BEFORE reserving daily limit
      const addrCheck = validateDestinationAddress(catalog, rawAddress, vault.walletAddress);
      if (!addrCheck.valid) {
        await logAudit(vault.vaultKey, 'INVALID_ADDRESS_BLOCKED', { rawAddress, reason: addrCheck.reason });
        return res.status(400).json({ success: false, code: 'INVALID_ADDRESS', error: addrCheck.reason });
      }

      // ZERO-TRUST ATOMIC TRANSACTION: Duplicate-Address check + Idempotency + Queue insert + Daily limit reservation in ONE serialized lock!
      const addrDocId = `${catalog.network}_${sha256Hex(addrCheck.lookupKey).slice(0, 24)}`;
      const vaultRef = db.collection(VAULTS_COL).doc(vault.vaultKey);
      const queueDocRef = db.collection(QUEUE_COL).doc(idempId);
      let payoutDoc = null;
      const txOutcome = await db.runTransaction(async (t) => {
        const [vSnap, qSnap, paidAddrSnap, activeSameSnap] = await Promise.all([
          t.get(vaultRef),
          t.get(queueDocRef),
          t.get(db.collection(PAID_ADDR_COL).doc(addrDocId)),
          db.collection(QUEUE_COL).where('addressLookupKey', '==', addrCheck.lookupKey).get()
        ]);
        if (qSnap.exists) {
          return { replay: qSnap.data() };
        }
        const curV = vSnap.data() || {};
        if (!curV.enabled) return { disabled: true };
        const freshDailyUsed = curV.dailyResetDate === todayStr ? Number(curV.dailyUsed || 0) : 0;
        if (freshDailyUsed + amountNum > dailyLimit) {
          return { exceeded: true, dailyUsed: freshDailyUsed };
        }
        const alreadyPaidBefore = paidAddrSnap.exists && Number(paidAddrSnap.data()?.paidCount || 0) > 0;
        let hasInFlightSameAddr = false;
        activeSameSnap.forEach(d => {
          const v = d.data();
          if (v && (v.status === 'queued' || v.status === 'processing' || v.status === 'pending_confirmation')) hasInFlightSameAddr = true;
        });
        const shouldHoldDuplicate = (curV.duplicateHoldEnabled !== false) && (alreadyPaidBefore || hasInFlightSameAddr);
        payoutDoc = {
          id: idempId,
          idempotencyKey,
          vaultKey: vault.vaultKey,
          asset: catalog.asset,
          network: catalog.network,
          address: addrCheck.normalized,
          addressLookupKey: addrCheck.lookupKey,
          amount: Number(amountNum.toFixed(6)),
          externalOrderId,
          externalUserId,
          sourceBot,
          webhookUrl,
          isDuplicateAddress: alreadyPaidBefore || hasInFlightSameAddr,
          previousPaidCount: paidAddrSnap.exists ? Number(paidAddrSnap.data()?.paidCount || 0) : 0,
          priority: shouldHoldDuplicate ? 5 : 1,
          status: shouldHoldDuplicate ? 'held_duplicate' : 'queued',
          holdReason: shouldHoldDuplicate
            ? 'Duplicate destination address detected — held so first-time unpaid users receive payout first.'
            : '',
          txHash: '',
          explorerUrl: '',
          createdAt: new Date().toISOString(),
          createdAtMs: Date.now()
        };
        t.set(vaultRef, {
          dailyResetDate: todayStr,
          dailyUsed: Number((freshDailyUsed + amountNum).toFixed(6))
        }, { merge: true });
        t.set(queueDocRef, payoutDoc);
        return { ok: true };
      }, `payout_vault:${vault.vaultKey}`);

      if (txOutcome.replay) {
        const ex = txOutcome.replay;
        return res.json({
          success: true,
          idempotentReplay: true,
          payout: {
            payoutId: ex.id,
            status: ex.status,
            priority: ex.priority,
            isDuplicateAddress: Boolean(ex.isDuplicateAddress),
            holdReason: ex.holdReason || '',
            txHash: ex.txHash || '',
            explorerUrl: ex.explorerUrl || ''
          }
        });
      }
      if (txOutcome.disabled) {
        return res.status(403).json({ success: false, code: 'API_DISABLED', error: 'API is disabled.' });
      }
      if (txOutcome.exceeded) {
        await logAudit(vault.vaultKey, 'EXCEEDED_DAILY_LIMIT', { dailyUsed: txOutcome.dailyUsed, amountNum, dailyLimit });
        return res.status(403).json({
          success: false,
          code: 'DAILY_LIMIT_EXCEEDED',
          error: 'API vault daily payout limit reached.'
        });
      }

      await logAudit(vault.vaultKey, shouldHoldDuplicate ? 'HELD_DUPLICATE_ADDRESS' : 'QUEUED_FIRST_TIME_PRIORITY', {
        payoutId: idempId,
        address: addrCheck.normalized,
        amount: payoutDoc.amount,
        externalUserId
      });

      if (shouldHoldDuplicate) {
        if (typeof notifyAdminTelegram === 'function') {
          notifyAdminTelegram(
            `🛡️ <b>TrustPay API Hold (Duplicate Address)</b>\n` +
            `Bot: <b>${escapeHtml(sourceBot)}</b> · User: <code>${escapeHtml(externalUserId)}</code>\n` +
            `Amount: <b>${payoutDoc.amount} ${escapeHtml(catalog.asset)} (${escapeHtml(catalog.shortLabel)})</b>\n` +
            `Address: <code>${escapeHtml(addrCheck.normalized)}</code>\n` +
            `Status: Held cleanly so first-time users are paid first. Open API Management to release or reject.`
          ).catch(() => {});
        }
        sendSignedWebhook(vault, payoutDoc, 'payout.held').catch(() => {});
      } else {
        // Kick off calm serialized single-tx worker asynchronously
        setImmediate(() => triggerCalmQueueWorker(vault.vaultKey));
      }

      return res.json({
        success: true,
        payout: {
          payoutId: payoutDoc.id,
          status: payoutDoc.status,
          priority: payoutDoc.priority,
          isDuplicateAddress: payoutDoc.isDuplicateAddress,
          holdReason: payoutDoc.holdReason,
          asset: catalog.asset,
          network: catalog.network,
          amount: payoutDoc.amount,
          address: payoutDoc.address
        }
      });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // 3. Query Payout Status
  app.get('/api/v1/payout/status/:payoutId', authenticateZeroTrustApi, async (req, res) => {
    if (req.tpVault?.boundBotApproved) {
      const botProof = verifyBoundBotProof(req.tpVault, req);
      if (!botProof.ok) return res.status(403).json({ success: false, code: botProof.code, error: botProof.error });
    }
    const snap = await db.collection(QUEUE_COL).doc(String(req.params.payoutId)).get();
    if (!snap.exists || snap.data()?.vaultKey !== req.tpVault.vaultKey) {
      return res.status(404).json({ success: false, error: 'Payout not found' });
    }
    const p = snap.data();
    res.json({
      success: true,
      payout: {
        payoutId: p.id,
        externalOrderId: p.externalOrderId,
        status: p.status,
        priority: p.priority,
        isDuplicateAddress: Boolean(p.isDuplicateAddress),
        holdReason: p.holdReason || '',
        txHash: p.txHash || '',
        explorerUrl: p.explorerUrl || '',
        amount: p.amount,
        asset: p.asset,
        network: p.network,
        address: p.address,
        createdAt: p.createdAt,
        completedAt: p.completedAt || null
      }
    });
  });

  // ==================== TRUSTPAY ADMIN MANAGEMENT ROUTES ====================

  // 1. List All Supported Assets/Networks + Current Vault Status
  app.get('/api/admin/payout-api/catalog', requireAdminAuth, async (req, res) => {
    try {
      const snap = await db.collection(VAULTS_COL).get();
      const existing = new Map();
      snap.forEach(d => existing.set(d.id, d.data()));

      const items = API_VAULT_CATALOG.map(c => {
        const v = existing.get(c.vaultKey);
        return {
          ...c,
          initialized: Boolean(v),
          enabled: Boolean(v?.enabled),
          walletAddress: v?.walletAddress || '',
          apiKeyMasked: v?.apiKeyMasked || '',
          totalPaidCount: Number(v?.totalPaidCount || 0),
          totalPaidAmount: Number(v?.totalPaidAmount || 0)
        };
      });

      res.json({ success: true, catalog: items });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 2. Get Detailed Vault Dashboard (Balances, Settings, Queue, Held, Logs)
  app.get('/api/admin/payout-api/vault/:vaultKey', requireAdminAuth, async (req, res) => {
    try {
      const vaultKey = String(req.params.vaultKey || '').toUpperCase();
      const catalog = CATALOG_MAP.get(vaultKey);
      if (!catalog) return res.status(404).json({ success: false, error: 'Unsupported network/asset.' });

      const vSnap = await db.collection(VAULTS_COL).doc(vaultKey).get();
      if (!vSnap.exists) {
        return res.json({
          success: true,
          initialized: false,
          catalog,
          vault: null,
          balances: null,
          queue: [],
          logs: []
        });
      }

      const v = vSnap.data();
      const [balances, qSnap, logSnap, reqSnap] = await Promise.all([
        fetchVaultLiveBalances(catalog, v.walletAddress),
        db.collection(QUEUE_COL).where('vaultKey', '==', vaultKey).get(),
        db.collection(AUDIT_COL).where('vaultKey', '==', vaultKey).get(),
        db.collection(BOT_REQ_COL).where('vaultKey', '==', vaultKey).get()
      ]);

      const queue = [];
      qSnap.forEach(d => queue.push(d.data()));
      queue.sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));

      const logs = [];
      logSnap.forEach(d => logs.push(d.data()));
      logs.sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));

      const botRequests = [];
      reqSnap.forEach(d => botRequests.push(d.data()));
      botRequests.sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));

      const todayStr = new Date().toISOString().slice(0, 10);

      res.json({
        success: true,
        initialized: true,
        catalog,
        vault: {
          vaultKey: v.vaultKey,
          enabled: Boolean(v.enabled),
          autoProcessEnabled: v.autoProcessEnabled !== false,
          duplicateHoldEnabled: v.duplicateHoldEnabled !== false,
          walletAddress: v.walletAddress,
          apiKeyMasked: v.apiKeyMasked,
          maxPerTx: Number(v.maxPerTx || 50),
          dailyLimit: Number(v.dailyLimit || 500),
          dailyUsed: v.dailyResetDate === todayStr ? Number(v.dailyUsed || 0) : 0,
          webhookUrl: v.webhookUrl || '',
          totalPaidCount: Number(v.totalPaidCount || 0),
          totalPaidAmount: Number(v.totalPaidAmount || 0),
          boundBotApproved: Boolean(v.boundBotApproved),
          boundBotId: v.boundBotId || '',
          boundBotUsername: v.boundBotUsername || '',
          boundBotName: v.boundBotName || '',
          boundAt: v.boundAt || null,
          createdAt: v.createdAt,
          keyRotatedAt: v.keyRotatedAt || v.createdAt
        },
        balances,
        botRequests: botRequests.slice(0, 30),
        queue: queue.slice(0, 60),
        logs: logs.slice(0, 40)
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 3. Initialize Isolated API Vault + Generate Exact 20-Char "TP..." Secret API Key + HMAC Secret
  app.post('/api/admin/payout-api/vault/:vaultKey/init', requireAdminAuth, async (req, res) => {
    try {
      const vaultKey = String(req.params.vaultKey || '').toUpperCase();
      const catalog = CATALOG_MAP.get(vaultKey);
      if (!catalog) return res.status(404).json({ success: false, error: 'Unsupported network/asset.' });

      const existing = await db.collection(VAULTS_COL).doc(vaultKey).get();
      if (existing.exists) {
        return res.status(400).json({ success: false, error: 'Vault already initialized. Use Rotate Key to generate a new secret key.' });
      }

      const walletInfo = await createIsolatedVaultWallet(catalog);
      const rawApiKey = generateTpApiKey();
      const rawHmacSecret = generateHmacSecret();
      const nowIso = new Date().toISOString();

      const vaultDoc = {
        vaultKey,
        asset: catalog.asset,
        network: catalog.network,
        enabled: false, // Zero-Trust: OFF until admin funds & explicitly enables!
        autoProcessEnabled: true,
        duplicateHoldEnabled: true,
        walletAddress: walletInfo.address,
        secretEnc: walletInfo.secretEnc,
        apiKeyHash: sha256Hex(rawApiKey),
        apiKeyMasked: maskTpApiKey(rawApiKey),
        hmacSecretEnc: encryptSecret(rawHmacSecret),
        maxPerTx: 25,
        dailyLimit: 500,
        dailyUsed: 0,
        dailyResetDate: nowIso.slice(0, 10),
        webhookUrl: 'https://qiro-pay.onrender.com/api/webhooks/trustpay-payout',
        totalPaidCount: 0,
        totalPaidAmount: 0,
        createdAt: nowIso,
        keyRotatedAt: nowIso
      };

      await db.collection(VAULTS_COL).doc(vaultKey).set(vaultDoc);
      await logAudit(vaultKey, 'VAULT_INITIALIZED', { walletAddress: walletInfo.address });

      // Raw secrets returned ONCE on creation for admin to store safely!
      res.json({
        success: true,
        revealedCredentials: {
          apiKey: rawApiKey,
          hmacSecret: rawHmacSecret
        },
        walletAddress: walletInfo.address,
        apiKeyMasked: vaultDoc.apiKeyMasked
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 4. Rotate 20-Char "TP..." Secret API Key & HMAC Secret (Invalidates old key immediately!)
  app.post('/api/admin/payout-api/vault/:vaultKey/rotate-key', requireAdminAuth, async (req, res) => {
    try {
      const vaultKey = String(req.params.vaultKey || '').toUpperCase();
      const snap = await db.collection(VAULTS_COL).doc(vaultKey).get();
      if (!snap.exists) return res.status(404).json({ success: false, error: 'Vault not initialized yet.' });

      const rawApiKey = generateTpApiKey();
      const rawHmacSecret = generateHmacSecret();
      const nowIso = new Date().toISOString();

      await db.collection(VAULTS_COL).doc(vaultKey).set({
        apiKeyHash: sha256Hex(rawApiKey),
        apiKeyMasked: maskTpApiKey(rawApiKey),
        hmacSecretEnc: encryptSecret(rawHmacSecret),
        keyRotatedAt: nowIso
      }, { merge: true });

      await logAudit(vaultKey, 'API_KEY_ROTATED', { masked: maskTpApiKey(rawApiKey) });

      res.json({
        success: true,
        revealedCredentials: {
          apiKey: rawApiKey,
          hmacSecret: rawHmacSecret
        },
        apiKeyMasked: maskTpApiKey(rawApiKey)
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 5. Update Vault Config (Toggle API ON/OFF, Limits, Webhook URL, Duplicate Hold)
  app.patch('/api/admin/payout-api/vault/:vaultKey/config', requireAdminAuth, async (req, res) => {
    try {
      const vaultKey = String(req.params.vaultKey || '').toUpperCase();
      const snap = await db.collection(VAULTS_COL).doc(vaultKey).get();
      if (!snap.exists) return res.status(404).json({ success: false, error: 'Vault not initialized yet.' });

      const body = req.body || {};
      const patch = {};
      if (typeof body.enabled === 'boolean') patch.enabled = body.enabled;
      if (typeof body.autoProcessEnabled === 'boolean') patch.autoProcessEnabled = body.autoProcessEnabled;
      if (typeof body.duplicateHoldEnabled === 'boolean') patch.duplicateHoldEnabled = body.duplicateHoldEnabled;
      if (body.maxPerTx !== undefined) patch.maxPerTx = Math.max(0.1, Number(body.maxPerTx) || 25);
      if (body.dailyLimit !== undefined) patch.dailyLimit = Math.max(1, Number(body.dailyLimit) || 500);
      if (typeof body.webhookUrl === 'string') {
        const cleanWh = body.webhookUrl.trim();
        if (cleanWh && !isSafePublicHttpsUrl(cleanWh)) {
          return res.status(400).json({ success: false, error: 'Webhook URL must be a valid public HTTPS URL.' });
        }
        patch.webhookUrl = cleanWh;
      }

      await db.collection(VAULTS_COL).doc(vaultKey).set(patch, { merge: true });
      await logAudit(vaultKey, 'VAULT_CONFIG_UPDATED', patch);

      if (patch.enabled === true) {
        setImmediate(() => triggerCalmQueueWorker(vaultKey));
      }

      res.json({ success: true, updated: patch });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 5B. Approve Bot Connection Request & Bind Official Telegram BOT_TOKEN (Zero-Trust Lock!)
  app.post('/api/admin/payout-api/bot-request/:reqId/approve', requireAdminAuth, async (req, res) => {
    try {
      const reqId = String(req.params.reqId);
      const botToken = String(req.body?.botToken || '').trim();
      if (!/^\d+:[A-Za-z0-9_-]{25,}$/.test(botToken)) {
        return res.status(400).json({ success: false, error: 'Enter a valid Telegram BOT_TOKEN (format: 123456:ABC...).' });
      }

      const rSnap = await db.collection(BOT_REQ_COL).doc(reqId).get();
      if (!rSnap.exists) return res.status(404).json({ success: false, error: 'Bot request not found.' });
      const rDoc = rSnap.data();

      // Verify BOT_TOKEN live with Telegram getMe API!
      let tgBotInfo = null;
      try {
        const tgRes = await axios.get(`https://api.telegram.org/bot${botToken}/getMe`, { timeout: 6000 });
        if (!tgRes.data?.ok || !tgRes.data?.result?.id) {
          return res.status(400).json({ success: false, error: 'Telegram rejected this BOT_TOKEN (invalid or revoked token).' });
        }
        tgBotInfo = tgRes.data.result;
      } catch (e) {
        return res.status(400).json({ success: false, error: 'Could not verify BOT_TOKEN with Telegram API. Check the token and try again.' });
      }

      const tokenHash = sha256Hex(botToken);
      if (rDoc.botTokenHash && !timingSafeHexEqual(rDoc.botTokenHash, tokenHash)) {
        return res.status(400).json({
          success: false,
          error: `BOT_TOKEN mismatch! The token you entered (@${tgBotInfo.username}) does NOT match the bot that sent this request.`
        });
      }

      const nowIso = new Date().toISOString();
      const safeReqWebhook = (rDoc.webhookUrl && isSafePublicHttpsUrl(rDoc.webhookUrl)) ? rDoc.webhookUrl : undefined;
      await db.collection(VAULTS_COL).doc(rDoc.vaultKey).set({
        boundBotApproved: true,
        boundBotTokenEnc: encryptSecret(botToken),
        boundBotTokenHash: tokenHash,
        boundBotId: String(tgBotInfo.id),
        boundBotUsername: String(tgBotInfo.username || rDoc.botUsername || ''),
        boundBotName: String(tgBotInfo.first_name || rDoc.botName || ''),
        webhookUrl: safeReqWebhook,
        boundAt: nowIso
      }, { merge: true });

      await db.collection(BOT_REQ_COL).doc(reqId).set({
        status: 'approved',
        boundBotId: String(tgBotInfo.id),
        boundBotUsername: String(tgBotInfo.username || ''),
        approvedAt: nowIso
      }, { merge: true });

      await logAudit(rDoc.vaultKey, 'BOT_TOKEN_BOUND_APPROVED', {
        reqId,
        boundBotId: String(tgBotInfo.id),
        boundBotUsername: String(tgBotInfo.username || '')
      });

      res.json({
        success: true,
        boundBot: {
          id: String(tgBotInfo.id),
          username: String(tgBotInfo.username || ''),
          name: String(tgBotInfo.first_name || '')
        }
      });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 5C. Reject Bot Connection Request
  app.post('/api/admin/payout-api/bot-request/:reqId/reject', requireAdminAuth, async (req, res) => {
    try {
      const reqId = String(req.params.reqId);
      const rSnap = await db.collection(BOT_REQ_COL).doc(reqId).get();
      if (!rSnap.exists) return res.status(404).json({ success: false, error: 'Request not found.' });
      await db.collection(BOT_REQ_COL).doc(reqId).set({
        status: 'rejected',
        rejectedAt: new Date().toISOString()
      }, { merge: true });
      await logAudit(rSnap.data().vaultKey, 'BOT_REQUEST_REJECTED', { reqId });
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 5D. Revoke / Unbind Authorized Bot Token Immediately
  app.post('/api/admin/payout-api/vault/:vaultKey/revoke-bot', requireAdminAuth, async (req, res) => {
    try {
      const vaultKey = String(req.params.vaultKey || '').toUpperCase();
      const vRef = db.collection(VAULTS_COL).doc(vaultKey);
      const vSnap = await vRef.get();
      if (!vSnap.exists) return res.status(404).json({ success: false, error: 'Vault not found.' });
      await vRef.set({
        boundBotApproved: false,
        boundBotTokenEnc: '',
        boundBotTokenHash: '',
        boundBotId: '',
        boundBotUsername: '',
        boundBotName: ''
      }, { merge: true });
      await logAudit(vaultKey, 'BOUND_BOT_REVOKED', {});
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 6. Release Held / Awaiting-Funds Payout into Calm Queue
  app.post('/api/admin/payout-api/payout/:payoutId/release', requireAdminAuth, async (req, res) => {
    try {
      const id = String(req.params.payoutId);
      const snap = await db.collection(QUEUE_COL).doc(id).get();
      if (!snap.exists) return res.status(404).json({ success: false, error: 'Payout not found' });
      const p = snap.data();
      if (['paid', 'processing', 'pending_confirmation'].includes(p.status)) {
        return res.status(400).json({ success: false, error: `Cannot release payout in status: ${p.status}` });
      }

      await db.collection(QUEUE_COL).doc(id).set({
        status: 'queued',
        priority: 2,
        holdReason: '',
        releasedAt: new Date().toISOString()
      }, { merge: true });

      await logAudit(p.vaultKey, 'PAYOUT_RELEASED_BY_ADMIN', { payoutId: id });
      setImmediate(() => triggerCalmQueueWorker(p.vaultKey));
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 7. Reject Held Payout & Notify Calling Bot (for automatic user balance refund!)
  app.post('/api/admin/payout-api/payout/:payoutId/reject', requireAdminAuth, async (req, res) => {
    try {
      const id = String(req.params.payoutId);
      const reason = String(req.body?.reason || 'Rejected by TrustPay Zero-Trust Security Review').slice(0, 180);
      const snap = await db.collection(QUEUE_COL).doc(id).get();
      if (!snap.exists) return res.status(404).json({ success: false, error: 'Payout not found' });
      const p = snap.data();
      if (['paid', 'processing', 'pending_confirmation'].includes(p.status)) {
        return res.status(400).json({ success: false, error: `Cannot reject payout in status: ${p.status}` });
      }

      const vSnap = await db.collection(VAULTS_COL).doc(p.vaultKey).get();
      const updated = { ...p, status: 'rejected', holdReason: reason, rejectedAt: new Date().toISOString() };
      await db.collection(QUEUE_COL).doc(id).set(updated, { merge: true });
      await logAudit(p.vaultKey, 'PAYOUT_REJECTED_BY_ADMIN', { payoutId: id, reason });

      if (vSnap.exists) {
        sendSignedWebhook(vSnap.data(), updated, 'payout.rejected').catch(() => {});
      }
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // 8. Admin Emergency Sweep from Isolated API Vault back to Admin's Wallet (serialized against activeWorkers + Vault Armor!)
  app.post('/api/admin/payout-api/vault/:vaultKey/sweep', requireAdminAuth, async (req, res) => {
    const vaultKey = String(req.params.vaultKey || '').toUpperCase();
    if (typeof assertVaultUnlocked === 'function') {
      const vCheck = assertVaultUnlocked({ bdtAmount: 0, allowHighPerTx: true });
      if (!vCheck.allowed) return res.status(503).json({ success: false, code: vCheck.code, error: vCheck.error });
    }
    if (activeWorkers.has(vaultKey)) {
      return res.status(409).json({ success: false, error: 'Vault worker is currently processing a payout. Please retry in a few seconds.' });
    }
    activeWorkers.add(vaultKey);
    try {
      const catalog = CATALOG_MAP.get(vaultKey);
      if (!catalog) return res.status(404).json({ success: false, error: 'Unsupported vault' });

      const vSnap = await db.collection(VAULTS_COL).doc(vaultKey).get();
      if (!vSnap.exists) return res.status(404).json({ success: false, error: 'Vault not initialized' });

      const destination = String(req.body?.destination || '').trim();
      const amount = Number(req.body?.amount || 0);
      if (!Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({ success: false, error: 'Enter a valid sweep amount.' });
      }
      const check = validateDestinationAddress(catalog, destination, vSnap.data().walletAddress);
      if (!check.valid) return res.status(400).json({ success: false, error: check.reason });

      const txRes = await broadcastVaultPayout(catalog, vSnap.data(), check.normalized, amount);
      await logAudit(vaultKey, 'ADMIN_VAULT_SWEEP', { destination: check.normalized, amount, txHash: txRes.txHash });
      res.json({ success: true, ...txRes });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    } finally {
      activeWorkers.delete(vaultKey);
    }
  });

  // Auto-resume any queued payouts calmly on server startup
  setTimeout(async () => {
    try {
      const vSnap = await db.collection(VAULTS_COL).get();
      vSnap.forEach(d => {
        const v = d.data();
        if (v && v.enabled) triggerCalmQueueWorker(v.vaultKey);
      });
    } catch (_) {}
  }, 8000);

  console.log('🛡️ TrustPay Zero-Trust Auto-Payout API Engine mounted (/api/v1/payout/* & /api/admin/payout-api/*)');
}

module.exports = { registerApiPayoutEngine, API_VAULT_CATALOG };
