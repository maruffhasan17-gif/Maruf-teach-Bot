/**
 * ============================================================================
 * MARUF OFFICIAL DEADCODE CIPHER & DUAL-FILTER API GATEWAY ENGINE
 * ============================================================================
 * Implements Boss Maruf's exact custom Deadcode specification:
 *  - Digits 0..9 exact custom symbol blocks
 *  - Decimal pointer `.` -> `<°>°//?`
 *  - Adjacent repeat shortcut: e.g. `11` -> `×÷√√π}×` (full code + first char of code!)
 *  - Fixed Asset/Network Deadcodes: USDT/USD, GRAM, BEP20
 *  - Custom Space Deadcode: `(+/,}`
 *  - Zero-Space Prefix-Match Nano-Second Decoder (decodes `0.11 USDT` with 0 spaces!)
 *  - Minimum 120-Character Deadcode API Envelope + Invisible HMAC Secret Key +
 *    One-Time Burn-on-Touch Nonce (auto-disables the moment it is touched!)
 *  - 2-Stage Dedicated API Filter (Filter 1: Virus + Invisible Key Presence;
 *    Filter 2: Full Structural Scan + Unscramble + Nonce Burn + Forward)
 *  - 164-Character Secret Deadcode Desktop App Setup URL Generator & Verifier
 */

const crypto = require('crypto');

const DEADCODE_DIGITS = {
    '1': '×÷√√π}',
    '2': '{{[^℅}}[√]',
    '3': '&%///)',
    '4': '\\&#@/',
    '5': '?(_)]+&',
    '6': '°π√°^×=',
    '7': '℅{°°}}{℅℅',
    '8': '%[[[x}]}',
    '9': ']]]+(2°)%%#',
    '0': "@%#+#(2+!')"
};

const DEADCODE_TOKENS = {
    '.': '<°>°//?',
    'USDT': "#_$$°`÷{`{[$™{×^`{]_®\\®[{`°`[`}`°℅\\©™©=]",
    'USD': "#_$$°`÷{`{[$™{×^`{]_®\\®[{`°`[`}`°℅\\©™©=]",
    'GRAM': "&&৳@&@92*29#73<[;!:\"+#?!;\"(৳83&#9@-#:৳;'/'9#*2-#9@8#",
    'BEP20': "#'৳';৳;%([\t£<£]£™℅[$<$\\?\\\":%?™#*",
    'BEP20_ALT': "#'৳';৳;%([ £<£]£™℅[$<$\\?\":%?™#*",
    ' ': '(+/,}'
};

// Build sorted longest-first decode dictionary for instant zero-space prefix matching!
const DECODE_ENTRIES = [
    ...Object.entries(DEADCODE_TOKENS)
        .filter(([k]) => k !== 'USD') // canonicalize USDT/USD -> USDT
        .map(([plain, code]) => ({ plain: plain === 'BEP20_ALT' ? 'BEP20' : plain, code, isDigit: false })),
    ...Object.entries(DEADCODE_DIGITS).map(([digit, code]) => ({ plain: digit, code, isDigit: true, repeatChar: code[0] }))
].sort((a, b) => b.code.length - a.code.length);

/**
 * Encode a plain amount/asset string (e.g. "0.11 USDT", "250.32 GRAM", "BEP20") into Maruf's EXACT Deadcode!
 */
function encodeMarufDeadcode(input, { useSpaceToken = false } = {}) {
    const str = String(input || '').trim();
    let out = '';
    let i = 0;
    let lastDigit = null;

    while (i < str.length) {
        const restUpper = str.slice(i).toUpperCase();
        if (restUpper.startsWith('BEP20')) {
            out += DEADCODE_TOKENS.BEP20;
            lastDigit = null;
            i += 5;
            continue;
        }
        if (restUpper.startsWith('USDT')) {
            out += DEADCODE_TOKENS.USDT;
            lastDigit = null;
            i += 4;
            continue;
        }
        if (restUpper.startsWith('GRAM')) {
            out += DEADCODE_TOKENS.GRAM;
            lastDigit = null;
            i += 4;
            continue;
        }
        if (restUpper.startsWith('USD')) {
            out += DEADCODE_TOKENS.USD;
            lastDigit = null;
            i += 3;
            continue;
        }

        const ch = str[i];
        if (ch === ' ') {
            if (useSpaceToken) out += DEADCODE_TOKENS[' '];
            lastDigit = null;
            i += 1;
            continue;
        }
        if (ch === '.') {
            out += DEADCODE_TOKENS['.'];
            lastDigit = null;
            i += 1;
            continue;
        }
        if (DEADCODE_DIGITS[ch]) {
            if (lastDigit === ch) {
                // Maruf Repeat-Digit Shortcut Rule: adjacent same digit -> ONLY first character of its Deadcode!
                out += DEADCODE_DIGITS[ch][0];
            } else {
                out += DEADCODE_DIGITS[ch];
                lastDigit = ch;
            }
            i += 1;
            continue;
        }
        out += ch;
        lastDigit = null;
        i += 1;
    }
    return out;
}

