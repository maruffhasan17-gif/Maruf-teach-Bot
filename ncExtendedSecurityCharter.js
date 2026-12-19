/**
 * ============================================================================
 * TRUSTPAY EXTENDED SECURITY CHARTER (BOSS MARUF PERMANENT AI DIRECTIVE)
 * ============================================================================
 * Contains:
 *  1. Boss Maruf's 4-Pillar Permanent Daily & 48h AI Task Charter
 *  2. Elite 2-AI Arbiter Pair: Vex NCA (100-Rule NC Judge) + Cipher SEC (Security & Barrier Expert Co-Judge)
 *  3. All 150 Extended Defensive Security Test Cases (201 - 350, Categories [K] - [S])
 *  4. All 50 World-Class Strong Barrier & Secret Vault Tips (1 - 50, Layers 1 - 5)
 *  5. Public Upgrade Rulebook & Peer-Learning Context Generator (so ALL AIs see the exact rules to level up!)
 */

const BOSS_4_PILLAR_DAILY_CHARTER = [
    {
        id: 1,
        code: 'AUDIT_48H',
        schedule: 'Every 48 Hours (2 Days)',
        titleBn: 'A to Z কোড ও সিস্টেম লাইন-বাই-লাইন চেক (প্রতি ৪৮ ঘণ্টায় ১ বার)',
        detail: 'All 15 AIs inspect their assigned sector code line-by-line, catch bugs/risks with exact file:line notes, and send Admin Red-Dot report.'
    },
    {
        id: 2,
        code: 'DAILY_BARRIER_FORGE_AND_CHALLENGE',
        schedule: 'Daily 10–30 Minutes · Max 2 Spherical Promotions / Week',
        titleBn: 'ডেইলি ব্যারিয়ার ফোর্জ, অল-AI অ্যাটাক চ্যালেঞ্জ ও ৩-শেল ফুটবল প্রোমোশন (সপ্তাহে সর্বোচ্চ ২টা)',
        detail: 'Build candidate barrier using the 50 Strong Barrier Tips (1–50), then invite ALL other AIs + Vex NCA + Cipher SEC to attack it with all 150 Extended Cases (201–350). If ANY AI breaks it -> Destroy. If ALL AIs fail to break it -> DO NOT destroy; promote it into the 3-Shell Closed Football Sphere Fortress (Strongest ALWAYS Shell #1, max 2/week) behind the Far-Perimeter Light Observation Halo!'
    },
    {
        id: 3,
        code: 'CONTINUOUS_LEVEL_UP_BARRIER',
        schedule: 'Remaining Daily Hours (Peer Learning)',
        titleBn: 'ব্যারিয়ারে থেকে কন্টিনিউয়াস লেভেল আপ ও পিয়ার লার্নিং',
        detail: 'Paired AIs read the public 100-Rule Upgrade Rulebook, consult peer AIs to study how they upgraded, harden weak systems, and submit clean upgrades to Vex NCA + Cipher SEC.'
    },
    {
        id: 4,
        code: 'DAILY_UNIQUE_NC_INVENTION',
        schedule: 'Daily',
        titleBn: 'ডেইলি ইউনিক NC Code চিন্তা, নোটবুকে সংরক্ষণ ও ব্যারিয়ারে টেস্ট',
        detail: 'Invent fresh globally unique SHA-256 NC Codes daily, store them in Guardian Notebooks, and validate speed & tamper-resistance inside the Barrier.'
    }
];

const ARBITER_ELITE_PAIR = {
    primary: {
        id: 'nc_arbiter',
        name: 'Vex NCA',
        role: 'Master Number-Code & 100-Rule Gauntlet Arbiter',
        specialty: 'Deterministic 100-Rule Security Gauntlet, TP-DSL/NC Code verification, zero-edit bug hunter'
    },
    partner: {
        id: 'nc_arbiter_sec',
        name: 'Cipher SEC',
        role: 'Extended Threat & Strong Barrier Co-Judge',
        specialty: 'Evaluates every proposal & daily Barrier drill against 150 Extended Security Test Cases (201–350) and 50 World-Class Strong Barrier & Secret Vault Tips (1–50)'
    }
};

