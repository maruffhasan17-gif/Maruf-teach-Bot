import React, { useState, useEffect, useCallback } from 'react';
import {
  Settings,
  TrendingUp,
  Gem,
  DollarSign,
  CreditCard,
  Copy,
  Check,
  Zap,
  Sparkles,
  AlertTriangle,
  X,
  Sliders,
  Send,
  Loader2,
  RefreshCw,
  CheckCircle2,
  Save,
  ShieldCheck
} from 'lucide-react';

// Delicate botanical lotus watermark matching TrustPay Pearl-Glass aesthetic
function LotusWatermark({ className = '' }) {
  return (
    <svg
      viewBox="0 0 220 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      <path
        d="M110 170C110 170 72 142 66 96C62 66 86 38 110 22C134 38 158 66 154 96C148 142 110 170 110 170Z"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M110 170C110 170 50 154 28 114C16 92 24 66 44 54C66 74 86 112 110 170Z"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M110 170C110 170 170 154 192 114C204 92 196 66 176 54C154 74 134 112 110 170Z"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M110 170C110 170 36 164 14 134C32 122 58 124 84 142"
        stroke="currentColor"
        strokeWidth="1.1"
      />
      <path
        d="M110 170C110 170 184 164 206 134C188 122 162 124 136 142"
        stroke="currentColor"
        strokeWidth="1.1"
      />
      <path d="M110 24V170" stroke="currentColor" strokeWidth="1" strokeDasharray="3 4" />
    </svg>
  );
}

