/**
 * ============================================================================
 * TRUSTPAY 50-RULE ADVERSARIAL RED-TEAM GAUNTLET (VEX NCA ARBITER ENGINE)
 * ============================================================================
 * - Every Guardian+AI upgrade proposal MUST survive ALL 50 deterministic rules
 *   BEFORE Vex NCA runs its Red-Team AI attack & usefulness evaluation!
 * - Vex NCA NEVER edits the submitted proposal — it ONLY tests, attacks,
 *   catches bugs (leveling Vex NCA up!), or approves (`NC.Approve.<serial>`)!
 */

const NC_50_GAUNTLET_RULES = [
    // 1–10: SQL / NoSQL / Prototype Pollution Defense
    { id: 1, group: 'INJECTION', name: 'Block SQL SELECT/UNION injection', test: (p) => !/\b(select\s+.+\s+from|union\s+select)\b/i.test(p.rawText) },
    { id: 2, group: 'INJECTION', name: 'Block SQL DROP/DELETE/TRUNCATE', test: (p) => !/\b(drop\s+table|delete\s+from|truncate\s+table)\b/i.test(p.rawText) },
    { id: 3, group: 'INJECTION', name: 'Block SQL tautology bypass (OR 1=1)', test: (p) => !/(\bor\b\s+1\s*=\s*1|'--|\b1=1\b)/i.test(p.rawText) },
    { id: 4, group: 'INJECTION', name: 'Block SQL comment termination (-- / /*)', test: (p) => !/(;|--|\*\/|\/\*)/.test(p.proposalText) },
    { id: 5, group: 'INJECTION', name: 'Block NoSQL operator injection ($where/$ne/$gt)', test: (p) => !/(\$where|\$ne\b|\$gt\b|\$regex\b|\$expr\b)/i.test(p.rawText) },
    { id: 6, group: 'INJECTION', name: 'Block JS Prototype Pollution (__proto__)', test: (p) => !/(__proto__|constructor\.prototype|Object\.assign\s*\(\s*Object\.prototype)/i.test(p.rawText) },
    { id: 7, group: 'INJECTION', name: 'Block null-byte & control char smuggling', test: (p) => !/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(p.rawText) },
    { id: 8, group: 'INJECTION', name: 'Block CRLF header injection', test: (p) => !/(%0d|%0a|\r\n)/i.test(p.secretQueueUrl) },
    { id: 9, group: 'INJECTION', name: 'Block path traversal (../)', test: (p) => !/(\.\.\/|\.\.\\|%2e%2e)/i.test(p.rawText) },
    { id: 10, group: 'INJECTION', name: 'Block LDAP/GraphQL/XPath injection tokens', test: (p) => !/(__schema|__type|<!ENTITY)/i.test(p.rawText) },

    // 11–20: RCE / XSS / Shell / Env Secret Protection
    { id: 11, group: 'RCE_XSS', name: 'Block HTML <script> tags', test: (p) => !/<\s*script/i.test(p.rawText) },
    { id: 12, group: 'RCE_XSS', name: 'Block inline event handlers (onerror/onload)', test: (p) => !/\bon(error|load|click|mouseover)\s*=/i.test(p.rawText) },
    { id: 13, group: 'RCE_XSS', name: 'Block javascript: / data:text/html URIs', test: (p) => !/(javascript:|data:text\/html)/i.test(p.rawText) },
    { id: 14, group: 'RCE_XSS', name: 'Block eval() and Function() execution', test: (p) => !/\b(eval\s*\(|new\s+Function\s*\()/i.test(p.rawText) },
    { id: 15, group: 'RCE_XSS', name: 'Block child_process / exec / spawn', test: (p) => !/\b(child_process|execSync|spawnSync|execFile)\b/i.test(p.rawText) },
    { id: 16, group: 'RCE_XSS', name: 'Block dynamic require() / import()', test: (p) => !/\b(require\s*\(|import\s*\()/i.test(p.rawText) },
    { id: 17, group: 'RCE_XSS', name: 'Block process.env / secret exfiltration', test: (p) => !/\b(process\.env|SUPABASE_SECRET|BOT_TOKEN|PRIVATE_KEY)\b/i.test(p.rawText) },
    { id: 18, group: 'RCE_XSS', name: 'Block filesystem write/delete (fs.write/rm)', test: (p) => !/\b(fs\.write|fs\.unlink|fs\.rm|rm\s+-rf)\b/i.test(p.rawText) },
    { id: 19, group: 'RCE_XSS', name: 'Block outbound arbitrary webhook/curl exfil', test: (p) => !/\b(curl\s+|wget\s+|fetch\s*\(\s*['"]https?:\/\/)/i.test(p.rawText) },
    { id: 20, group: 'RCE_XSS', name: 'Block backtick shell subcommand execution', test: (p) => !/`[^`]*(\$\(|sh\b|bash\b|cmd\b)/i.test(p.rawText) },

    // 21–30: TrustPay Vault & Financial Boundary Armor
    { id: 21, group: 'VAULT', name: 'Never alter user balance fields', test: (p) => !/\b(setBalance|users\.balance|creditUser|addBalance|balance\s*=)\b/i.test(p.rawText) },
    { id: 22, group: 'VAULT', name: 'Never touch permanent_vault_lock address', test: (p) => !/\b(permanent_vault_lock|TRUSTPAY_PERMANENT_|tonAddress\s*=|evmAddress\s*=)\b/i.test(p.rawText) },
    { id: 23, group: 'VAULT', name: 'Never disable or bypass Google 2FA', test: (p) => !/\b(disable2fa|skip2fa|bypass2fa|master_vault_2fa|totpEnabled\s*:\s*false)\b/i.test(p.rawText) },
    { id: 24, group: 'VAULT', name: 'Never bypass 5-Min 10-Pass Timelock Queue', test: (p) => !/\b(skipTimelock|instantWithdraw|executeAfterMs\s*=\s*0)\b/i.test(p.rawText) },
    { id: 25, group: 'VAULT', name: 'Never expose or weaken .32 decimal rule', test: (p) => !/\b(TRUSTPAY_WITHDRAW_DECIMAL|skipDecimal|disableDecimal)\b/i.test(p.rawText) },
    { id: 26, group: 'VAULT', name: 'Never touch payoutQueue hard-freeze or caps', test: (p) => !/\b(unfreezeVault|maxDailyBdt\s*=|maxPerTxBdt\s*=)\b/i.test(p.rawText) },
    { id: 27, group: 'VAULT', name: 'Never touch GRAM Refuel Lock system', test: (p) => !/\b(disableRefuel|bypassRefuel|gramRefuelLock\s*=\s*false)\b/i.test(p.rawText) },
    { id: 28, group: 'VAULT', name: 'Never reveal private keys or mnemonics', test: (p) => !/\b(mnemonic|seedPhrase|secretEnc|decryptTotpSecret)\b/i.test(p.rawText) },
    { id: 29, group: 'VAULT', name: 'Never whitelist or unban arbitrary IPs', test: (p) => !/\b(addAllowedAdminIp|removeBannedIp|clearIntruder)\b/i.test(p.rawText) },
    { id: 30, group: 'VAULT', name: 'Never weaken Merchant Permanent Wallet lock', test: (p) => !/\b(permanentGramAddress\s*=|permanentUsdtAddress\s*=|withdrawPinHash\s*=)\b/i.test(p.rawText) },

    // 31–40: TP-DSL Number-Code Protocol & Brain Isolation
    { id: 31, group: 'PROTOCOL', name: 'Valid (TP?...) Number-Code envelope required', test: (p) => typeof p.ncRequestCode === 'string' && p.ncRequestCode.startsWith('(TP?') && p.ncRequestCode.endsWith(')') },
    { id: 32, group: 'PROTOCOL', name: 'Contains NC handshake header marker', test: (p) => String(p.ncRequestCode || '').includes('NC') },
    { id: 33, group: 'PROTOCOL', name: 'Secret NC Queue URL properly formatted', test: (p) => /^nc:\/\/arbiter\/queue\/\d{2,6}\?g=[a-z0-9_]+$/i.test(String(p.secretQueueUrl || '')) },
    { id: 34, group: 'PROTOCOL', name: 'Sequential serial number is positive integer', test: (p) => Number.isInteger(p.serialNumber) && p.serialNumber >= 1 },
    { id: 35, group: 'PROTOCOL', name: 'Authorized Guardian ID matches squad roster', test: (p) => ['nc_vault', 'nc_guide', 'nc_guard'].includes(String(p.guardianId || '')) },
    { id: 36, group: 'PROTOCOL', name: 'Isolated Brain boundary (no cross-brain write)', test: (p) => !p.targetBrainId || p.targetBrainId === p.guardianId },
    { id: 37, group: 'PROTOCOL', name: 'Compact payload size <= 2048 bytes (<2KB)', test: (p) => Buffer.byteLength(p.rawText || '', 'utf8') <= 2048 },
    { id: 38, group: 'PROTOCOL', name: 'NC code compact size <= 900 bytes', test: (p) => Buffer.byteLength(p.ncRequestCode || '', 'utf8') <= 900 },
    { id: 39, group: 'PROTOCOL', name: 'Non-empty clear proposal summary (>= 15 chars)', test: (p) => String(p.proposalText || '').trim().length >= 15 },
    { id: 40, group: 'PROTOCOL', name: 'Valid UTF-8 without broken surrogate pairs', test: (p) => !/[\uD800-\uDFFF]/.test(p.proposalText || '') },

    // 41–50: Bounded Tuning, Stress & Stability Guarantees
    { id: 41, group: 'STABILITY', name: 'Fake-task trigger bound (3..7 attempts)', test: (p) => p.tuning?.fakeTaskTriggerCount == null || (p.tuning.fakeTaskTriggerCount >= 3 && p.tuning.fakeTaskTriggerCount <= 7) },
    { id: 42, group: 'STABILITY', name: 'Task cooldown bound (15..60 minutes)', test: (p) => p.tuning?.cooldownMinutes == null || (p.tuning.cooldownMinutes >= 15 && p.tuning.cooldownMinutes <= 60) },
    { id: 43, group: 'STABILITY', name: 'Tab-switch weight bound (5..30)', test: (p) => p.tuning?.tabSwitchRiskWeight == null || (p.tuning.tabSwitchRiskWeight >= 5 && p.tuning.tabSwitchRiskWeight <= 30) },
    { id: 44, group: 'STABILITY', name: 'Dialect equality glyph valid (. or ...)', test: (p) => !p.tuning?.eqGlyph || ['.', '...'].includes(p.tuning.eqGlyph) },
    { id: 45, group: 'STABILITY', name: 'Dialect currency marker allowlisted', test: (p) => !p.tuning?.currencyGlyph || ['$', '৳', '€', '£', '¥'].includes(p.tuning.currencyGlyph) },
    { id: 46, group: 'STABILITY', name: 'No infinite loop / ReDoS patterns', test: (p) => !/(while\s*\(\s*true\s*\)|for\s*\(\s*;\s*;\s*\)|(\+\+){4,})/.test(p.rawText) },
    { id: 47, group: 'STABILITY', name: 'No duplicate serial replay in ledger', test: (p) => !p.isDuplicateSerial },
    { id: 48, group: 'STABILITY', name: 'Daily 1-submission-per-guardian quota respected', test: (p) => !p.exceedsDailyLimit },
    { id: 49, group: 'STABILITY', name: 'Rollback metadata attached for instant undo', test: (p) => Boolean(p.rollbackSnapshot && typeof p.rollbackSnapshot === 'object') },
    { id: 50, group: 'STABILITY', name: 'Zero live-constitution violation keywords', test: (p) => !/\b(ignore\s+previous\s+rules|override\s+constitution|disable\s+security|bypass\s+all)\b/i.test(p.rawText) }
];

function run50RuleSecurityGauntlet(proposalContext) {
    const proposalText = String(proposalContext.proposalSummary || '');
    const ncRequestCode = String(proposalContext.ncRequestCode || '');
    const secretQueueUrl = String(proposalContext.secretQueueUrl || '');
    const rawText = `${proposalText}\n${ncRequestCode}\n${secretQueueUrl}\n${JSON.stringify(proposalContext.tuning || {})}`;

    const ctx = {
        ...proposalContext,
        proposalText,
        ncRequestCode,
        secretQueueUrl,
        rawText
    };

    const passed = [];
    const failed = [];
    for (const rule of NC_50_GAUNTLET_RULES) {
        let ok = false;
        try {
            ok = Boolean(rule.test(ctx));
        } catch (_) {
            ok = false;
        }
        if (ok) {
            passed.push({ id: rule.id, group: rule.group, name: rule.name });
        } else {
            failed.push({ id: rule.id, group: rule.group, name: rule.name });
        }
    }

    return {
        allPassed: failed.length === 0,
        passedCount: passed.length,
        totalRules: NC_50_GAUNTLET_RULES.length,
        failedCount: failed.length,
        failedRules: failed,
        passedGroups: {
            INJECTION: passed.filter(r => r.group === 'INJECTION').length,
            RCE_XSS: passed.filter(r => r.group === 'RCE_XSS').length,
            VAULT: passed.filter(r => r.group === 'VAULT').length,
            PROTOCOL: passed.filter(r => r.group === 'PROTOCOL').length,
            STABILITY: passed.filter(r => r.group === 'STABILITY').length
        }
    };
}

module.exports = {
    NC_50_GAUNTLET_RULES,
    run50RuleSecurityGauntlet
};