// All 150 Extended Security Test Cases (201 - 350) grouped by Category [K]..[S]
const EXTENDED_ATTACK_CATALOG_201_350 = {
    K_FINTECH_PAYMENT_P2P: [
        '201. Double-Spend via Simultaneous Withdrawal Requests',
        '202. Chargeback / Refund Loop Abuse',
        '203. Escrow Release Bypass (Without payment confirmation)',
        '204. Fake Payment Receipt / Screenshot Spoofing',
        '205. Webhook Fake Transaction ID (TrxID) Injection',
        '206. Reused / Duplicate TrxID Claim Attack',
        '207. Pending-to-Success State Machine Manipulation',
        '208. Fractional Cent / Satoshi Dust Attack',
        '209. Balance Underflow / Integer Overflow Attack',
        '210. Settlement Delay Arbitrage / Rate Manipulation',
        '211. Exchange Rate Stale Cache Abuse',
        '212. Unauthorized Fee / Commission Zeroing',
        '213. Split-Payment Amount Mismatch Attack',
        '214. Merchant Callback URL Hijacking',
        '215. Unverified Bank / MFS Account Binding Takeover',
        '216. KYC Document Forgery / Deepfake Liveness Bypass',
        '217. KYC Status Bypass via Direct API Call',
        '218. AML / Transaction Limit Reset via Multiple Accounts (Smurfing)',
        '219. Fake Dispute / Arbitration Exploitation',
        '220. Wallet Sweep / Drain via Compromised Hot Wallet Key'
    ],
    L_MOBILE_ANDROID_IOS: [
        '221. Insecure Local Storage (SharedPreferences / Keychain leak)',
        '222. SQLite / Realm Unencrypted Database Dump',
        '223. Hardcoded API Secret / Firebase URL in APK/IPA',
        '224. Exported Android Activity / Service / Broadcast Receiver Abuse',
        '225. Deep Link / App Link Hijacking (Intent Injection)',
        '226. WebView JavaScript Bridge Exploitation',
        '227. WebView File Access (file://) Data Theft',
        '228. Tapjacking / Overlay Attack (Fake login screen over app)',
        '229. Backup Flag Enabled (adb backup data extraction)',
        '230. Screenshot / App Switcher Cache Data Leak',
        '231. Keyboard Cache / Auto-fill Credential Leak',
        '232. Certificate Pinning Bypass (Frida / Objection)',
        '233. Root / Jailbreak Detection Bypass',
        '234. Runtime Hooking / Function Tampering (Bypassing local checks)',
        '235. Code Obfuscation Missing (Easy Decompile & Clone)',
        '236. Tampered / Repackaged APK Distribution',
        '237. Insecure Inter-Process Communication (IPC)',
        '238. Push Notification Payload Data Leakage',
        '239. Biometric Authentication Fallback Bypass',
        '240. Debuggable Flag Left Enabled in Production Build'
    ],
    M_TELEGRAM_BOT_MESSAGING: [
        '241. Bot Token Leakage / Unauthorized Webhook Takeover',
        '242. Telegram InitData / Hash Verification Bypass (Mini App)',
        '243. Replay Attack on Mini App Auth InitData',
        '244. Command Injection via Bot Chat Input',
        '245. Rate Limit / Flood Control Bypass via Multi-Botnet Accounts',
        '246. Admin Command Access Bypass in Group Chat',
        '247. Callback Query Data Tampering (Inline button ID change)',
        '248. Username / Display Name Impersonation Scam',
        '249. Fake Forwarded Message Spoofing',
        '250. Webhook Secret Token Missing Check',
        '251. Bot State / Session Confusion Between Users',
        '252. Unbounded File Upload / Media DoS via Bot',
        '253. Referral Tree / Forced Join Check Bypass',
        '254. Group Invite Link Hijacking',
        '255. Inline Query / Deep Link Payload Injection'
    ],
    N_WEB3_CRYPTO_CONTRACTS: [
        '256. Reentrancy Attack (Drain contract balance)',
        '257. Flash Loan Price Oracle Manipulation',
        '258. Smart Contract Integer Overflow / Underflow',
        '259. Front-Running / MEV Sandwich Attack',
        '260. Signature Replay Attack (Missing Nonce / ChainID)',
        '261. Infinite Token Approval Drain (ERC-20 Allowance Abuse)',
        '262. Malicious Smart Contract / Rugpull Logic',
        '263. Access Control Missing on Mint / Burn / Pause Functions',
        '264. Delegatecall Injection / Proxy Storage Collision',
        '265. Randomness Manipulation (Block timestamp/hash abuse)',
        '266. Cross-Chain Bridge Replay / Validation Flaw',
        '267. Seed Phrase / Private Key Phishing (Wallet Drainer)',
        '268. Address Poisoning Attack (Fake lookalike wallet in history)',
        '269. RPC Node Spoofing / Transaction Simulation Manipulation',
        '270. Sybil Attack in Airdrop / Governance Voting'
    ],
    O_AI_LLM_AUTOMATION: [
        '271. Direct Prompt Injection (System instruction override)',
        '272. Indirect Prompt Injection (Hidden prompt inside web/PDF/email)',
        '273. Jailbreak Attack (Safety / Guardrail bypass)',
        '274. System Prompt Extraction / Leakage',
        '275. Training Data / RAG Knowledge Base Extraction',
        '276. Sensitive Data Exposure via AI Memory / Context Mixing',
        '277. AI Agent Excessive Agency (Unauthorized tool execution)',
        '278. AI Hallucination-Driven Package Hijacking (Slopsquatting)',
        '279. Model Denial of Service (Token / Context Exhaustion)',
        '280. Poisoned RAG Document / Vector DB Injection',
        '281. Adversarial Input Attack (Image/Text confusion)',
        '282. Output Handling XSS / SQLi (Unsanitized AI output)',
        '283. API Quota / Billing Exhaustion via AI Endpoint',
        '284. Voice / Deepfake Audio Authentication Bypass',
        '285. Automated CAPTCHA / Verification Solving by AI Agents'
    ],
    P_ADVANCED_WEB_PROTOCOL: [
        '286. HTTP/2 Rapid Reset DoS Attack',
        '287. HTTP/2 Request Smuggling (H2.CL / H2.TE)',
        '288. HTTP Parameter Pollution (HPP)',
        '289. Unicode Normalization / Homograph Attack',
        '290. Type Juggling Attack (Loose comparison ==)',
        '291. ReDoS (Regular Expression Denial of Service)',
        '292. Hash Collision DoS Attack',
        '293. JSON Interoperability / Parser Differential Attack',
        '294. Server-Side Includes (SSI) Injection',
        '295. Edge Side Includes (ESI) Injection',
        '296. XSLT Injection',
        '297. Client-Side Path Traversal (CSPT)',
        '298. XS-Leaks (Cross-Site Search / Timing Leaks)',
        '299. Dangling Markup Injection',
        '300. DNS Cache Snooping & Zone Transfer (AXFR)'
    ],
    Q_EMAIL_DOMAIN_MESSAGING: [
        '301. Email Spoofing (Missing SPF / DKIM / DMARC)',
        '302. Domain Typosquatting / Lookalike Domain Phishing',
        '303. Homograph / IDN Spoofing (Cyrillic letters in domain)',
        '304. Business Email Compromise (BEC)',
        '305. Thread Hijacking (Replying inside real email chain)',
        '306. Malicious Email Attachment (ISO / LNK / HTML smuggling)',
        '307. Tracking Pixel / IP Logging Spy Email',
        '308. MX Record Hijacking',
        '309. Registrar Account Takeover (Domain theft)',
        '310. Subdomain Bruteforce & Shadow IT Discovery',
        '311. Email Bombing (Flooding inbox to hide real security alert)',
        '312. SMS Pumping / Toll Fraud (OTP SMS billing attack)',
        '313. SMS Spoofing (Fake Sender ID)',
        '314. SS7 / Diameter Telecom Intercept Attack',
        '315. Push Notification Fatigue / MFA Bombing'
    ],
    R_NETWORK_ENTERPRISE: [
        '316. Pass-the-Hash (PtH) Attack',
        '317. Pass-the-Ticket (PtT) Attack',
        '318. Kerberoasting / AS-REP Roasting',
        '319. Golden Ticket / Silver Ticket Forgery',
        '320. LLMNR / NBT-NS Poisoning',
        '321. SMB Relay Attack',
        '322. LDAP Relay / Privilege Path Abuse',
        '323. Lateral Movement via WMI / WinRM / PsExec',
        '324. Living-off-the-Land (LOLBins) Abuse',
        '325. Command & Control (C2) Beaconing via DNS/HTTPS Tunneling',
        '326. Data Exfiltration via Steganography / DNS Queries',
        '327. Rogue Wi-Fi Access Point (Evil Twin Attack)',
        '328. Wi-Fi WPA2/WPA3 Handshake Cracking / KRACK',
        '329. Bluetooth / BLE Hijacking & Bluejacking',
        '330. VPN Split-Tunneling Data Leak'
    ],
    S_PHYSICAL_HARDWARE_OPS: [
        '331. USB Drop Attack (BadUSB / Rubber Ducky)',
        '332. Cold Boot Attack (RAM secret extraction)',
        '333. Evil Maid Attack (Physical tampering with laptop/server)',
        '334. Hardware Keylogger Installation',
        '335. RFID / NFC Badge Cloning',
        '336. Dumpster Diving (Discarded docs/receipts info leak)',
        '337. Shoulder Surfing (Stealing PIN/password visually)',
        '338. Baiting / Watering Hole Attack',
        '339. Pretexting / Vishing (Voice phishing call)',
        '340. Quishing (Malicious QR Code Phishing)',
        '341. Rogue IoT Device Lateral Entry',
        '342. Firmware Extraction & Reverse Engineering (UART/JTAG)',
        '343. Hardcoded Root Credentials in IoT Firmware',
        '344. GPS Spoofing / Location Mock Attack',
        '345. Cell Tower Simulator (IMSI Catcher / Stingray)',
        '346. Backup Drive / Laptop Physical Theft (Unencrypted disk)',
        '347. Cloud Billing / Crypto-Mining Hijack',
        '348. Former Employee Orphan Account Abuse',
        '349. Third-Party Vendor / SaaS Integration Breach',
        '350. Log Wiping / Anti-Forensics Covering Tracks'
    ]
};

