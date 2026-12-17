/**
 * ============================================================================
 * TRUSTPAY 100% FREE GOOGLE AUTHENTICATOR 2FA ENGINE (RFC 6238 TOTP)
 * ============================================================================
 * - Zero paid APIs, zero external dependencies, pure Node.js `crypto` HMAC-SHA1.
 * - Compatible with Google Authenticator, Authy, Microsoft Authenticator, 1Password.
 * - Includes AES-256-GCM secret encryption, ±1 step (30s) clock-skew window,
 *   replay prevention (single-use per time-step), and 8 One-Time Backup Codes.
 */

const crypto = require('crypto');

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const usedTotpSlots = new Map(); // `${scope}:${secretHash}:${counter}` -> expiresAt

setInterval(() => {
    const now = Date.now();
    for (const [k, exp] of usedTotpSlots.entries()) {
        if (now > exp) usedTotpSlots.delete(k);
    }
}, 60000).unref?.();

function getTotpEncKey() {
    const raw = String(
        process.env.TP_VAULT_ENCRYPTION_KEY ||
        process.env.TP_API_MASTER_KEY ||
        process.env.ADMIN_TOKEN_SECRET ||
        process.env.BOT_EVM_PRIVATE_KEY ||
        process.env.BOT_TOKEN ||
        'tp-totp-local-dev-key-2026'
    ).trim();
    return crypto.hkdfSync(
        'sha256',
        Buffer.from(raw, 'utf8'),
        Buffer.from('trustpay-totp-aes256-salt-v1', 'utf8'),
        Buffer.from('totp-secret-encryption', 'utf8'),
        32
    );
}

function base32Encode(buf) {
    let bits = 0;
    let value = 0;
    let output = '';
    for (let i = 0; i < buf.length; i++) {
        value = (value << 8) | buf[i];
        bits += 8;
        while (bits >= 5) {
            output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
            bits -= 5;
        }
    }
    if (bits > 0) {
        output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
    }
    return output;
}

