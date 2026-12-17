const crypto = require('crypto');
const { mnemonicNew, mnemonicToPrivateKey } = require('@ton/crypto');
const { WalletContractV4 } = require('@ton/ton');
const { getSupabaseFirestore, FieldValue } = require('./supabase_firestore_engine');

let cachedWalletKey = null;
function getBotWalletEncryptionKey() {
    if (cachedWalletKey) return cachedWalletKey;
    const raw = String(
        process.env.TP_BOT_TON_WALLET_KEK ||
        process.env.TP_API_MASTER_KEY ||
        process.env.TP_USDT_VAULT_MASTER_KEY ||
        process.env.BOT_EVM_PRIVATE_KEY ||
        process.env.EVM_PRIVATE_KEY ||
        ''
    ).trim();
    if (!raw || raw.length < 16) return null;
    cachedWalletKey = crypto.hkdfSync(
        'sha256',
        Buffer.from(raw, 'utf8'),
        Buffer.from('trustpay-bot-ton-wallet-salt-v2', 'utf8'),
        Buffer.from('bot-ton-mnemonic-aes-256-gcm', 'utf8'),
        32
    );
    return cachedWalletKey;
}

function encryptMnemonics(wordsArray) {
    const key = getBotWalletEncryptionKey();
    if (!key) return null;
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(Buffer.from('config/botWallet', 'utf8'));
    const pt = JSON.stringify(wordsArray);
    const ct = Buffer.concat([cipher.update(pt, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `v2:${iv.toString('hex')}:${tag.toString('hex')}:${ct.toString('hex')}`;
}

function decryptMnemonics(payload) {
    const key = getBotWalletEncryptionKey();
    if (!key || typeof payload !== 'string' || !payload.startsWith('v2:')) return null;
    const parts = payload.split(':');
    if (parts.length !== 4) return null;
    const iv = Buffer.from(parts[1], 'hex');
    const tag = Buffer.from(parts[2], 'hex');
    const ct = Buffer.from(parts[3], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAAD(Buffer.from('config/botWallet', 'utf8'));
    decipher.setAuthTag(tag);
    const pt = Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
    const parsed = JSON.parse(pt);
    return Array.isArray(parsed) && parsed.length >= 12 ? parsed : null;
}

// Singleton initialization promise prevents concurrent cold-start mnemonic overwrite races
let walletInitPromise = null;

async function getOrCreateBotWallet() {
    if (!walletInitPromise) {
        walletInitPromise = (async () => {
            const { db } = getSupabaseFirestore();
            const docRef = db.collection('config').doc('botWallet');
            // Fail-closed live DB read (never fall back to empty RAM mirror on transient DB error!)
            const doc = await db.runTransaction(async (tx) => tx.get(docRef), 'config:botWallet');

            let mnemonics = null;
            if (doc.exists) {
                const d = doc.data() || {};
                if (typeof d.mnemonicsEnc === 'string' && d.mnemonicsEnc.startsWith('v2:')) {
                    try {
                        mnemonics = decryptMnemonics(d.mnemonicsEnc);
                    } catch (decErr) {
                        throw new Error(`SECURITY_FATAL: Failed to decrypt existing config/botWallet (${decErr.message}). Refusing to overwrite production wallet seed!`);
                    }
                    if (!mnemonics) {
                        throw new Error('SECURITY_FATAL: Existing config/botWallet decrypted to invalid payload. Refusing to overwrite production wallet seed!');
                    }
                } else if (Array.isArray(d.mnemonics) && d.mnemonics.length >= 12) {
                    mnemonics = d.mnemonics;
                    // Transparently auto-migrate legacy plaintext mnemonic to AES-256-GCM encrypted storage
                    const enc = encryptMnemonics(mnemonics);
                    if (enc) {
                        await docRef.set({
                            mnemonicsEnc: enc,
                            mnemonics: FieldValue.delete(),
                            encryptedAt: Date.now()
                        }, { merge: true }).catch(() => {});
                    }
                } else {
                    // Document exists in DB with unknown/corrupted schema — NEVER overwrite a production wallet doc!
                    throw new Error('SECURITY_FATAL: Existing config/botWallet document is malformed. Refusing to generate/overwrite seed!');
                }
            }

            if (!mnemonics) {
                mnemonics = await mnemonicNew();
                const enc = encryptMnemonics(mnemonics);
                if (enc) {
                    await docRef.set({ mnemonicsEnc: enc, createdAt: Date.now() });
                } else {
                    throw new Error('SECURITY_FATAL: Cannot persist bot wallet without TP_BOT_TON_WALLET_KEK / TP_API_MASTER_KEY / BOT_EVM_PRIVATE_KEY encryption secret.');
                }
            }

            const keyPair = await mnemonicToPrivateKey(mnemonics);
            const workchain = 0;
            const wallet = WalletContractV4.create({ workchain, publicKey: keyPair.publicKey });

            return {
                address: wallet.address.toString({ testOnly: false }),
                wallet,
                keyPair
            };
        })().catch((err) => {
            walletInitPromise = null;
            throw err;
        });
    }
    return walletInitPromise;
}

module.exports = { getOrCreateBotWallet };