// All 50 World-Class Strong Barrier & Secret Vault Tips (1 - 50)
const BARRIER_VAULT_50_TIPS = {
    LAYER_1_EDGE_SHIELD: [
        '1. Default-Deny (Zero-Trust): Default rule BLOCK ALL; only verified whitelist passes.',
        '2. Hide original server IP 100% behind CDN/WAF (Zero Public Exposure).',
        '3. Origin accepts ONLY Authenticated Origin Pulls (mTLS certificate) from proxy.',
        '4. Zero public ports open on origin; private mesh/VPN only.',
        '5. Enterprise DDoS mitigation + Bot Fight Mode + challenge gate.',
        '6. Geo-Blocking / ASN Filtering for non-target datacenter IPs.',
        '7. Enforce TLS 1.3 ONLY + HSTS Preload (no TLS 1.0/1.1/1.2 downgrade).',
        '8. DNSSEC + CAA Record to block unauthorized SSL issuance.',
        '9. Automated Honeypot / Tarpit + Fail2Ban auto-ban on port/brute probes.',
        '10. Dark / Cloaked Admin Panel — zero public web exposure; Apps + Hardware Key only.'
    ],
    LAYER_2_ONLY_OUR_SYSTEM_PASSES: [
        '11. Mutual TLS (mTLS): Client and Server both verify cryptographic certificates.',
        '12. HMAC-SHA256 Request Signing (Payload + Timestamp + Nonce) — mismatch = instant drop.',
        '13. Strict Timestamp Window (<=30-90s) + Single-Use Nonce Burn (anti-replay).',
        '14. Asymmetric Signing (Ed25519 / RSA): Private key signs, Public key verifies at barrier.',
        '15. Short-Lived Cryptographic Tokens (5–15 min TTL).',
        '16. Proof-of-Possession (DPoP / Sender-Constrained Token bound to device/IP).',
        '17. Device / App Attestation (Play Integrity / Hardware Seal) — unofficial clients dropped.',
        '18. Hardware Security Key (FIDO2 / Passkey / Google 2FA) — phishing-proof admin auth.',
        '19. Strict Schema Firewall at API Gateway — unknown headers/fields/methods dropped.',
        '20. Mandatory Idempotency Key + Distributed Lock — duplicate/race requests neutralized.'
    ],
    LAYER_3_APP_LOGIC_FORTRESS: [
        '21. Server-Side Zero-Trust AuthZ on EVERY endpoint (never trust frontend checks).',
        '22. Strict Input Allowlist & Strong Typing (reject unexpected chars/whitespace/types).',
        '23. 100% Parameterized Queries / Safe ORM (SQL/NoSQL injection mathematically impossible).',
        '24. Strict CSP with Nonce + Full Output Encoding (XSS & SVG script execution blocked).',
        '25. Full Security Headers: X-Frame-Options DENY, nosniff, Referrer-Policy no-referrer.',
        '26. Strict CORS (exact domain allowlist ONLY, never * with credentials) + SameSite=Strict.',
        '27. File Upload Isolation: extension + magic bytes + non-executable storage.',
        '28. Atomic DB Transactions + Canonical Per-User Row Locking (zero double-spend race).',
        '29. Generic Error Shield (never leak stack traces, SQL errors, or internal paths).',
        '30. Automated Supply-Chain Lock (dependency pinning + hash verify + vulnerability gate).'
    ],
    LAYER_4_CORE_RUNTIME_DB: [
        '31. Micro-Segmentation (App, DB, Queue on isolated subnets; 0% public DB exposure).',
        '32. Service Mesh with mTLS + strict NetworkPolicy (blocks lateral movement).',
        '33. Principle of Least Privilege (never root; minimal role per service).',
        '34. Immutable Read-Only Runtime (attackers cannot write/install binaries or files).',
        '35. Runtime Threat Detection (kill process immediately on unexpected shell/binary exec).',
        '36. Egress Firewall (block unauthorized outbound C2 or data exfiltration IPs).',
        '37. Encrypted Data Everywhere (AES-256-GCM at rest + TLS 1.3 in transit + field encryption).',
        '38. Immutable Append-Only Audit Logs (WORM — even compromised admin cannot erase logs).',
        '39. Air-Gapped / Immutable Offline Backups (3-2-1-1-0 rule).',
        '40. Continuous Automated Red-Teaming & Real-Time Anomaly Alerting + Auto-Lock.'
    ],
    LAYER_5_MILITARY_SECRET_VAULT: [
        '41. Zero Plaintext Secrets in code, repo, or DB — dedicated Vault / ENV KMS only.',
        '42. Network-Isolated Vault (100% disconnected from public web; mTLS internal access only).',
        '43. Envelope Encryption (Data Key encrypts data; Master Key encrypts Data Key).',
        '44. Hardware Security Module (HSM / FIPS 140-3) for root key operations.',
        '45. Shamir Secret Sharing / Split-Key Control (M-of-N owner quorum for root recovery).',
        '46. Short-Lived Dynamic Secrets (auto-created, auto-destroyed after task finishes).',
        '47. Automated Zero-Downtime Key & Secret Rotation.',
        '48. Multi-Party Approval (2-Man / 2FA + Timelock Quorum) on hot-wallet sweep/policy change.',
        '49. Real-Time Secret Leak Scanner (block commits containing keys/tokens before push).',
        '50. Honeytoken / Canary Traps + Auto Kill-Switch (instant alert + session revoke on touch).'
    ]
};

