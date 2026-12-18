// Real-world TrustPay 3-Server Architecture Blueprint synthesized by Sector AIs:
// Server 1 (Kael UBG, Nyx BGA) · Server 2 (Vex NCA, Zane BSG) · Server 3 (Orin SBA, Rex VSG, Tom)

export const TRUSTPAY_BLUEPRINT_NODES = [
  {
    id: 'user_house',
    shortLabel: 'TrustPay House',
    title: 'TrustPay User House (MiniApp + Bot)',
    sectorAIs: ['Kael UBG', 'Nyx BGA'],
    colorHex: 0x10b981,
    accentCss: '#10b981',
    // Relative position on the tabletop holo-pad (x, z)
    pos: [-1.18, 0.56],
    buildingType: 'house',
    host: 'trustpay-bot.com · Telegram MiniApp',
    summaryBn: 'ইউজাররা এখান থেকে Crypto Buy, USDT (BEP20/TON) Deposit, GRAM Deposit ও Fiat Withdraw রিকোয়েস্ট পাঠায়।',
    flowSteps: [
      'MiniApp UI -> 4-Layer Nested Onion Deadcode (O4{...}[canary:nonce]) প্যাক করে',
      'POST /api/miniapp/buy-crypto ও /usdt-bep20/session সরাসরি Filter-1-এ যায়',
      'রিয়েলটাইম পেআউট ও ব্যালেন্স ক্রেডিট এখান থেকেই ইউজার দেখতে পায়'
    ],
    securityBadges: ['4-Layer AES-256-GCM', 'Canary Trap', 'Provenance Seal']
  },
  {
    id: 'filter_gate',
    shortLabel: 'Filter 1+2 (S2)',
    title: 'Server 2 · Main Filter-1 & Parallel Filter-2',
    sectorAIs: ['Vex NCA', 'Zane BSG'],
    colorHex: 0x06b6d4,
    accentCss: '#06b6d4',
    pos: [-0.38, -0.58],
    buildingType: 'prism',
    host: 'systeam-and-ai-workflow.onrender.com',
    summaryBn: 'প্রতিটি API রিকোয়েস্ট ১২ মাইক্রোসেকেন্ডে ভাইরাস/ক্যানারি চেক করে, অটো-ক্লোন (২→৬৪ লেন) করে ভেরিফাই করে।',
    flowSteps: [
      '3-Stage Virus Middleware (~12µs) -> XSS/SQLi/Proto ব্লক',
      'Main Filter-1 -> O4 শেল, Canary Registry ও HMAC-SHA256 চেক',
      'Parallel Filter-2 (2..64 Auto-Clones) -> Nonce Burn + L1→L4 আনর‍্যাপ + NC_MIND 48 Serials'
    ],
    securityBadges: ['12µs Virus Gate', 'Auto-Scale 64 Lanes', 'Nonce Burn']
  },
  {
    id: 'server1_core',
    shortLabel: 'Server 1 Core',
    title: 'Server 1 · Core Crypto & Payout Engine',
    sectorAIs: ['Nyx BGA', 'Rex VSG'],
    colorHex: 0x8b5cf6,
    accentCss: '#8b5cf6',
    pos: [0.46, -0.44],
    buildingType: 'tower',
    host: 'trustpay-bot.com · Node Core + Supabase',
    summaryBn: 'ভেরিফায়েড রিকোয়েস্ট রিসিভ করে payoutQueue, atomic BDT ক্রেডিট এবং অন-চেইন ট্রান্সফার কন্ট্রোল করে।',
    flowSteps: [
      'Filter-2 থেকে VALID_INTERNAL সিগন্যাল পেলেই payoutQueue চালু হয়',
      'usdtBep20Engine ($0.05 fee) + TON GRAM/USDT অন-চেইন চেকার চালায়',
      'Supabase (tp_firestore_docs) লেজারে অ্যাটমিক রেকর্ড সেভ করে'
    ],
    securityBadges: ['Atomic Ledger', 'ENV Wallet Lock', 'HMAC S1↔S2']
  },
  {
    id: 'blockchain_vault',
    shortLabel: 'USD/TON Vault',
    title: 'Master Blockchain Vault (TON + BSC BEP20)',
    sectorAIs: ['Rex VSG', 'Orin SBA'],
    colorHex: 0xf59e0b,
    accentCss: '#f59e0b',
    pos: [1.22, 0.24],
    buildingType: 'dome',
    host: 'TON Mainnet (GRAM/USDT) + BSC Mainnet (USDT)',
    summaryBn: 'বস মারুফের স্থায়ী মাস্টার ওয়ালেট — রিয়েল GRAM ও USDT ডিপোজিট অটো-সুইপ হয়ে এখানে আসে এবং ইউজারে যায়।',
    flowSteps: [
      'TON Mainnet: BOT_TON_ADDRESS থেকে ইনস্ট্যান্ট GRAM ও TON-USDT সেটেলমেন্ট',
      'BSC Mainnet: BOT_EVM_ADDRESS-এ BEP-20 USDT অটো-সুইপ',
      'ডিরেক্ট Amount + 6-Digit Google 2FA ছাড়া ১ পয়সাও বাইরে যেতে পারে না'
    ],
    securityBadges: ['Permanent ENV Address', 'On-Chain Verified', 'Zero Auto-Swap']
  },
  {
    id: 'server3_vault',
    shortLabel: 'Server 3 Vault',
    title: 'Server 3 · Zero-Website Headless Admin API',
    sectorAIs: ['Orin SBA', 'Tom'],
    colorHex: 0xf43f5e,
    accentCss: '#f43f5e',
    pos: [0.32, 0.72],
    buildingType: 'fortress',
    host: 'tp-admin-maruf.onrender.com (404 Web)',
    summaryBn: 'কোনো ওয়েবসাইট নেই (সব ওয়েব রুট 404)! ৫-লেয়ার ব্যারিয়ার (L1–L5) ও System-B দিয়ে শুধু অ্যাডমিন অ্যাপ রিকোয়েস্ট নেয়।',
    flowSteps: [
      'L1 Prefix + L2 Dual PC/Mobile Secret HMAC + L3 ±90s Nonce Burn',
      'L4 <<ADDR:...>> লসলেস ডেলিমিটার + L5 System-B 3-Strike Auto-Evacuate',
      'X-TP-S3-Master-Verified HMAC সাইন করে Server 1 ও Master Vault কন্ট্রোল করে'
    ],
    securityBadges: ['Zero Website (404)', '5-Layer Barrier', 'System-B Standby']
  },
  {
    id: 'boss_apps',
    shortLabel: 'Boss Apps',
    title: 'Boss Desktop & Native Android APK',
    sectorAIs: ['Tom', 'Kael UBG'],
    colorHex: 0xd946ef,
    accentCss: '#d946ef',
    pos: [-0.46, 0.84],
    buildingType: 'monolith',
    host: '127.0.0.1:17930 PC · TrustPay-Admin.apk',
    summaryBn: 'বস মারুফের হার্ডওয়্যার-লকড ১-অফ-১ ডেস্কটপ ও মোবাইল অ্যাপ — ৩৩০-অক্ষর সিল ও Google 2FA দিয়ে কানেক্টেড।',
    flowSteps: [
      '330-Char Master Seal (TPSEAL330~) + 200-Char HW Deadcode ভেরিফাই',
      'Google 2FA (2h Session) -> HMAC sessionToken নিয়ে Server 3-এ এনক্রিপ্টেড কল',
      '60-Second One-Time Supabase QR Drop দিয়ে নিরাপদে মোবাইল লিংক'
    ],
    securityBadges: ['1-of-1 HW Lock', '330-Char Seal', 'Google 2FA']
  }
];