// Reusable tactile TrustPay pearl-glass toggle pill
function TactileToggle({ checked, onChange, activeColor = 'emerald', ariaLabel }) {
  const trackActive =
    activeColor === 'violet'
      ? 'bg-gradient-to-r from-violet-600 to-fuchsia-500'
      : 'bg-gradient-to-r from-emerald-500 to-teal-500';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      aria-label={ariaLabel}
      onClick={onChange}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-all duration-200 cursor-pointer ${
        checked ? trackActive : 'bg-slate-300 dark:bg-slate-700'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

export function BotSettingsView({ useBotDataHook, useThemeHook, apiBase = '' }) {
  const themeCtx = useThemeHook ? useThemeHook() : {};
  const isDark = themeCtx?.isDark ?? themeCtx?.theme === 'dark';
  const botDataCtx = useBotDataHook ? useBotDataHook() : {};
  const data = botDataCtx?.data || {};
  const cleanBase = String(apiBase || '').replace(/\/$/, '');

  const [settings, setSettings] = useState({
    adminBkash: '01xxxxxxxx',
    adminNagad: '01xxxxxxxx',
    gramAmount: '0.07',
    usdtAmount: '0.05',
    dailyWithdrawLimit: 50,
    userLogGroupId: '',
    payoutGroupId: '@TrustPay_payout',
    withdrawEnabled: true,
    bkashWithdrawEnabled: false,
    nagadWithdrawEnabled: true,
    withdrawDisabledNotice: '',
    bkashDisabledNotice: '',
    nagadDisabledNotice: ''
  });
  const [saving, setSaving] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const [copiedField, setCopiedField] = useState('');

  const [adsgramCfg, setAdsgramCfg] = useState({
    adsgramBlockId: '',
    adsgramRewardBdt: '0.25',
    adsgramDailyLimit: '5'
  });
  const [savingAdsgram, setSavingAdsgram] = useState(false);

  const [dailyBonusCfg, setDailyBonusCfg] = useState({
    enabled: true,
    rewards: ['0.10', '0.20', '0.30', '0.40', '0.50', '0.60', '5.00']
  });
  const [savingDailyBonus, setSavingDailyBonus] = useState(false);

  const triggerToast = useCallback((message, type = 'success') => {
    setToast({ show: true, message, type });
  }, []);

  useEffect(() => {
    if (!toast.show) return;
    const t = setTimeout(() => setToast((prev) => ({ ...prev, show: false })), 3800);
    return () => clearTimeout(t);
  }, [toast.show, toast.message]);

  const loadAllSettings = useCallback(async (isManual = false) => {
    if (isManual) setReloading(true);
    try {
      await Promise.all([
        fetch(`${cleanBase}/api/settings`)
          .then((r) => r.json())
          .then((d) => setSettings((prev) => ({ ...prev, ...d })))
          .catch(() => {}),

        fetch(`${cleanBase}/api/admin/limits`)
          .then((r) => r.json())
          .then((d) => {
            if (d && d.limit) setSettings((prev) => ({ ...prev, dailyWithdrawLimit: d.limit }));
          })
          .catch(() => {}),

        fetch(`${cleanBase}/api/admin/tasks`)
          .then((r) => r.json())
          .then((d) => {
            if (d?.success && d.adsgram) {
              setAdsgramCfg({
                adsgramBlockId: String(d.adsgram.adsgramBlockId || ''),
                adsgramRewardBdt: String(d.adsgram.adsgramRewardBdt ?? '0.25'),
                adsgramDailyLimit: String(d.adsgram.adsgramDailyLimit ?? '5')
              });
            }
          })
          .catch(() => {}),

        fetch(`${cleanBase}/api/admin/daily-bonus/config`)
          .then((r) => r.json())
          .then((d) => {
            if (d?.success && d.config && Array.isArray(d.config.rewards) && d.config.rewards.length === 7) {
              setDailyBonusCfg({
                enabled: d.config.enabled !== false,
                rewards: d.config.rewards.map((v) => String(Number(v).toFixed(2)))
              });
            }
          })
          .catch(() => {})
      ]);
      if (isManual) triggerToast('সর্বশেষ সেটিংস সিঙ্ক করা হয়েছে!', 'success');
    } finally {
      if (isManual) setReloading(false);
    }
  }, [cleanBase, triggerToast]);

  useEffect(() => {
    loadAllSettings(false);
  }, [loadAllSettings]);

  const handleSaveDailyBonus = async () => {
    setSavingDailyBonus(true);
    try {
      const res = await fetch(`${cleanBase}/api/admin/daily-bonus/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: dailyBonusCfg.enabled,
          rewards: dailyBonusCfg.rewards.map((v) => parseFloat(v) || 0)
        })
      });
      const json = await res.json();
      if (json?.success) {
        triggerToast('Daily Bonus 7-Day Streak rewards live আপডেট হয়েছে!', 'success');
      } else {
        triggerToast(json?.error || 'Failed to update Daily Bonus config', 'error');
      }
    } catch (err) {
      triggerToast('Error: ' + err.message, 'error');
    } finally {
      setSavingDailyBonus(false);
    }
  };

  const handleSaveAdsgram = async () => {
    setSavingAdsgram(true);
    try {
      const res = await fetch(`${cleanBase}/api/admin/adsgram-config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adsgramBlockId: String(adsgramCfg.adsgramBlockId || '').trim(),
          adsgramRewardBdt: parseFloat(adsgramCfg.adsgramRewardBdt),
          adsgramDailyLimit: parseInt(adsgramCfg.adsgramDailyLimit, 10)
        })
      });
      const json = await res.json();
      if (json?.success) {
        triggerToast(
          `AdsGram Block ID (${json.adsgram?.adsgramBlockId || 'OFF'}) সাথে সাথে লাইভ আপডেট হয়েছে!`,
          'success'
        );
      } else {
        triggerToast(json?.error || 'Failed to update AdsGram Block ID', 'error');
      }
    } catch (err) {
      triggerToast('Error: ' + err.message, 'error');
    } finally {
      setSavingAdsgram(false);
    }
  };

  const handleCopy = (val, field) => {
    if (!val) return;
    navigator.clipboard?.writeText(String(val)).catch(() => {});
    setCopiedField(field);
    setTimeout(() => setCopiedField(''), 2000);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`${cleanBase}/api/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings)
      });
      const resData = await res.json();

      if (settings.dailyWithdrawLimit) {
        await fetch(`${cleanBase}/api/admin/limits`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ limit: settings.dailyWithdrawLimit })
        });
      }

      if (resData.success) {
        triggerToast('সেটিংস সফলভাবে সেভ ও লাইভ বটে প্রয়োগ করা হয়েছে!', 'success');
      } else {
        triggerToast(resData.error || 'Failed to save settings.', 'error');
      }
    } catch (err) {
      triggerToast('Error: ' + err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  // TrustPay Botanical Pearl-Glass styling primitives
  const pearlPod = isDark
    ? 'bg-[#111022]/95 border border-violet-500/20 rounded-[28px] shadow-[0_16px_40px_-14px_rgba(0,0,0,0.65)] text-slate-100'
    : 'bg-white border border-violet-200/70 rounded-[28px] shadow-[0_14px_36px_-14px_rgba(109,40,217,0.14)] text-[#1E1B4B]';

  const softInset = isDark
    ? 'bg-[#0B0A18]/90 border border-violet-500/20'
    : 'bg-[#F8F6FE]/90 border border-violet-200/65';

  const inputClass = isDark
    ? 'w-full h-11 px-4 rounded-2xl bg-[#0B0A18] border border-violet-500/25 text-white font-mono font-bold text-sm outline-none focus:border-violet-400 transition-colors'
    : 'w-full h-11 px-4 rounded-2xl bg-[#F8F6FE] border border-violet-200/80 text-[#1E1B4B] font-mono font-bold text-sm outline-none focus:border-violet-500 focus:bg-white transition-colors';

  const pillBtn = isDark
    ? 'bg-[#181630] hover:bg-[#1E1B3B] border border-violet-500/25 text-slate-100'
    : 'bg-white hover:bg-violet-50/70 border border-violet-200/80 text-[#1E1B4B] shadow-[0_6px_18px_-8px_rgba(109,40,217,0.18)]';

  const gramBuyRate = parseFloat(data?.buyRates?.GRAM || data?.realGramBdt || 160.0).toFixed(2);
  const gramSellRate = parseFloat(data?.sellRates?.GRAM || 120.0).toFixed(2);
  const gramProfit = parseFloat(data?.profitMargins?.GRAM || 40.0).toFixed(2);
  const usdtBuyRate = parseFloat(data?.buyRates?.USDT || data?.realUsdtBdt || 130.0).toFixed(2);
  const weeklyMaxPayout = dailyBonusCfg.rewards
    .reduce((acc, v) => acc + (parseFloat(v) || 0), 0)
    .toFixed(2);

  const isMasterWithdrawOn = settings.withdrawEnabled !== false;
  const isBkashOn = Boolean(settings.bkashWithdrawEnabled);
  const isNagadOn = settings.nagadWithdrawEnabled !== false;

  return (
    <div className="tp-tab-in max-w-5xl space-y-6 pb-10">
      {/* FLOATING PEARL-GLASS TOAST */}
      {toast.show && (
        <div
          className={`fixed top-5 right-5 z-50 max-w-md px-5 py-3 rounded-full shadow-xl text-xs font-extrabold flex items-center gap-2.5 ${
            toast.type === 'error'
              ? 'bg-gradient-to-r from-rose-500 to-rose-600 text-white shadow-[0_14px_30px_-8px_rgba(225,29,72,0.5)]'
              : 'bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 text-white shadow-[0_14px_30px_-8px_rgba(16,185,129,0.5)]'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle size={15} className="shrink-0" />
          ) : (
            <CheckCircle2 size={15} className="shrink-0" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast((prev) => ({ ...prev, show: false }))}
            className="ml-1 p-0.5 rounded-full hover:bg-white/20 cursor-pointer"
            aria-label="Close notification"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* PEARL-GLASS HERO HEADER WITH LOTUS WATERMARK */}
      <div className={`relative overflow-hidden p-5 sm:p-6 ${pearlPod}`}>
        <LotusWatermark
          className={`absolute -right-6 -top-6 w-52 h-48 ${
            isDark ? 'text-violet-400/[0.06]' : 'text-violet-400/[0.14]'
          }`}
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-500 text-white flex items-center justify-center shrink-0 shadow-[0_10px_24px_-6px_rgba(124,58,237,0.45)]">
              <Settings size={22} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-500/12 dark:text-emerald-300 dark:border-emerald-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Bot Sync
                </span>
                <span className="text-[11px] font-bold text-violet-600 dark:text-violet-300">
                  Executive Control Studio
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#1E1B4B] dark:text-white">
                বট সেটিংস ও রেট কনফিগারেশন (Bot Settings)
              </h1>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                অ্যাডমিন পেমেন্ট নম্বর, দৈনিক ক্যাশআউট লিমিট ও টেলিগ্রাম চ্যানেল/গ্রুপ পরিচালনা করুন
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => loadAllSettings(true)}
            disabled={reloading}
            className={`h-10 px-4 rounded-full text-xs font-extrabold inline-flex items-center gap-2 transition-all cursor-pointer disabled:opacity-65 ${pillBtn}`}
          >
            {reloading ? (
              <Loader2 size={14} className="animate-spin text-violet-600 dark:text-violet-400" />
            ) : (
              <RefreshCw size={14} className="text-violet-600 dark:text-violet-400" />
            )}
            <span>{reloading ? 'Syncing...' : 'Sync Config'}</span>
          </button>
        </div>
      </div>

      {/* POD 1: FIXED EXCHANGE RATES OVERVIEW */}
      <div className={`p-6 space-y-4 ${pearlPod}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-2xl bg-violet-50 border border-violet-200/80 text-violet-600 dark:bg-violet-500/15 dark:border-violet-500/25 dark:text-violet-300 flex items-center justify-center">
              <TrendingUp size={17} />
            </span>
            <div>
              <h2 className="text-sm font-black text-[#1E1B4B] dark:text-white">
                বর্তমান ফিক্সড এক্সচেঞ্জ রেট (Fixed Exchange Rates)
              </h2>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Real-time treasury buy, sell & margin pricing
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-500/12 dark:text-emerald-300 dark:border-emerald-500/30">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            অটো-কনভার্সন চালু
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* GRAM Rate Card */}
          <div className={`p-5 rounded-[22px] space-y-2.5 ${softInset}`}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                GRAM Buy Rate
              </span>
              <span className="w-9 h-9 rounded-2xl bg-violet-100/80 border border-violet-200/80 text-violet-600 dark:bg-violet-500/15 dark:border-violet-500/25 dark:text-violet-300 flex items-center justify-center">
                <Gem size={17} />
              </span>
            </div>
            <div className="text-2xl font-black font-mono tabular-nums tracking-tight text-[#1E1B4B] dark:text-white">
              1 GRAM = <span className="text-violet-600 dark:text-violet-300">{gramBuyRate} ৳</span>{' '}
              <span className="text-xs font-extrabold text-slate-400">BDT</span>
            </div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              লাইভ বাই রেট (সেল রেট: ৳{gramSellRate} | প্রফিট: ৳{gramProfit}/টি)
            </p>
          </div>

          {/* USDT Rate Card */}
          <div className={`p-5 rounded-[22px] space-y-2.5 ${softInset}`}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                USDT Buy Rate
              </span>
              <span className="w-9 h-9 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-600 dark:bg-emerald-500/15 dark:border-emerald-500/25 dark:text-emerald-400 flex items-center justify-center">
                <DollarSign size={17} />
              </span>
            </div>
            <div className="text-2xl font-black font-mono tabular-nums tracking-tight text-[#1E1B4B] dark:text-white">
              1 USDT = <span className="text-emerald-600 dark:text-emerald-400">{usdtBuyRate} ৳</span>{' '}
              <span className="text-xs font-extrabold text-slate-400">BDT</span>
            </div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              ফিক্সড বাই রেট (সেল রেট: ৳118.00 | প্রফিট: ৳12.00/টি)
            </p>
          </div>
        </div>
      </div>

      {/* MAIN SETTINGS FORM */}
      <form onSubmit={handleSave} className="space-y-6">
        {/* POD 2: ADMIN RECEIVING ACCOUNTS (bKash & Nagad) */}
        <div className={`p-6 space-y-4 ${pearlPod}`}>
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-2xl bg-sky-50 border border-sky-200/80 text-sky-600 dark:bg-sky-500/15 dark:border-sky-500/25 dark:text-sky-300 flex items-center justify-center shrink-0">
              <CreditCard size={17} />
            </span>
            <div>
              <h2 className="text-sm font-black text-[#1E1B4B] dark:text-white">
                অ্যাডমিন পেমেন্ট রিসিভিং অ্যাকাউন্ট (bKash & Nagad)
              </h2>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                ইউজাররা ক্রিপ্টো কিনতে বা ব্যালেন্স ডিপোজিট করতে এই নম্বরগুলোতে টাকা সেন্ডমানি বা ক্যাশ-ইন করবে।
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* bKash Number */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                অ্যাডমিন বিকাশ পার্সোনাল নম্বর (bKash Personal)
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={settings.adminBkash}
                  onChange={(e) => setSettings({ ...settings, adminBkash: e.target.value })}
                  placeholder="017xxxxxxxx"
                  className={`${inputClass} pr-11`}
                  required
                />
                <button
                  type="button"
                  onClick={() => handleCopy(settings.adminBkash, 'bkash')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:text-violet-600 hover:bg-violet-50 dark:text-slate-400 dark:hover:text-violet-300 dark:hover:bg-violet-500/15 transition-colors cursor-pointer"
                  title="কপি করুন"
                >
                  {copiedField === 'bkash' ? (
                    <Check size={15} className="text-emerald-500" />
                  ) : (
                    <Copy size={15} />
                  )}
                </button>
              </div>
            </div>

            {/* Nagad Number */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                অ্যাডমিন নগদ পার্সোনাল নম্বর (Nagad Personal)
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={settings.adminNagad}
                  onChange={(e) => setSettings({ ...settings, adminNagad: e.target.value })}
                  placeholder="018xxxxxxxx"
                  className={`${inputClass} pr-11`}
                  required
                />
                <button
                  type="button"
                  onClick={() => handleCopy(settings.adminNagad, 'nagad')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:text-violet-600 hover:bg-violet-50 dark:text-slate-400 dark:hover:text-violet-300 dark:hover:bg-violet-500/15 transition-colors cursor-pointer"
                  title="কপি করুন"
                >
                  {copiedField === 'nagad' ? (
                    <Check size={15} className="text-emerald-500" />
                  ) : (
                    <Copy size={15} />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* POD 3: ADSGRAM BLOCK ID INSTANT LIVE CONTROL */}
        <div className={`p-6 space-y-4 ${pearlPod}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-2xl bg-indigo-50 border border-indigo-200/80 text-indigo-600 dark:bg-indigo-500/15 dark:border-indigo-500/25 dark:text-indigo-300 flex items-center justify-center">
                <Zap size={17} />
              </span>
              <div>
                <h2 className="text-sm font-black text-[#1E1B4B] dark:text-white">
                  AdsGram Reward Block ID
                </h2>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Instant Live Update — No Restart Required
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold border ${
                adsgramCfg.adsgramBlockId
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/12 dark:text-emerald-300 dark:border-emerald-500/30'
                  : 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-white/[0.06] dark:text-slate-400 dark:border-white/10'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  adsgramCfg.adsgramBlockId ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
              />
              {adsgramCfg.adsgramBlockId ? `LIVE: ${adsgramCfg.adsgramBlockId}` : 'DISABLED'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                AdsGram Block ID
              </label>
              <input
                type="text"
                value={adsgramCfg.adsgramBlockId}
                onChange={(e) => setAdsgramCfg({ ...adsgramCfg, adsgramBlockId: e.target.value })}
                placeholder="e.g. 64679"
                className={inputClass}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Reward Per Ad (৳ BDT)
              </label>
              <input
                type="number"
                step="0.05"
                value={adsgramCfg.adsgramRewardBdt}
                onChange={(e) => setAdsgramCfg({ ...adsgramCfg, adsgramRewardBdt: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Daily Ad Limit / User
              </label>
              <input
                type="number"
                min="1"
                max="20"
                value={adsgramCfg.adsgramDailyLimit}
                onChange={(e) => setAdsgramCfg({ ...adsgramCfg, adsgramDailyLimit: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex items-center justify-end pt-1">
            <button
              type="button"
              disabled={savingAdsgram}
              onClick={handleSaveAdsgram}
              className="h-10 px-5 rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-500 hover:brightness-105 text-white text-xs font-black inline-flex items-center gap-2 shadow-[0_10px_24px_-8px_rgba(124,58,237,0.5)] transition-all cursor-pointer disabled:opacity-60"
            >
              <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">
                {savingAdsgram ? <Loader2 size={12} className="animate-spin" /> : <Zap size={12} />}
              </span>
              <span>{savingAdsgram ? 'Saving...' : 'Save AdsGram Block ID Live'}</span>
            </button>
          </div>
        </div>

        {/* POD 4: DAILY BONUS & 7-DAY WEEKLY STREAK REWARDS */}
        <div className={`p-6 space-y-4 ${pearlPod}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-2xl bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-500 text-white flex items-center justify-center shrink-0 shadow-[0_8px_18px_-6px_rgba(147,51,234,0.45)]">
                <Sparkles size={17} />
              </span>
              <div>
                <h2 className="text-sm font-black text-[#1E1B4B] dark:text-white">
                  Daily Bonus & 7-Day Weekly Streak Rewards
                </h2>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  প্রতি দিনের (Day 1–Day 7) বোনাস অ্যামাউন্ট (BDT) এখান থেকে লাইভ পরিবর্তন করুন। কোনো দিন মিস করলে স্ট্রিক Day 1-এ রিসেট হয় এবং একই সপ্তাহে ডাবল বোনাস দেয় না।
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <span
                className={`px-3 py-1 rounded-full text-[11px] font-extrabold border ${
                  dailyBonusCfg.enabled
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/12 dark:text-emerald-300 dark:border-emerald-500/30'
                    : 'bg-rose-50 text-rose-600 border-rose-200/80 dark:bg-rose-500/12 dark:text-rose-300 dark:border-rose-500/30'
                }`}
              >
                {dailyBonusCfg.enabled ? 'Daily Bonus ON' : 'Daily Bonus OFF'}
              </span>
              <TactileToggle
                checked={dailyBonusCfg.enabled}
                onChange={() => setDailyBonusCfg((prev) => ({ ...prev, enabled: !prev.enabled }))}
                ariaLabel="Toggle Daily Bonus"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {dailyBonusCfg.rewards.map((val, idx) => {
              const isJackpot = idx === 6;
              return (
                <div key={idx} className="space-y-1.5">
                  <label
                    className={`block text-[10.5px] font-black uppercase tracking-wide ${
                      isJackpot
                        ? 'text-fuchsia-600 dark:text-fuchsia-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {isJackpot ? 'Day 7 (Jackpot)' : `Day ${idx + 1} (৳)`}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="500"
                    value={val}
                    onChange={(e) => {
                      const next = [...dailyBonusCfg.rewards];
                      next[idx] = e.target.value;
                      setDailyBonusCfg({ ...dailyBonusCfg, rewards: next });
                    }}
                    className={`w-full h-11 px-3 rounded-2xl font-mono font-bold text-sm border outline-none transition-colors ${
                      isJackpot
                        ? isDark
                          ? 'bg-fuchsia-950/35 border-fuchsia-500/45 text-fuchsia-200 focus:border-fuchsia-400'
                          : 'bg-fuchsia-50/85 border-fuchsia-300/80 text-fuchsia-800 focus:border-fuchsia-500 focus:bg-white'
                        : isDark
                          ? 'bg-[#0B0A18] border-violet-500/25 text-white focus:border-violet-400'
                          : 'bg-[#F8F6FE] border-violet-200/80 text-[#1E1B4B] focus:border-violet-500 focus:bg-white'
                    }`}
                  />
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-50/80 text-slate-600 border border-emerald-200/70 dark:bg-emerald-500/10 dark:text-slate-300 dark:border-emerald-500/25">
              <span>Weekly Max Payout / User:</span>
              <b className="text-emerald-600 dark:text-emerald-400 font-mono font-black tabular-nums">
                ৳{weeklyMaxPayout} BDT
              </b>
            </span>

            <button
              type="button"
              disabled={savingDailyBonus}
              onClick={handleSaveDailyBonus}
              className="h-10 px-5 rounded-full bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-500 hover:brightness-105 text-white text-xs font-black inline-flex items-center gap-2 shadow-[0_10px_24px_-8px_rgba(124,58,237,0.5)] transition-all cursor-pointer disabled:opacity-60"
            >
              <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center">
                {savingDailyBonus ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : (
                  <Sparkles size={12} />
                )}
              </span>
              <span>{savingDailyBonus ? 'Saving...' : 'Save Daily Bonus Live'}</span>
            </button>
          </div>
        </div>

        {/* POD 5: WITHDRAWAL MASTER CONTROLS & GATEWAY SWITCHES */}
        <div className={`p-6 space-y-5 ${pearlPod}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-600 dark:bg-amber-500/15 dark:border-amber-500/25 dark:text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle size={17} />
              </span>
              <div>
                <h2 className="text-sm font-black text-[#1E1B4B] dark:text-white">
                  উইথড্রয়াল সিস্টেম কন্ট্রোল ও গেটওয়ে সুইচ (Withdrawal Master Controls)
                </h2>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                  প্রয়োজনে সকল উইথড্র সাময়িকভাবে অফ করতে পারবেন অথবা বিকাশ বা নগদের লিমিট শেষ হলে নির্দিষ্ট মেথডটি অফ করে দিতে পারবেন।
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold border ${
                isMasterWithdrawOn
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/12 dark:text-emerald-300 dark:border-emerald-500/30'
                  : 'bg-rose-50 text-rose-600 border-rose-200/80 dark:bg-rose-500/12 dark:text-rose-300 dark:border-rose-500/30'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isMasterWithdrawOn ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
              />
              {isMasterWithdrawOn ? 'উইথড্রয়াল সিস্টেম চালু' : 'উইথড্রয়াল সিস্টেম সাময়িক বন্ধ'}
            </span>
          </div>

          {/* Master Withdrawal Switch Row */}
          <div className={`p-4 sm:p-5 rounded-[22px] space-y-3 ${softInset}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-black text-[#1E1B4B] dark:text-white">
                    মাস্টার সুইচ: সকল উইথড্র (All Withdrawals)
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                      isMasterWithdrawOn
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {isMasterWithdrawOn ? 'চালু' : 'সাময়িক বন্ধ'}
                  </span>
                </div>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                  এটি বন্ধ করলে কোনো ইউজার অ্যাপে কোনো উইথড্র রিকোয়েস্ট পাঠাতে পারবে না।
                </p>
              </div>

              <div className="flex items-center gap-3">
                <TactileToggle
                  checked={isMasterWithdrawOn}
                  onChange={() =>
                    setSettings((prev) => ({
                      ...prev,
                      withdrawEnabled: prev.withdrawEnabled === false ? true : false
                    }))
                  }
                  ariaLabel="Toggle All Withdrawals"
                />
                <button
                  type="button"
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      withdrawEnabled: prev.withdrawEnabled === false ? true : false
                    }))
                  }
                  className={`h-9 px-4 rounded-full text-xs font-black transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                    isMasterWithdrawOn
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-105 text-white shadow-[0_8px_18px_-6px_rgba(16,185,129,0.45)]'
                      : 'bg-gradient-to-r from-rose-500 to-rose-600 hover:brightness-105 text-white shadow-[0_8px_18px_-6px_rgba(225,29,72,0.45)]'
                  }`}
                >
                  {isMasterWithdrawOn ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}
                  <span>
                    {isMasterWithdrawOn
                      ? 'উইথড্র চালু আছে (বন্ধ করুন)'
                      : 'উইথড্র বন্ধ আছে (চালু করুন)'}
                  </span>
                </button>
              </div>
            </div>

            {!isMasterWithdrawOn && (
              <div className="pt-1">
                <label className="block text-[10.5px] font-extrabold uppercase tracking-wider text-rose-500 dark:text-rose-400 mb-1">
                  উইথড্র বন্ধ থাকার নোটিশ (Optional Notice)
                </label>
                <input
                  type="text"
                  value={settings.withdrawDisabledNotice || ''}
                  onChange={(e) =>
                    setSettings({ ...settings, withdrawDisabledNotice: e.target.value })
                  }
                  placeholder="যেমন: মেইনটেন্যান্সের কারণে উইথড্র সাময়িক বন্ধ আছে..."
                  className={inputClass}
                />
              </div>
            )}
          </div>

          {/* Individual Gateway Switches: bKash & Nagad */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* bKash Gateway Switch */}
            <div className={`p-4 sm:p-5 rounded-[22px] space-y-3.5 ${softInset}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    data-keep-light="true"
                    className="w-8 h-8 rounded-xl bg-white p-1 border border-violet-200/70 shadow-xs flex items-center justify-center shrink-0"
                  >
                    <img
                      src="https://raw.githubusercontent.com/maruffhasan17-gif/Maruf-teach-Bot/main/miniapp/src/assets/bkash.png"
                      alt="bKash"
                      className="w-full h-full object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  </div>
                  <div>
                    <div className="text-xs font-black text-[#1E1B4B] dark:text-white">
                      বিকাশ উইথড্র (bKash)
                    </div>
                    <span
                      className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-black ${
                        isBkashOn
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isBkashOn ? 'চালু' : 'লিমিট শেষ / বন্ধ'}
                    </span>
                  </div>
                </div>

                <TactileToggle
                  checked={isBkashOn}
                  onChange={() =>
                    setSettings((prev) => ({
                      ...prev,
                      bkashWithdrawEnabled: !prev.bkashWithdrawEnabled
                    }))
                  }
                  ariaLabel="Toggle bKash Withdraw"
                />
              </div>

              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-relaxed">
                বিকাশে ব্যালেন্স না থাকলে বা লিমিট শেষ হলে বন্ধ রাখুন। ইউজারকে নগদে উইথড্র নেওয়ার গাইড দিবে।
              </p>

              <button
                type="button"
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    bkashWithdrawEnabled: !prev.bkashWithdrawEnabled
                  }))
                }
                className={`w-full h-10 rounded-full text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  isBkashOn
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-105 text-white shadow-[0_8px_18px_-6px_rgba(16,185,129,0.45)]'
                    : 'bg-gradient-to-r from-rose-500 to-rose-600 hover:brightness-105 text-white shadow-[0_8px_18px_-6px_rgba(225,29,72,0.4)]'
                }`}
              >
                {isBkashOn ? <Check size={14} /> : <X size={14} />}
                <span>
                  {isBkashOn
                    ? 'বিকাশ চালু আছে (ক্লিক করে বন্ধ করুন)'
                    : 'বিকাশ বন্ধ আছে (ক্লিক করে চালু করুন)'}
                </span>
              </button>

              {!isBkashOn && (
                <input
                  type="text"
                  value={settings.bkashDisabledNotice || ''}
                  onChange={(e) =>
                    setSettings({ ...settings, bkashDisabledNotice: e.target.value })
                  }
                  placeholder="বিকাশ বন্ধের কাস্টম নোটিশ (অপশনাল)..."
                  className={inputClass}
                />
              )}
            </div>

            {/* Nagad Gateway Switch */}
            <div className={`p-4 sm:p-5 rounded-[22px] space-y-3.5 ${softInset}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    data-keep-light="true"
                    className="w-8 h-8 rounded-xl bg-white p-1 border border-violet-200/70 shadow-xs flex items-center justify-center shrink-0"
                  >
                    <img
                      src="https://raw.githubusercontent.com/maruffhasan17-gif/Maruf-teach-Bot/main/miniapp/src/assets/nagad.png"
                      alt="Nagad"
                      className="w-full h-full object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  </div>
                  <div>
                    <div className="text-xs font-black text-[#1E1B4B] dark:text-white">
                      নগদ উইথড্র (Nagad)
                    </div>
                    <span
                      className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-black ${
                        isNagadOn
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isNagadOn ? 'চালু' : 'লিমিট শেষ / বন্ধ'}
                    </span>
                  </div>
                </div>

                <TactileToggle
                  checked={isNagadOn}
                  onChange={() =>
                    setSettings((prev) => ({
                      ...prev,
                      nagadWithdrawEnabled: prev.nagadWithdrawEnabled === false ? true : false
                    }))
                  }
                  ariaLabel="Toggle Nagad Withdraw"
                />
              </div>

              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-relaxed">
                নগদে ব্যালেন্স না থাকলে বা লিমিট শেষ হলে বন্ধ রাখুন। ইউজারকে বিকাশে উইথড্র নেওয়ার গাইড দিবে।
              </p>

              <button
                type="button"
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    nagadWithdrawEnabled: prev.nagadWithdrawEnabled === false ? true : false
                  }))
                }
                className={`w-full h-10 rounded-full text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  isNagadOn
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-105 text-white shadow-[0_8px_18px_-6px_rgba(16,185,129,0.45)]'
                    : 'bg-gradient-to-r from-rose-500 to-rose-600 hover:brightness-105 text-white shadow-[0_8px_18px_-6px_rgba(225,29,72,0.4)]'
                }`}
              >
                {isNagadOn ? <Check size={14} /> : <X size={14} />}
                <span>
                  {isNagadOn
                    ? 'নগদ চালু আছে (ক্লিক করে বন্ধ করুন)'
                    : 'নগদ বন্ধ আছে (ক্লিক করে চালু করুন)'}
                </span>
              </button>

              {!isNagadOn && (
                <input
                  type="text"
                  value={settings.nagadDisabledNotice || ''}
                  onChange={(e) =>
                    setSettings({ ...settings, nagadDisabledNotice: e.target.value })
                  }
                  placeholder="নগদ বন্ধের কাস্টম নোটিশ (অপশনাল)..."
                  className={inputClass}
                />
              )}
            </div>
          </div>
        </div>

        {/* POD 6: DAILY CASHOUT LIMIT */}
        <div className={`p-6 space-y-4 ${pearlPod}`}>
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-2xl bg-emerald-50 border border-emerald-200/80 text-emerald-600 dark:bg-emerald-500/15 dark:border-emerald-500/25 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Sliders size={17} />
            </span>
            <div>
              <h2 className="text-sm font-black text-[#1E1B4B] dark:text-white">
                দৈনিক উইথড্র লিমিট (Daily Cashout Limit)
              </h2>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                একজন ইউজার দৈনিক সর্বোচ্চ কত টাকা উইথড্র করতে পারবেন (BDT Limit)
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="relative">
              <input
                type="number"
                value={settings.dailyWithdrawLimit}
                onChange={(e) =>
                  setSettings({ ...settings, dailyWithdrawLimit: parseInt(e.target.value, 10) || 0 })
                }
                className={`${inputClass} pr-16`}
                required
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
                ৳ BDT
              </span>
            </div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              ইউজার দৈনিক এই সীমার বেশি টাকা উইথড্র করার রিকোয়েস্ট পাঠাতে পারবে না।
            </p>
          </div>
        </div>

        {/* POD 7: TELEGRAM CHANNELS & GROUPS */}
        <div className={`p-6 space-y-4 ${pearlPod}`}>
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-2xl bg-violet-50 border border-violet-200/80 text-violet-600 dark:bg-violet-500/15 dark:border-violet-500/25 dark:text-violet-300 flex items-center justify-center shrink-0">
              <Send size={17} />
            </span>
            <div>
              <h2 className="text-sm font-black text-[#1E1B4B] dark:text-white">
                টেলিগ্রাম চ্যানেল ও নোটিফিকেশন গ্রুপ (Telegram Community)
              </h2>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                ইউজার জয়েন লগ ও অটোমেটিক পেমেন্ট প্রুফ পোস্টের জন্য টেলিগ্রাম আইডি
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* User Log Group */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                নতুন ইউজার জয়েন নোটিফিকেশন গ্রুপ আইডি
              </label>
              <input
                type="text"
                value={settings.userLogGroupId || ''}
                onChange={(e) => setSettings({ ...settings, userLogGroupId: e.target.value })}
                placeholder="যেমন: -100xxxxxxxxxx"
                className={inputClass}
              />
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                গ্রুপে গিয়ে{' '}
                <code className="px-1.5 py-0.5 rounded-md bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300 font-mono text-[10px] font-bold">
                  /setusers
                </code>{' '}
                কমান্ড পাঠিয়েও সেট করতে পারবেন।
              </p>
            </div>

            {/* Payout Channel */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                পেমেন্ট প্রুফ / পে-আউট চ্যানেল
              </label>
              <input
                type="text"
                value={settings.payoutGroupId || '@TrustPay_payout'}
                onChange={(e) => setSettings({ ...settings, payoutGroupId: e.target.value })}
                placeholder="@TrustPay_payout"
                className={inputClass}
              />
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                উইথড্র বা পেমেন্ট সম্পন্ন হলে এই চ্যানেলে অটোমেটিক প্রুফ পোস্ট যাবে।
              </p>
            </div>
          </div>
        </div>

        {/* MASTER SAVE ACTION POD */}
        <div className={`p-5 flex flex-wrap items-center justify-between gap-4 ${pearlPod}`}>
          <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-600 dark:bg-emerald-500/15 dark:border-emerald-500/25 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <ShieldCheck size={16} />
            </span>
            <span>সব পরিবর্তন সাথে সাথে লাইভ টেলিগ্রাম বট ও মিনি-অ্যাপে প্রয়োগ হবে।</span>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto h-12 px-7 rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:brightness-105 text-white text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2.5 shadow-[0_12px_28px_-8px_rgba(16,185,129,0.55)] transition-all cursor-pointer disabled:opacity-55"
          >
            <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            </span>
            <span>
              {saving ? 'সেভ হচ্ছে...' : 'সেটিংস সেভ ও প্রয়োগ করুন (Save & Apply Settings)'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}

export default BotSettingsView;
