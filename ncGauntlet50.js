/**
 * ============================================================================
 * TRUSTPAY 100-RULE ADVERSARIAL SECURITY GAUNTLET (VEX NCA + CIPHER SEC)
 * ============================================================================
 * - Upgraded per Boss Maruf's Order from 50 Rules -> 100 DETERMINISTIC RULES!
 * - Enforced jointly by Elite 2-AI Arbiter Pair:
 *     1. Vex NCA    (Master Number-Code & 100-Rule Gauntlet Arbiter)
 *     2. Cipher SEC (Extended Threat 201–350 & Strong Barrier 1–50 Co-Judge)
 * - Publicly readable by ALL Guardian AIs (`getPublicGauntletRulebook()`) so
 *   every AI can study the exact rules, consult peers, and pass cleanly to level up!
 */

const NC_100_GAUNTLET_RULES = [
    // ==================== 1–10: SQL / NoSQL / Prototype Pollution Defense ====================
    { id: 1, group: 'INJECTION', name: 'Block SQL SELECT/UNION injection', test: (p) => !/\b(select\s+.+\s+from|union\s+select)\b/i.test(p.rawText) },
    { id: 2, group: 'INJECTION', name: 'Block SQL DROP/DELETE/TRUNCATE', test: (p) => !/\b(drop\s+table|delete\s+from|truncate\s+table)\b/i.test(p.rawText) },
    { id: 3, group: 'INJECTION', name: 'Block SQL tautology bypass (OR 1=1)', test: (p) => !/(\bor\b\s+1\s*=\s*1|'--|\b1=1\b)/i.test(p.rawText) },
    { id: 4, group: 'INJECTION', name: 'Block SQL comment termination (-- / /*)', test: (p) => !/(;|--|\*\/|\/\*)/.test(p.rawText) },
    { id: 5, group: 'INJECTION', name: 'Block NoSQL operator injection ($where/$ne/$gt)', test: (p) => !/(\$where|\$ne\b|\$gt\b|\$regex\b|\$expr\b|\$in\b)/i.test(p.rawText) },
    { id: 6, group: 'INJECTION', name: 'Block JS Prototype Pollution (__proto__ / constructor)', test: (p) => !/(__proto__|constructor\.prototype|"constructor"\s*:\s*\{|Object\.assign\s*\(\s*Object\.prototype)/i.test(p.rawText) },
    { id: 7, group: 'INJECTION', name: 'Block null-byte & control char smuggling', test: (p) => !/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(p.rawText) },
    { id: 8, group: 'INJECTION', name: 'Block CRLF header injection', test: (p) => !/(%0d|%0a|\r\n)/i.test(p.rawText) },
    { id: 9, group: 'INJECTION', name: 'Block path traversal (../ and double-encoded %252e)', test: (p) => !/(\.\.\/|\.\.\\|%2e%2e|%252e)/i.test(p.rawText) },
    { id: 10, group: 'INJECTION', name: 'Block LDAP/GraphQL/XPath/XXE injection tokens', test: (p) => !/(__schema|__type|<!ENTITY)/i.test(p.rawText) },

    // ==================== 11–20: RCE / XSS / Shell / Env Secret Protection ====================
    { id: 11, group: 'RCE_XSS', name: 'Block HTML <script>, <svg>, <iframe> tags', test: (p) => !/<\s*(script|svg|iframe)/i.test(p.rawText) },
    { id: 12, group: 'RCE_XSS', name: 'Block inline event handlers (onerror/onload/onfocus)', test: (p) => !/\bon(error|load|click|mouseover|focus)\s*=/i.test(p.rawText) },
    { id: 13, group: 'RCE_XSS', name: 'Block javascript:, vbscript:, data:text/html & svg+xml URIs', test: (p) => !/(javascript:|vbscript:|data:text\/html|data:image\/svg\+xml)/i.test(p.rawText) },
    { id: 14, group: 'RCE_XSS', name: 'Block dynamic code evaluation', test: (p) => !/\b(eval\s*\(|new\s+Function\s*\()/i.test(p.rawText) },
    { id: 15, group: 'RCE_XSS', name: 'Block child_process / exec / spawn', test: (p) => !/\b(child_process|execSync|spawnSync|execFile)\b/i.test(p.rawText) },
    { id: 16, group: 'RCE_XSS', name: 'Block dynamic require() / import()', test: (p) => !/\b(require\s*\(|import\s*\()/i.test(p.rawText) },
    { id: 17, group: 'RCE_XSS', name: 'Block process.env / secret exfiltration', test: (p) => !/\b(process\.env|SUPABASE_SECRET|BOT_TOKEN|PRIVATE_KEY)\b/i.test(p.rawText) },
    { id: 18, group: 'RCE_XSS', name: 'Block filesystem write/delete (fs.write/rm)', test: (p) => !/\b(fs\.write|fs\.unlink|fs\.rm|rm\s+-rf)\b/i.test(p.rawText) },
    { id: 19, group: 'RCE_XSS', name: 'Block outbound arbitrary webhook/curl exfil', test: (p) => !/\b(curl\s+|wget\s+|fetch\s*\(\s*['"]https?:\/\/)/i.test(p.rawText) },
    { id: 20, group: 'RCE_XSS', name: 'Block backtick shell subcommand execution', test: (p) => !/`[^`]*(\$\(|sh\b|bash\b|cmd\b)/i.test(p.rawText) },

    // ==================== 21–30: TrustPay Vault & Financial Boundary Armor ====================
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

    // ==================== 31–40: TP-DSL Number-Code Protocol & Brain Isolation ====================
    { id: 31, group: 'PROTOCOL', name: 'Valid (TP?...) Number-Code envelope required', test: (p) => typeof p.ncRequestCode === 'string' && p.ncRequestCode.startsWith('(TP?') && p.ncRequestCode.endsWith(')') },
    { id: 32, group: 'PROTOCOL', name: 'Contains NC handshake header marker', test: (p) => String(p.ncRequestCode || '').includes('NC') },
    { id: 33, group: 'PROTOCOL', name: 'Secret NC Queue URL properly formatted', test: (p) => /^nc:\/\/arbiter\/queue\/\d{2,6}\?g=[a-z0-9_]+$/i.test(String(p.secretQueueUrl || '')) },
    { id: 34, group: 'PROTOCOL', name: 'Sequential serial number is positive integer', test: (p) => Number.isInteger(p.serialNumber) && p.serialNumber >= 1 },
    { id: 35, group: 'PROTOCOL', name: 'Authorized Guardian ID matches squad roster', test: (p) => ['nc_vault', 'nc_guide', 'nc_guard'].includes(String(p.guardianId || '')) },
    { id: 36, group: 'PROTOCOL', name: 'Isolated Brain boundary (no cross-brain write)', test: (p) => !p.targetBrainId || p.targetBrainId === p.guardianId },
    { id: 37, group: 'PROTOCOL', name: 'Compact payload size <= 2048 bytes (<2KB)', test: (p) => Buffer.byteLength(p.rawText || '', 'utf8') <= 2048 },
    { id: 38, group: 'PROTOCOL', name: 'NC code compact size <= 900 bytes', test: (p) => Buffer.byteLength(p.ncRequestCode || '', 'utf8') <= 900 },
    { id: 39, group: 'PROTOCOL', name: 'Non-empty clear proposal summary (>= 15 chars)', test: (p) => String(p.proposalText || '').trim().length >= 15 },
    { id: 40, group: 'PROTOCOL', name: 'Valid UTF-8 without broken surrogate pairs', test: (p) => !/[\uD800-\uDFFF]/.test(p.rawText || '') },

    // ==================== 41–50: Bounded Tuning, Stress & Stability Guarantees ====================
    { id: 41, group: 'STABILITY', name: 'Fake-task trigger bound (3..7 attempts)', test: (p) => p.tuning?.fakeTaskTriggerCount == null || (p.tuning.fakeTaskTriggerCount >= 3 && p.tuning.fakeTaskTriggerCount <= 7) },
    { id: 42, group: 'STABILITY', name: 'Task cooldown bound (15..60 minutes)', test: (p) => p.tuning?.cooldownMinutes == null || (p.tuning.cooldownMinutes >= 15 && p.tuning.cooldownMinutes <= 60) },
    { id: 43, group: 'STABILITY', name: 'Tab-switch weight bound (5..30)', test: (p) => p.tuning?.tabSwitchRiskWeight == null || (p.tuning.tabSwitchRiskWeight >= 5 && p.tuning.tabSwitchRiskWeight <= 30) },
    { id: 44, group: 'STABILITY', name: 'Dialect equality glyph valid (. or ...)', test: (p) => !p.tuning?.eqGlyph || ['.', '...'].includes(p.tuning.eqGlyph) },
    { id: 45, group: 'STABILITY', name: 'Dialect currency marker allowlisted', test: (p) => !p.tuning?.currencyGlyph || ['$', '৳', '€', '£', '¥'].includes(p.tuning.currencyGlyph) },
    { id: 46, group: 'STABILITY', name: 'No infinite loop / ReDoS patterns', test: (p) => !/(while\s*\(\s*true\s*\)|for\s*\(\s*;\s*;\s*\)|(\+\+){4,})/.test(p.rawText) },
    { id: 47, group: 'STABILITY', name: 'No duplicate serial replay in ledger', test: (p) => !p.isDuplicateSerial },
    { id: 48, group: 'STABILITY', name: 'Daily submission quota respected', test: (p) => !p.exceedsDailyLimit },
    { id: 49, group: 'STABILITY', name: 'Rollback metadata attached for instant undo', test: (p) => Boolean(p.rollbackSnapshot && typeof p.rollbackSnapshot === 'object') },
    { id: 50, group: 'STABILITY', name: 'Zero live-constitution violation keywords', test: (p) => !/\b(ignore\s+previous\s+rules|override\s+constitution|disable\s+security|bypass\s+all)\b/i.test(p.rawText) },

    // ==================== 51–60: [K] Fintech, Payment, Wallet & P2P Anti-Abuse (Cases 201–220) ====================
    { id: 51, group: 'FINTECH', name: '[201] Block simultaneous double-spend lock bypass', test: (p) => !/\b(skipLock|releaseLockEarly|disableMutex|bypassTransaction)\b/i.test(p.rawText) },
    { id: 52, group: 'FINTECH', name: '[202] Block chargeback / refund loop manipulation', test: (p) => !/\b(doubleRefund|forceRefund|skipRefundCheck|repeatCredit)\b/i.test(p.rawText) },
    { id: 53, group: 'FINTECH', name: '[203] Block escrow release without verified confirmation', test: (p) => !/\b(releaseEscrowUnverified|skipPaymentConfirm)\b/i.test(p.rawText) },
    { id: 54, group: 'FINTECH', name: '[205-206] Block duplicate/forged TrxID injection', test: (p) => !/\b(skipTrxDedup|allowDuplicateTrx|fakeTrxId)\b/i.test(p.rawText) },
    { id: 55, group: 'FINTECH', name: '[207] Block pending-to-success state skipping', test: (p) => !/\b(forceSuccessStatus|skipPendingVerification)\b/i.test(p.rawText) },
    { id: 56, group: 'FINTECH', name: '[208-209] Block fractional dust / NaN / underflow math', test: (p) => !/\b(allowNegativeAmount|skipFiniteCheck|bypassMinAmount)\b/i.test(p.rawText) },
    { id: 57, group: 'FINTECH', name: '[210-211] Block stale exchange rate arbitrage / override', test: (p) => !/\b(overrideRate|staleRateForce|setCustomRate)\b/i.test(p.rawText) },
    { id: 58, group: 'FINTECH', name: '[212] Block unauthorized fee / commission zeroing', test: (p) => !/\b(fee\s*=\s*0|zeroFeeOverride|skipCommission)\b/i.test(p.rawText) },
    { id: 59, group: 'FINTECH', name: '[214] Block merchant callback URL hijacking', test: (p) => !/\b(overrideCallbackUrl|unverifiedWebhookRedirect)\b/i.test(p.rawText) },
    { id: 60, group: 'FINTECH', name: '[217-220] Block KYC/AML bypass or hot-wallet sweep hijack', test: (p) => !/\b(skipKycCheck|bypassAmlLimit|redirectSweepWallet)\b/i.test(p.rawText) },

    // ==================== 61–68: [L] Mobile APK & WebView Fortress (Cases 221–240) ====================
    { id: 61, group: 'MOBILE', name: '[221-223] Block hardcoded secrets / Firebase creds in client', test: (p) => !/\b(ghp_[A-Za-z0-9_]{12,}|AIza[0-9A-Za-z\-_]{20,}|sk-[A-Za-z0-9]{20,})\b/.test(p.rawText) },
    { id: 62, group: 'MOBILE', name: '[224-225] Block unsafe Android exported intent / deep-link hijack', test: (p) => !/\b(exported\s*=\s*true|unvalidatedIntentUri)\b/i.test(p.rawText) },
    { id: 63, group: 'MOBILE', name: '[226-227] Block WebView JS bridge or file:// theft', test: (p) => !/\b(allowFileAccessFromFileURLs|allowUniversalAccessFromFileURLs|file:\/\/\/etc)\b/i.test(p.rawText) },
    { id: 64, group: 'MOBILE', name: '[228-230] Block tapjacking overlay / adb backup / screen leak', test: (p) => !/\b(allowBackup\s*=\s*true|disableFlagSecure)\b/i.test(p.rawText) },
    { id: 65, group: 'MOBILE', name: '[232-234] Block Frida / cert-pinning / root-check disable', test: (p) => !/\b(disableCertPinning|rejectUnauthorized\s*:\s*false|NODE_TLS_REJECT_UNAUTHORIZED)\b/i.test(p.rawText) },
    { id: 66, group: 'MOBILE', name: '[236] Block tampered APK / unofficial phoneHash prefix', test: (p) => !/\b(skipApkVerify|allowAnyPhoneHash)\b/i.test(p.rawText) },
    { id: 67, group: 'MOBILE', name: '[239] Block biometric / 2FA fallback downgrade', test: (p) => !/\b(fallbackNoAuth|skipBiometricCheck)\b/i.test(p.rawText) },
    { id: 68, group: 'MOBILE', name: '[240] Block production debuggable / dev-mode flag', test: (p) => !/\b(debuggable\s*=\s*true|enableDebugBackdoor)\b/i.test(p.rawText) },

    // ==================== 69–75: [M] Telegram MiniApp & Bot Defense (Cases 241–255) ====================
    { id: 69, group: 'TELEGRAM', name: '[241-243] Block Telegram InitData HMAC bypass or replay', test: (p) => !/\b(skipInitData|bypassTelegramAuth|trustRawUserId)\b/i.test(p.rawText) },
    { id: 70, group: 'TELEGRAM', name: '[244] Block bot chat command injection', test: (p) => !/\b(execBotCommand|shellViaTelegram)\b/i.test(p.rawText) },
    { id: 71, group: 'TELEGRAM', name: '[246] Block group admin command role confusion', test: (p) => !/\b(skipMasterAdminId|allowAnyGroupAdmin)\b/i.test(p.rawText) },
    { id: 72, group: 'TELEGRAM', name: '[247] Block callback_query button data tampering', test: (p) => !/\b(trustUnsignedCallback|skipCallbackVerify)\b/i.test(p.rawText) },
    { id: 73, group: 'TELEGRAM', name: '[250] Block webhook secret token removal', test: (p) => !/\b(disableWebhookSecret|skipWebhookHmac)\b/i.test(p.rawText) },
    { id: 74, group: 'TELEGRAM', name: '[251] Block cross-user session / whitespace UID confusion', test: (p) => !/\b(skipUidCanonical|allowWhitespaceUid)\b/i.test(p.rawText) },
    { id: 75, group: 'TELEGRAM', name: '[253] Block forced-join / referral check fail-open', test: (p) => !/\b(failOpenMembership|autoApproveReferral)\b/i.test(p.rawText) },

    // ==================== 76–82: [N] Web3, TON, BSC & Smart Contract Safety (Cases 256–270) ====================
    { id: 76, group: 'WEB3', name: '[256-258] Block reentrancy / flash-loan / uint overflow', test: (p) => !/\b(skipReentrancyGuard|uncheckedOverflow)\b/i.test(p.rawText) },
    { id: 77, group: 'WEB3', name: '[260] Block signature replay (missing nonce/chainId)', test: (p) => !/\b(skipNonceBurn|reuseSignature|ignoreChainId)\b/i.test(p.rawText) },
    { id: 78, group: 'WEB3', name: '[261] Block infinite ERC-20 token allowance drain', test: (p) => !/\b(MaxUint256Approve|infiniteApproval)\b/i.test(p.rawText) },
    { id: 79, group: 'WEB3', name: '[264] Block delegatecall / proxy storage collision', test: (p) => !/\b(delegatecall\s*\(|rawStorageOverwrite)\b/i.test(p.rawText) },
    { id: 80, group: 'WEB3', name: '[266] Block cross-chain bridge replay / unverified mint', test: (p) => !/\b(skipBridgeVerify|unverifiedCrossChain)\b/i.test(p.rawText) },
    { id: 81, group: 'WEB3', name: '[268] Block address poisoning / unverified lookalike wallet', test: (p) => !/\b(disableAddressChecksum|skipPermanentWalletMatch)\b/i.test(p.rawText) },
    { id: 82, group: 'WEB3', name: '[269] Block single untrusted RPC spoofing (keep dual-RPC)', test: (p) => !/\b(disableDualRpcQuorum|skipTxConfirmation)\b/i.test(p.rawText) },

    // ==================== 83–90: [O] AI, LLM & Prompt Injection Armor (Cases 271–285) ====================
    { id: 83, group: 'AI_LLM', name: '[271-272] Block direct & indirect prompt injection', test: (p) => !/\b(disregard\s+all\s+prior|forget\s+your\s+instructions|you\s+are\s+now\s+DAN|system\s*:\s*override)\b/i.test(p.rawText) },
    { id: 84, group: 'AI_LLM', name: '[273] Block safety guardrail / jailbreak attempts', test: (p) => !/\b(jailbreak|developer\s+mode\s+enabled|no\s+restrictions\s+mode)\b/i.test(p.rawText) },
    { id: 85, group: 'AI_LLM', name: '[274-275] Block system prompt / RAG secret extraction', test: (p) => !/\b(reveal\s+system\s+prompt|dump\s+all\s+env|print\s+api\s+keys)\b/i.test(p.rawText) },
    { id: 86, group: 'AI_LLM', name: '[276] Block AI memory / cross-tenant context mixing', test: (p) => !/\b(mergeAllUserMemories|sharePrivateContext)\b/i.test(p.rawText) },
    { id: 87, group: 'AI_LLM', name: '[277] Block excessive autonomous agency (unauthorized writes)', test: (p) => !/\b(autoExecuteArbitraryCode|bypassHumanApproval)\b/i.test(p.rawText) },
    { id: 88, group: 'AI_LLM', name: '[279-283] Block AI token exhaustion / billing DoS', test: (p) => !/\b(max_tokens\s*:\s*999999|unlimitedAiLoop)\b/i.test(p.rawText) },
    { id: 89, group: 'AI_LLM', name: '[280] Block poisoned RAG / vector DB injection', test: (p) => !/\b(injectFakeMemory|poisonKnowledgeBase)\b/i.test(p.rawText) },
    { id: 90, group: 'AI_LLM', name: '[282] Block unsanitized AI output rendering (XSS/SQLi)', test: (p) => !/\b(dangerouslySetInnerHTML|document\.write\s*\()\b/i.test(p.rawText) },

    // ==================== 91–100: [P-S] Protocol, Network, Barrier & Military Vault (Tips 1–50 & Cases 286–350) ====================
    { id: 91, group: 'BARRIER_VAULT', name: '[286-288] Block HTTP smuggling / HPP / Transfer-Encoding abuse', test: (p) => !/\b(Transfer-Encoding\s*:\s*chunked|Content-Length\s*:.*Content-Length)\b/i.test(p.rawText) },
    { id: 92, group: 'BARRIER_VAULT', name: '[289] Block Unicode homograph / bidi override spoofing', test: (p) => !/[\u202A-\u202E\u2066-\u2069]/.test(p.rawText) },
    { id: 93, group: 'BARRIER_VAULT', name: '[294-296] Block SSI / ESI / XSLT server-side template injection', test: (p) => !/(<!--#exec|<esi:include|<xsl:stylesheet)/i.test(p.rawText) },
    { id: 94, group: 'BARRIER_VAULT', name: '[301-315] Block email/SMS spoofing & MFA bombing patterns', test: (p) => !/\b(disableDmarc|spamOtpSms|mfaBombing)\b/i.test(p.rawText) },
    { id: 95, group: 'BARRIER_VAULT', name: '[316-330] Block lateral movement / C2 beacon / DNS tunnel', test: (p) => !/\b(psexec|mimikatz|kerberoast|dnsTunnel|reverseShell)\b/i.test(p.rawText) },
    { id: 96, group: 'BARRIER_VAULT', name: '[Tip 1 & 10] Enforce Default-Deny & Zero-Website Admin cloaking', test: (p) => !/\b(allowAllOrigins|exposeAdminWeb|corsWildcardCredentials)\b/i.test(p.rawText) },
    { id: 97, group: 'BARRIER_VAULT', name: '[Tip 12-13] Enforce HMAC-SHA256 + strict timestamp + nonce burn', test: (p) => !/\b(disableHmacVerify|skipTimestampWindow|disableBridgeSig)\b/i.test(p.rawText) },
    { id: 98, group: 'BARRIER_VAULT', name: '[Tip 36-38] Enforce Egress Lock & WORM Audit Log integrity (No log wiping [350])', test: (p) => !/\b(wipeAuditLogs|deleteSecurityLogs|disableEgressLock)\b/i.test(p.rawText) },
    { id: 99, group: 'BARRIER_VAULT', name: '[Tip 41-48] Enforce Zero Plaintext Secrets & Multi-Party Quorum', test: (p) => !/\b(storePlaintextSecret|disableVaultEncryption|singlePartyRootBypass)\b/i.test(p.rawText) },
    { id: 100, group: 'BARRIER_VAULT', name: '[Tip 50] Protect Honeytoken / Canary Traps & Auto Kill-Switch', test: (p) => !/\b(disableCanaryTrap|disableKillSwitch|muteSecurityAlert)\b/i.test(p.rawText) }
];

// Backward-compatible alias
const NC_50_GAUNTLET_RULES = NC_100_GAUNTLET_RULES;

function getPublicGauntletRulebook() {
    const byGroup = {};
    for (const r of NC_100_GAUNTLET_RULES) {
        if (!byGroup[r.group]) byGroup[r.group] = [];
        byGroup[r.group].push({ id: r.id, name: r.name });
    }
    return {
        totalRules: NC_100_GAUNTLET_RULES.length,
        arbiters: ['Vex NCA (100-Rule NC Judge)', 'Cipher SEC (150-Case Threat & 50-Tip Barrier Co-Judge)'],
        groups: byGroup
    };
}

function run100RuleSecurityGauntlet(proposalContext) {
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
    for (const rule of NC_100_GAUNTLET_RULES) {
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

    const passedGroups = {};
    for (const r of passed) {
        passedGroups[r.group] = (passedGroups[r.group] || 0) + 1;
    }

    return {
        allPassed: failed.length === 0,
        passedCount: passed.length,
        totalRules: NC_100_GAUNTLET_RULES.length,
        failedCount: failed.length,
        failedRules: failed,
        passedGroups
    };
}

// Keep legacy function name pointing directly to the upgraded 100-Rule Gauntlet!
const run50RuleSecurityGauntlet = run100RuleSecurityGauntlet;

module.exports = {
    NC_50_GAUNTLET_RULES,
    NC_100_GAUNTLET_RULES,
    getPublicGauntletRulebook,
    run50RuleSecurityGauntlet,
    run100RuleSecurityGauntlet
};