export const TRUSTPAY_BLUEPRINT_FLOWS = [
  // API Deadcode Request: User House -> Filter-1/2 Gatehouse
  { id: 'f_api_req', from: 'user_house', to: 'filter_gate', colorHex: 0x38bdf8, label: 'API O4 Request', speed: 0.52, arcH: 0.42 },
  // Accepted Packet: Filter-1/2 -> Server 1 Core
  { id: 'f_api_acc', from: 'filter_gate', to: 'server1_core', colorHex: 0x34d399, label: 'Filter Accepted', speed: 0.58, arcH: 0.36 },
  // USD/GRAM On-Chain Dispatch: Server 1 -> Master Blockchain Vault
  { id: 'f_usd_out', from: 'server1_core', to: 'blockchain_vault', colorHex: 0xfbbf24, label: 'USD / GRAM TX', speed: 0.46, arcH: 0.44 },
  // Payout / Credit Return: Master Blockchain Vault -> TrustPay User House
  { id: 'f_usd_user', from: 'blockchain_vault', to: 'user_house', colorHex: 0x2dd4bf, label: 'Live Payout', speed: 0.34, arcH: 0.58 },
  // Admin Encrypted Command: Boss Apps -> Server 3 Headless Vault
  { id: 'f_adm_s3', from: 'boss_apps', to: 'server3_vault', colorHex: 0xe879f9, label: 'Admin 2FA + Seal', speed: 0.50, arcH: 0.34 },
  // Server 3 Verified Bridge -> Server 1 Core
  { id: 'f_s3_s1', from: 'server3_vault', to: 'server1_core', colorHex: 0xfb7185, label: 'L1-L5 Verified', speed: 0.48, arcH: 0.38 },
  // Server 3 Direct Vault Control -> Master Blockchain Vault
  { id: 'f_s3_vault', from: 'server3_vault', to: 'blockchain_vault', colorHex: 0xf59e0b, label: 'Master Vault Control', speed: 0.42, arcH: 0.40 }
];