function base32Decode(str) {
    const clean = String(str || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
    let bits = 0;
    let value = 0;
    const out = [];
    for (let i = 0; i < clean.length; i++) {
        const idx = BASE32_ALPHABET.indexOf(clean[i]);
        if (idx < 0) continue;
        value = (value << 5) | idx;
        bits += 5;
        if (bits >= 8) {
            out.push((value >>> (bits - 8)) & 0xff);
            bits -= 8;
        }
    }
    return Buffer.from(out);
}

function generateTotpSecret(byteLen = 20) {
    return base32Encode(crypto.randomBytes(byteLen));
}

function encryptTotpSecret(base32Secret, aad = 'totp') {
    const key = getTotpEncKey();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(Buffer.from(String(aad), 'utf8'));
    const ct = Buffer.concat([cipher.update(String(base32Secret), 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `t1:${iv.toString('hex')}:${tag.toString('hex')}:${ct.toString('hex')}`;
}

function decryptTotpSecret(encPayload, aad = 'totp') {
    if (!encPayload || typeof encPayload !== 'string' || !encPayload.startsWith('t1:')) return null;
    try {
        const parts = encPayload.split(':');
        if (parts.length !== 4) return null;
        const key = getTotpEncKey();
        const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(parts[1], 'hex'));
        decipher.setAAD(Buffer.from(String(aad), 'utf8'));
        decipher.setAuthTag(Buffer.from(parts[2], 'hex'));
        return Buffer.concat([decipher.update(Buffer.from(parts[3], 'hex')), decipher.final()]).toString('utf8');
    } catch (_) {
        return null;
    }
}

function computeHotp(secretBuf, counter, digits = 6) {
    const ctrBuf = Buffer.alloc(8);
    const hi = Math.floor(counter / 0x100000000);
    const lo = counter >>> 0;
    ctrBuf.writeUInt32BE(hi, 0);
    ctrBuf.writeUInt32BE(lo, 4);
    const hmac = crypto.createHmac('sha1', secretBuf).update(ctrBuf).digest();
    const offset = hmac[hmac.length - 1] & 0x0f;
    const binCode =
        ((hmac[offset] & 0x7f) << 24) |
        ((hmac[offset + 1] & 0xff) << 16) |
        ((hmac[offset + 2] & 0xff) << 8) |
        (hmac[offset + 3] & 0xff);
    return String(binCode % Math.pow(10, digits)).padStart(digits, '0');
}

function verifyTotpCode(base32Secret, rawCode, { scope = 'global', windowSteps = 1, allowReplay = false } = {}) {
    const cleanCode = String(rawCode || '').replace(/\s+/g, '').trim();
    if (!/^\d{6}$/.test(cleanCode) || !base32Secret) return false;
    const secretBuf = base32Decode(base32Secret);
    if (secretBuf.length < 10) return false;
    const nowStep = Math.floor(Date.now() / 30000);
    const secFp = crypto.createHash('sha256').update(secretBuf).digest('hex').slice(0, 16);

    for (let delta = -windowSteps; delta <= windowSteps; delta++) {
        const step = nowStep + delta;
        const expected = computeHotp(secretBuf, step, 6);
        const a = Buffer.from(cleanCode, 'utf8');
        const b = Buffer.from(expected, 'utf8');
        if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
            const replayKey = `${scope}:${secFp}:${step}`;
            if (!allowReplay && usedTotpSlots.has(replayKey)) {
                return false; // Replay blocked!
            }
            if (!allowReplay) {
                usedTotpSlots.set(replayKey, Date.now() + 95000);
            }
            return true;
        }
    }
    return false;
}

function buildOtpAuthUri({ secret, accountName, issuer = 'TrustPay' }) {
    const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(String(accountName || 'User'))}`;
    return `otpauth://totp/${label}?secret=${encodeURIComponent(secret)}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

function buildQrImageUrl(otpauthUri) {
    // Clean Google/QRServer compatible image URL for scanning in Google Authenticator
    return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=10&data=${encodeURIComponent(otpauthUri)}`;
}

function generateBackupRecoveryCodes(count = 8) {
    const plain = [];
    const hashes = [];
    const pepper = getTotpEncKey().toString('hex').slice(0, 24);
    for (let i = 0; i < count; i++) {
        const raw = crypto.randomBytes(4).toString('hex').toUpperCase();
        const code = `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
        plain.push(code);
        hashes.push(crypto.createHmac('sha256', pepper).update(code).digest('hex'));
    }
    return { plain, hashes };
}

function consumeBackupRecoveryCode(inputCode, storedHashes = []) {
    const clean = String(inputCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length !== 8 || !Array.isArray(storedHashes) || storedHashes.length === 0) {
        return { matched: false, remainingHashes: storedHashes };
    }
    const formatted = `${clean.slice(0, 4)}-${clean.slice(4, 8)}`;
    const pepper = getTotpEncKey().toString('hex').slice(0, 24);
    const calcHash = crypto.createHmac('sha256', pepper).update(formatted).digest('hex');
    const calcBuf = Buffer.from(calcHash, 'hex');

    let matchedIdx = -1;
    for (let i = 0; i < storedHashes.length; i++) {
        const h = String(storedHashes[i] || '');
        if (h.length !== calcHash.length) continue;
        const hBuf = Buffer.from(h, 'hex');
        if (hBuf.length === calcBuf.length && crypto.timingSafeEqual(calcBuf, hBuf)) {
            matchedIdx = i;
            break;
        }
    }
    if (matchedIdx < 0) return { matched: false, remainingHashes: storedHashes };
    const remainingHashes = storedHashes.filter((_, idx) => idx !== matchedIdx);
    return { matched: true, remainingHashes };
}

module.exports = {
    generateTotpSecret,
    encryptTotpSecret,
    decryptTotpSecret,
    verifyTotpCode,
    buildOtpAuthUri,
    buildQrImageUrl,
    generateBackupRecoveryCodes,
    consumeBackupRecoveryCode
};