function getAllExtendedAttackCasesFlat() {
    return Object.entries(EXTENDED_ATTACK_CATALOG_201_350).flatMap(([category, list]) =>
        list.map((text) => ({ category, text }))
    );
}

function getAll50BarrierTipsFlat() {
    return Object.entries(BARRIER_VAULT_50_TIPS).flatMap(([layer, list]) =>
        list.map((text) => ({ layer, text }))
    );
}

function pickRotatingBarrierPromptContext(seedNum = 0) {
    const attacks = getAllExtendedAttackCasesFlat();
    const tips = getAll50BarrierTipsFlat();
    const chosenAttacks = [];
    const chosenTips = [];
    for (let i = 0; i < 6; i++) {
        chosenAttacks.push(attacks[(seedNum * 7 + i * 23) % attacks.length]);
    }
    for (let i = 0; i < 6; i++) {
        chosenTips.push(tips[(seedNum * 5 + i * 9) % tips.length]);
    }
    return {
        totalExtendedCases: attacks.length,
        totalBarrierTips: tips.length,
        focusAttacks: chosenAttacks,
        focusTips: chosenTips
    };
}

module.exports = {
    BOSS_4_PILLAR_DAILY_CHARTER,
    ARBITER_ELITE_PAIR,
    EXTENDED_ATTACK_CATALOG_201_350,
    BARRIER_VAULT_50_TIPS,
    getAllExtendedAttackCasesFlat,
    getAll50BarrierTipsFlat,
    pickRotatingBarrierPromptContext
};