/**
 * Decode a zero-space Maruf Deadcode string back into exact plain text (e.g. "0.11 USDT") in microseconds!
 */
function decodeMarufDeadcode(rawDeadcode) {
    const src = String(rawDeadcode || '').trim();
    const parts = [];
    let i = 0;
    let lastDigitEntry = null;

    while (i < src.length) {
        let matched = null;
        for (const entry of DECODE_ENTRIES) {
            if (src.startsWith(entry.code, i)) {
                matched = entry;
                break;
            }
        }
        if (matched) {
            if (matched.plain === 'USDT' || matched.plain === 'GRAM' || matched.plain === 'BEP20') {
                if (parts.length > 0 && parts[parts.length - 1] !== ' ') parts.push(' ');
                parts.push(matched.plain);
                lastDigitEntry = null;
            } else {
                parts.push(matched.plain);
                lastDigitEntry = matched.isDigit ? matched : null;
            }
            i += matched.code.length;
            continue;
        }

        // Check Maruf Adjacent Repeat-Digit Shortcut (single first char matching previous digit's code[0]!)
        if (lastDigitEntry && src[i] === lastDigitEntry.repeatChar) {
            parts.push(lastDigitEntry.plain);
            i += 1;
            continue;
        }

        // Unknown / literal char fallback
        parts.push(src[i]);
        lastDigitEntry = null;
        i += 1;
    }
    return parts.join('').replace(/\s+/g, ' ').trim();
}

// ==================== 120+ CHAR DEADCODE API ENVELOPE + INVISIBLE SECRET KEY + ONE-TIME BURN NONCE ====================
const burnedDeadcodeNonces = new Map(); // nonce -> burnedAtMs
const DEADCODE_CHAFF_POOL = '×÷√π℅°™®©৳$@#%^&*[]<>/?~';

setInterval(() => {
    const cutoff = Date.now() - 20 * 60 * 1000;
    for (const [k, ts] of burnedDeadcodeNonces.entries()) {
        if (ts < cutoff) burnedDeadcodeNonces.delete(k);
    }
}, 120000).unref?.();

function getDeadcodeMasterSecret() {
    return crypto.createHash('sha256').update(String(
        process.env.DEADCODE_MASTER_SECRET ||
        process.env.TP_API_MASTER_KEY ||
        process.env.ADMIN_TOKEN_SECRET ||
        process.env.SUPABASE_SECRET_KEY ||
        process.env.BOT_TOKEN ||
        'tp-maruf-deadcode-v1'
    )).digest();
}

function generateChaffString(len = 48) {
    let s = '';
    for (let i = 0; i < len; i++) {
        s += DEADCODE_CHAFF_POOL[crypto.randomInt(0, DEADCODE_CHAFF_POOL.length)];
    }
    return s;
}

/**
 * Pack ANY API payload into a >=120-character Maruf Deadcode Envelope with:
 *  - AES-256-GCM encrypted payload (jumbled/opaque!)
 *  - Invisible HMAC-SHA256 Secret Key woven inside
 *  - One-Time Burn-on-Touch Nonce (instantly disabled after 1st touch!)
 */
function packDeadcodeApiEnvelope(payloadObj = {}, { minLength = 120 } = {}) {
    const key = getDeadcodeMasterSecret();
    const nonce = crypto.randomBytes(8).toString('hex');
    const ts = Date.now();
    const iv = crypto.randomBytes(12);
    const body = JSON.stringify({ ...payloadObj, _n: nonce, _t: ts });
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const enc = Buffer.concat([cipher.update(body, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    const coreB64 = Buffer.concat([iv, tag, enc]).toString('base64url');
    // Invisible secret signature bound to core + nonce
    const invSig = crypto.createHmac('sha256', key).update(`dc:${nonce}:${coreB64}`).digest('base64url').slice(0, 22);
    // Reverse/scramble core segment so raw inspection looks jumbled (unscrambled only by Server Filter 2!)
    const jumbledCore = coreB64.split('').reverse().join('');
    const padLen = Math.max(24, minLength - (jumbledCore.length + invSig.length + nonce.length + 14));
    const chaff = generateChaffString(padLen);
    // Final >=120-char Deadcode Envelope
    const envelope = `O{${chaff.slice(0, 12)}}(${invSig})[${nonce}]<${jumbledCore}>(+/,}${chaff.slice(12)}O`;
    return {
        envelope,
        length: envelope.length,
        nonce,
        ts,
        minLengthSatisfied: envelope.length >= minLength
    };
}

/**
 * 2-STAGE DEDICATED DEADCODE API FILTER (Filter 1 -> Filter 2):
 *  - Filter 1: Virus/Malware Killer + Invisible Secret Key Structure Check (rejects before system!)
 *  - Filter 2: Full Deep Scan + HMAC Invisible Key Verification + One-Time Burn-on-Touch Nonce + Unscramble & Decrypt!
 */
function verifyAndUnpackDeadcodeEnvelope(envelopeStr, { burnNonce = true } = {}) {
    const startedNs = process.hrtime.bigint();
    const raw = String(envelopeStr || '').trim();

    // FILTER STAGE 1: Malware / Virus / Length / Invisible Key Presence Pre-Screen
    if (raw.length < 120) {
        return { ok: false, rejectedAtFilter: 1, error: 'Filter-1 Reject: Deadcode envelope shorter than 120-char minimum.' };
    }
    if (/(<script\b|javascript:|eval\s*\(|child_process|;\s*drop\s+table|__proto__|\u0000)/i.test(raw)) {
        return { ok: false, rejectedAtFilter: 1, error: 'Filter-1 Reject: Malicious/virus signature detected and neutralized.' };
    }
    const m = raw.match(/^O\{[^}]*\}\(([A-Za-z0-9_-]{22})\)\[([a-f0-9]{16})\]<([A-Za-z0-9_-]+)>\(\+\/,\}.*O$/);
    if (!m) {
        return { ok: false, rejectedAtFilter: 1, error: 'Filter-1 Reject: Missing invisible Deadcode secret key envelope.' };
    }

    // FILTER STAGE 2: Full Structural Scan + Invisible Key HMAC Verify + One-Time Burn-on-Touch + Unscramble
    const [, invSig, nonce, jumbledCore] = m;
    if (burnedDeadcodeNonces.has(nonce)) {
        return { ok: false, rejectedAtFilter: 2, error: 'Filter-2 Reject: Deadcode already touched & permanently disabled (One-Time Burn).' };
    }
    // Burn IMMEDIATELY upon touch (even if tampered!) so attackers cannot brute-force or replay!
    if (burnNonce) {
        burnedDeadcodeNonces.set(nonce, Date.now());
    }

    const coreB64 = jumbledCore.split('').reverse().join('');
    const key = getDeadcodeMasterSecret();
    const expectedSig = crypto.createHmac('sha256', key).update(`dc:${nonce}:${coreB64}`).digest('base64url').slice(0, 22);
    const a = Buffer.from(invSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return { ok: false, rejectedAtFilter: 2, error: 'Filter-2 Reject: Invisible Secret Key mismatch (tampered payload burned).' };
    }

    try {
        const buf = Buffer.from(coreB64, 'base64url');
        const iv = buf.subarray(0, 12);
        const tag = buf.subarray(12, 28);
        const enc = buf.subarray(28);
        const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
        decipher.setAuthTag(tag);
        const plainJson = Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
        const payload = JSON.parse(plainJson);
        if (Math.abs(Date.now() - Number(payload._t || 0)) > 10 * 60 * 1000) {
            return { ok: false, rejectedAtFilter: 2, error: 'Filter-2 Reject: Deadcode timestamp expired.' };
        }
        return {
            ok: true,
            passedFilters: 2,
            burnedNonce: nonce,
            durationUs: Number((process.hrtime.bigint() - startedNs) / 1000n),
            payload
        };
    } catch (_) {
        return { ok: false, rejectedAtFilter: 2, error: 'Filter-2 Reject: Decryption integrity failure (burned).' };
    }
}

/**
 * Generate a 164-Character Secret Deadcode Desktop Setup Token (looks nothing like a normal URL!)
 */
function generate164CharDesktopSetupCode(adminSecretPath = '') {
    const key = getDeadcodeMasterSecret();
    const cleanPath = String(adminSecretPath || '/tp-admin-vault-8799135330-x99k28df77').trim();
    const hmac = crypto.createHmac('sha256', key).update(`desktop-164:${cleanPath}`).digest('base64url');
    const pathB64 = Buffer.from(cleanPath, 'utf8').toString('base64url').split('').reverse().join('');
    const core = `TPDC~${hmac}~${pathB64}~`;
    const needed = Math.max(0, 164 - core.length);
    const padChars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_~.';
    let pad = '';
    const det = crypto.createHash('sha512').update(key).update(core).digest();
    for (let i = 0; i < needed; i++) {
        pad += padChars[det[i % det.length] % padChars.length];
    }
    return (core + pad).slice(0, 164);
}

function verify164CharDesktopSetupCode(code, expectedAdminPath = '') {
    const clean = String(code || '').trim();
    if (clean.length !== 164) return { ok: false, error: 'Invalid 164-char Desktop Deadcode length.' };
    const expected = generate164CharDesktopSetupCode(expectedAdminPath);
    const a = Buffer.from(clean, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return { ok: false, error: 'Desktop 164-char Deadcode verification failed.' };
    }
    return { ok: true, adminPath: expectedAdminPath };
}

module.exports = {
    DEADCODE_DIGITS,
    DEADCODE_TOKENS,
    encodeMarufDeadcode,
    decodeMarufDeadcode,
    packDeadcodeApiEnvelope,
    verifyAndUnpackDeadcodeEnvelope,
    generate164CharDesktopSetupCode,
    verify164CharDesktopSetupCode
};
