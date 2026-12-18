import React, { useState, useEffect, useCallback } from 'react';
import {
  Shield,
  ShieldCheck,
  Lock,
  RefreshCw,
  Zap,
  Send,
  Activity,
  Trophy,
  Cpu,
  BookOpen,
  Users,
  AlertTriangle,
  ExternalLink,
  Loader2,
  BarChart3,
  Swords,
  Search,
  Handshake,
  Siren,
  Pause,
  Play,
  FlaskConical,
  Sparkles
} from 'lucide-react';
import AiCodeAuditReportPod from './AiCodeAuditReportPod';

function getAdminDeviceFp() {
  try {
    let fp = localStorage.getItem('tp_admin_device_fp');
    if (!fp) {
      const rand = Array.from(crypto.getRandomValues(new Uint8Array(12)))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      fp = `adm_${rand}`;
      localStorage.setItem('tp_admin_device_fp', fp);
    }
    return fp;
  } catch (_) {
    return 'adm_default';
  }
}

function LotusWatermark({ isDark }) {
  return (
    <svg
      viewBox="0 0 220 180"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none absolute -right-4 -top-2 w-56 h-44 transition-opacity ${
        isDark ? 'opacity-[0.09] text-violet-300' : 'opacity-[0.15] text-violet-400'
      }`}
    >
      <path
        d="M110 158C110 158 76 122 76 80C76 52 94 26 110 12C126 26 144 52 144 80C144 122 110 158 110 158Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M110 158C110 158 52 132 38 88C30 62 40 38 56 26C78 44 98 86 110 158Z"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M110 158C110 158 168 132 182 88C190 62 180 38 164 26C142 44 122 86 110 158Z"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M110 158C110 158 34 148 16 116C26 98 54 96 82 114"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <path
        d="M110 158C110 158 186 148 204 116C194 98 166 96 138 114"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <path d="M110 26V154" stroke="currentColor" strokeWidth="1" strokeDasharray="3 4" />
    </svg>
  );
}

export default function SystemAndApiHub({ useThemeHook, apiBase }) {
  const themeObj = typeof useThemeHook === 'function' ? useThemeHook() : { isDark: false };
  const isDark = themeObj.isDark ?? themeObj.theme === 'dark';

  const [vaultUnlocked, setVaultUnlocked] = useState(true);
  const [checking2fa, setChecking2fa] = useState(false);
  const [state, setState] = useState(null);
  const [monitor, setMonitor] = useState(null);
  const [deadcodeStatus, setDeadcodeStatus] = useState(null);
  const [playgroundReport, setPlaygroundReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState({ msg: '', err: false });

  // Barrier & Action controls
  const [barrierMins, setBarrierMins] = useState(5);
  const [tacticalSquad, setTacticalSquad] = useState('nc_vault');
  const [consultPeers, setConsultPeers] = useState(true);
  const [busyAction, setBusyAction] = useState('');

  // Boss Direct Chat controls
  const [chatTarget, setChatTarget] = useState('all');
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  const showToast = (msg, err = false) => {
    setToast({ msg, err });
    setTimeout(() => setToast({ msg: '', err: false }), 3500);
  };

  const checkVaultStatus = useCallback(async () => {
    setVaultUnlocked(true);
    setChecking2fa(false);
  }, []);

  const fetchLive = useCallback(async (silent = true, refreshMonitor = false) => {
    if (!vaultUnlocked) return;
    if (!silent) setLoading(true);
    try {
      const [r, mr, dr] = await Promise.all([
        fetch(`${apiBase}/api/admin/nc-live/state`, {
          headers: { 'X-TP-Device-Fp': getAdminDeviceFp() }
        }),
        fetch(`${apiBase}/api/admin/nc-live/monitor/snapshot${refreshMonitor ? '?refresh=1' : ''}`, {
          headers: { 'X-TP-Device-Fp': getAdminDeviceFp() }
        }),
        fetch(`${apiBase}/api/admin/deadcode/pipeline-status`, {
          headers: { 'X-TP-Device-Fp': getAdminDeviceFp() }
        })
      ]);
      const [j, mj, dj] = await Promise.all([r.json(), mr.json().catch(() => ({})), dr.json().catch(() => ({}))]);
      if (j.require2faUnlock || mj.require2faUnlock) {
        setVaultUnlocked(false);
        return;
      }
      if (j.success && j.data) setState(j.data);
      if (mj.success && mj.data) setMonitor(mj.data);
      if (dj.success) {
        setDeadcodeStatus(dj);
        if (dj.lastPlayground) setPlaygroundReport(dj.lastPlayground);
      }
    } catch (_) {
    } finally {
      if (!silent) setLoading(false);
    }
  }, [apiBase, vaultUnlocked]);

  useEffect(() => {
    checkVaultStatus();
    const onUnlock = (e) => {
      if (e?.detail?.decoyMode || e?.detail?.unlocked === false) {
        setVaultUnlocked(false);
        setState(null);
      } else if (e?.detail?.unlocked) {
        setVaultUnlocked(true);
      }
    };
    window.addEventListener('tp-vault-unlock-change', onUnlock);
    return () => window.removeEventListener('tp-vault-unlock-change', onUnlock);
  }, [checkVaultStatus]);

  useEffect(() => {
    if (!vaultUnlocked) return;
    fetchLive(false);
    const id = setInterval(() => fetchLive(true), 5000);
    return () => clearInterval(id);
  }, [vaultUnlocked, fetchLive]);

  const runBarrier = async () => {
    setBusyAction('barrier');
    try {
      const r = await fetch(`${apiBase}/api/admin/nc-live/run-barrier`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TP-Device-Fp': getAdminDeviceFp() },
        body: JSON.stringify({ guardianId: 'all', batchSize: 5, requestedMinutes: barrierMins, consultPeers })
      });
      const j = await r.json();
      if (!j.success) return showToast(j.error || 'Barrier failed', true);
      const tot = (j.results || []).reduce((s, x) => s + Number(x.inventedCount || 0), 0);
      showToast(`🔥 ${barrierMins}m Barrier Done & Permanently Destroyed! +${tot} verified NC codes (+10% Upgrade)`);
      fetchLive(true);
    } catch (e) {
      showToast(e.message, true);
    } finally {
      setBusyAction('');
    }
  };

  const runPeerChat = async () => {
    setBusyAction('peer');
    try {
      const fromId = chatTarget !== 'all' ? chatTarget : 'nc_guide';
      const r = await fetch(`${apiBase}/api/admin/nc-live/peer-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TP-Device-Fp': getAdminDeviceFp() },
        body: JSON.stringify({ fromGuardianId: fromId, toGuardianId: 'peers', topic: 'Compact NC Security Upgrade Idea' })
      });
      const j = await r.json();
      if (!j.success) return showToast(j.error || 'Peer chat failed', true);
      showToast(`🤝 Peer AIs replied to ${j.from}! (Vex NCA Judge stayed strictly impartial)`);
      fetchLive(true);
    } catch (e) {
      showToast(e.message, true);
    } finally {
      setBusyAction('');
    }
  };

  const runRescue = async () => {
    setBusyAction('rescue');
    try {
      const r = await fetch(`${apiBase}/api/admin/nc-live/emergency-rescue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TP-Device-Fp': getAdminDeviceFp() },
        body: JSON.stringify({ guardianId: 'nc_guard', reason: 'Admin Panel Rescue Drill (>2.5m stall check)' })
      });
      const j = await r.json();
      if (!j.success) return showToast(j.error || 'Rescue failed', true);
      showToast(`🛡️ Emergency Rescue Verified by Vex NCA (${j.passedCount}/50 rules passed)!`);
      fetchLive(true);
    } catch (e) {
      showToast(e.message, true);
    } finally {
      setBusyAction('');
    }
  };

  const pullUpgradeData = async () => {
    setBusyAction('upgrade_data');
    try {
      await fetchLive(false, true);
      showToast('📊 Live Upgrade Data & 10-Category System Ratings refreshed from all Squads!');
    } finally {
      setBusyAction('');
    }
  };

  const runTactical3AiBarrier = async () => {
    setBusyAction('tactical');
    try {
      const r = await fetch(`${apiBase}/api/admin/nc-live/monitor/tactical-barrier`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TP-Device-Fp': getAdminDeviceFp() },
        body: JSON.stringify({ squadId: tacticalSquad, requestedMinutes: barrierMins })
      });
      const j = await r.json();
      if (!j.success) return showToast(j.error || 'Tactical Barrier busy', true);
      const run = j.run || {};
      showToast(`⚔️ 3-AI Tactical Barrier Done! Accuracy ${run.accuracyPct || 99}% · Gauntlet ${run.gauntletScore || '50/50'} · Barrier Destroyed!`);
      fetchLive(true, true);
    } catch (e) {
      showToast(e.message, true);
    } finally {
      setBusyAction('');
    }
  };

  const runAuditNow = async () => {
    setBusyAction('audit');
    try {
      const r = await fetch(`${apiBase}/api/admin/nc-live/monitor/audit-now`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TP-Device-Fp': getAdminDeviceFp() },
        body: JSON.stringify({})
      });
      const j = await r.json();
      if (!j.success) return showToast(j.error || 'Audit busy', true);
      const rep = j.report || {};
      showToast(`🔍 Read-Only Audit Done! Critical: ${rep.criticalCount || 0} · Minor Queue: ${rep.pendingMinorCount || 0}/10`);
      fetchLive(true, true);
    } catch (e) {
      showToast(e.message, true);
    } finally {
      setBusyAction('');
    }
  };

  const sendBossChat = async (customText) => {
    const txt = String(customText !== undefined ? customText : chatInput).trim();
    if (!txt || sendingChat) return;
    setSendingChat(true);
    if (customText === undefined) setChatInput('');
    try {
      const r = await fetch(`${apiBase}/api/admin/nc-live/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TP-Device-Fp': getAdminDeviceFp() },
        body: JSON.stringify({ targetId: chatTarget, message: txt })
      });
      const j = await r.json();
      if (!j.success) return showToast(j.error || 'Chat failed', true);
      fetchLive(true);
    } catch (e) {
      showToast(e.message, true);
    } finally {
      setSendingChat(false);
    }
  };

  const togglePauseAllAis = async (paused) => {
    setBusyAction('pause');
    try {
      const r = await fetch(`${apiBase}/api/admin/nc-live/monitor/pause-all`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TP-Device-Fp': getAdminDeviceFp() },
        body: JSON.stringify({ paused })
      });
      const j = await r.json();
      if (!j.success) return showToast(j.error || 'Failed', true);
      showToast(paused ? '⏸️ সব AI-এর রুটিন কাজ PAUSE করা হয়েছে (Barrier Playground Mode)!' : '▶️ সব AI-এর রুটিন কাজ আবার চালু করা হয়েছে!');
      fetchLive(true);
    } catch (e) {
      showToast(e.message, true);
    } finally {
      setBusyAction('');
    }
  };

  const runBarrierPlayground = async () => {
    setBusyAction('playground');
    try {
      const r = await fetch(`${apiBase}/api/admin/deadcode/playground/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TP-Device-Fp': getAdminDeviceFp() },
        body: JSON.stringify({ pauseAllAis: true, burstCount: 1500 })
      });
      const j = await r.json();
      if (!j.success) return showToast(j.error || 'Playground failed', true);
      setPlaygroundReport(j.report);
      showToast(`🛡️ Barrier Playground ${j.report?.score} (${j.report?.scorePct}%) PASS — 100% Fake Amounts!`);
      fetchLive(true);
    } catch (e) {
      showToast(e.message, true);
    } finally {
      setBusyAction('');
    }
  };

  // Shared TrustPay Botanical Pearl-Glass tokens
  const podCls = isDark
    ? 'bg-[#111022]/95 border border-violet-500/20 text-violet-50 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.55)]'
    : 'bg-white border border-violet-200/70 text-[#1E1B4B] shadow-[0_14px_36px_-14px_rgba(109,40,217,0.14)]';

  const subPodCls = isDark
    ? 'bg-[#171530]/85 border border-violet-500/15 text-violet-100'
    : 'bg-[#FAF8FF] border border-violet-200/65 text-[#1E1B4B]';

  const headingCls = isDark ? 'text-white' : 'text-[#1E1B4B]';
  const mutedCls = isDark ? 'text-violet-200/65' : 'text-[#64618A]';
  const dividerCls = isDark ? 'border-violet-500/15' : 'border-violet-100';
  const trackCls = isDark ? 'bg-violet-950/75' : 'bg-violet-100/90';

  const selectCls = isDark
    ? 'bg-[#171530] border-violet-500/25 text-violet-100 focus:border-violet-400'
    : 'bg-[#FAF8FF] border-violet-200/80 text-[#1E1B4B] focus:bg-white focus:border-violet-400 shadow-[0_4px_14px_-8px_rgba(109,40,217,0.16)]';

  // STRICT ZERO-LEAK 2FA LOCK SCREEN
  if (checking2fa) {
    return (
      <div className={`max-w-md mx-auto my-12 p-8 rounded-[28px] text-center flex flex-col items-center gap-3 ${podCls}`}>
        <Loader2 size={24} className="animate-spin text-violet-500" />
        <span className={`text-sm font-extrabold ${headingCls}`}>Checking Master Google 2FA Authorization...</span>
      </div>
    );
  }

  if (!vaultUnlocked) {
    return (
      <div className={`relative overflow-hidden max-w-xl mx-auto my-12 p-8 rounded-[28px] text-center space-y-4 ${podCls}`}>
        <LotusWatermark isDark={isDark} />
        <div className="relative z-10 space-y-4">
          <div className="w-16 h-16 mx-auto rounded-[22px] bg-gradient-to-br from-[#7C3AED] via-[#A855F7] to-[#D946EF] text-white flex items-center justify-center shadow-[0_12px_28px_-8px_rgba(168,85,247,0.52)]">
            <Lock size={28} />
          </div>
          <h2 className={`text-xl font-black tracking-tight ${headingCls}`}>
            System &amp; API Hub Locked (Google 2FA Required)
          </h2>
          <p className={`text-xs leading-relaxed ${mutedCls}`}>
            এই সেকশনটি শুধুমাত্র <b className={headingCls}>Master Google Authenticator 2FA</b> আনলক করার পরেই খুলবে।
            বাম দিকের উপরে থাকা <b className={headingCls}>TrustPay লোগোতে পরপর ৫ বার ট্যাপ</b> করে আপনার Google 2FA কোড দিন — সাথে সাথেই <b className={headingCls}>System &amp; API</b> আনলক হয়ে যাবে!
          </p>
          <div
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-extrabold ${
              isDark
                ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}
          >
            <ShieldCheck size={15} /> Zero-Leak Server-Side 2FA Protection Active
          </div>
        </div>
      </div>
    );
  }

  const providers = state?.providers || {};
  const slots = state?.arbiterConcurrencySlots || {};
  const hbs = state?.systemHeartbeats || {};
  const leaderboard = state?.leaderboard || [];
  const arbiter = state?.arbiter || {};
  const dailyTasks = state?.dailyTasks || [];
  const inventedCodes = state?.inventedCodes || [];
  const notebooks = state?.notebooks || [];
  const peerMessages = state?.peerMessages || [];
  const chatHistory = state?.chatHistory || [];
  const adminBasePath = window.location.pathname.replace(/\/system-api\/?$/, '');

  return (
    <div className="space-y-5 pb-10">
      {toast.msg && (
        <div
          className={`fixed top-5 right-5 z-[1000] inline-flex items-center gap-2 px-4 py-3 rounded-full text-xs font-black text-white shadow-[0_14px_34px_-8px_rgba(15,23,42,0.4)] ${
            toast.err
              ? 'bg-gradient-to-r from-rose-600 to-pink-600'
              : 'bg-gradient-to-r from-[#059669] via-[#0D9488] to-[#10B981]'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-white/90 animate-pulse" />
          {toast.msg}
        </div>
      )}

      {/* 15-AI PERMANENT 48-HOUR LINE-BY-LINE CODE AUDIT REPORT (LIGHTS UP RED DOT IN MENU!) */}
      <AiCodeAuditReportPod isDark={isDark} apiBase={apiBase} />

      {/* TOP BOTANICAL PEARL HERO COMMAND POD */}
      <div className={`relative overflow-hidden rounded-[28px] p-5 sm:p-6 transition-colors ${podCls}`}>
        <LotusWatermark isDark={isDark} />

        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2.5">
              {/* Floating Greeting & Status Capsules */}
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-[11px] font-extrabold border ${
                    isDark
                      ? 'bg-[#1A1736] border-violet-400/25 text-violet-300'
                      : 'bg-white border-violet-200/80 text-violet-700 shadow-[0_6px_18px_-8px_rgba(109,40,217,0.22)]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]" />
                  Headmaster Tom · Dialect v{state?.dialect?.version || 1}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-black border ${
                    isDark
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200/90'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  2FA UNLOCKED
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-[16px] bg-gradient-to-br from-[#7C3AED] via-[#A855F7] to-[#D946EF] text-white flex items-center justify-center shadow-[0_10px_22px_-6px_rgba(168,85,247,0.52)] shrink-0">
                  <Cpu size={20} />
                </div>
                <div>
                  <h1 className={`text-lg sm:text-xl font-black tracking-tight ${headingCls}`}>
                    System &amp; API · Autonomous NC Guardians Command
                  </h1>
                  <div className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] mt-1 ${mutedCls}`}>
                    <span>
                      OpenRouter:{' '}
                      <b className={isDark ? 'text-violet-200' : 'text-[#1E1B4B]'}>
                        {monitor?.providers?.openrouterCount ?? providers.openrouter ?? 0}/10
                      </b>
                    </span>
                    <span>·</span>
                    <span>
                      Groq:{' '}
                      <b className={isDark ? 'text-violet-200' : 'text-[#1E1B4B]'}>
                        {monitor?.providers?.groqCount ?? providers.groq ?? 0}/10
                      </b>
                    </span>
                    <span>·</span>
                    <span>
                      Gemini:{' '}
                      <b className={isDark ? 'text-violet-200' : 'text-[#1E1B4B]'}>
                        {providers.gemini || 0}
                      </b>
                    </span>
                    <span>·</span>
                    <span>
                      Deadline:{' '}
                      <b className={isDark ? 'text-emerald-300' : 'text-emerald-700'}>
                        90 NC by 7 PM BD
                      </b>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Refresh Circular Orb */}
            <button
              onClick={() => fetchLive(false, true)}
              disabled={loading}
              className={`w-11 h-11 rounded-full border inline-flex items-center justify-center transition-all cursor-pointer shrink-0 disabled:opacity-60 ${
                isDark
                  ? 'bg-[#191732] border-violet-500/25 text-violet-200 hover:bg-violet-500/15'
                  : 'bg-white border-violet-200/80 text-[#1E1B4B] shadow-[0_8px_20px_-8px_rgba(109,40,217,0.22)] hover:bg-violet-50'
              }`}
              title="Sync Now"
              aria-label="Sync Now"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin text-violet-500' : ''} />
            </button>
          </div>

          {/* ACTION CONTROLS BAR — SIGNATURE ROUNDED-FULL PILL CTAs WITH CIRCULAR ICON RINGS */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={pullUpgradeData}
              disabled={Boolean(busyAction)}
              className="pl-1.5 pr-4 py-1.5 rounded-full text-xs font-black bg-gradient-to-r from-[#059669] via-[#0D9488] to-[#10B981] hover:brightness-105 active:scale-[0.98] text-white inline-flex items-center gap-2 shadow-[0_10px_22px_-8px_rgba(16,185,129,0.5)] transition-all cursor-pointer disabled:opacity-50"
            >
              <span className="w-6 h-6 rounded-full bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
                {busyAction === 'upgrade_data' ? <Loader2 size={12} className="animate-spin" /> : <BarChart3 size={12} />}
              </span>
              <span>{busyAction === 'upgrade_data' ? 'Collecting...' : 'Upgrade Data'}</span>
            </button>

            <select
              value={tacticalSquad}
              onChange={(e) => setTacticalSquad(e.target.value)}
              className={`px-3.5 py-2 rounded-full border text-xs font-extrabold outline-none transition-colors cursor-pointer ${selectCls}`}
            >
              <option value="nc_vault">🛡️ Rex Vault 3-AI</option>
              <option value="nc_guide">👁️ Kael User 2-AI</option>
              <option value="nc_guard">⚔️ Zane API 3-AI</option>
            </select>

            <select
              value={barrierMins}
              onChange={(e) => setBarrierMins(Number(e.target.value))}
              className={`px-3.5 py-2 rounded-full border text-xs font-extrabold outline-none transition-colors cursor-pointer ${selectCls}`}
            >
              <option value={5}>⏱️ 5m</option>
              <option value={10}>⏱️ 10m</option>
              <option value={15}>⏱️ 15m</option>
            </select>

            <button
              onClick={runTactical3AiBarrier}
              disabled={Boolean(busyAction)}
              className="pl-1.5 pr-4 py-1.5 rounded-full text-xs font-black bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#D946EF] hover:brightness-105 active:scale-[0.98] text-white inline-flex items-center gap-2 shadow-[0_10px_24px_-8px_rgba(168,85,247,0.52)] transition-all cursor-pointer disabled:opacity-50"
            >
              <span className="w-6 h-6 rounded-full bg-white/20 border border-white/35 flex items-center justify-center shrink-0">
                {busyAction === 'tactical' ? <Loader2 size={12} className="animate-spin" /> : <Swords size={12} />}
              </span>
              <span>{busyAction === 'tactical' ? '3-AI Barrier...' : '3-AI Tactical Barrier'}</span>
            </button>

            <button
              onClick={runBarrier}
              disabled={Boolean(busyAction)}
              className={`px-3.5 py-2 rounded-full text-xs font-black border inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
                isDark
                  ? 'bg-violet-500/15 border-violet-400/30 text-violet-200 hover:bg-violet-500/25'
                  : 'bg-violet-50 border-violet-200/90 text-violet-700 hover:bg-violet-100'
              }`}
              title="Run Clone Barrier across all guardians"
            >
              {busyAction === 'barrier' ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
              <span>{busyAction === 'barrier' ? 'Cloning...' : 'Run Clone Barrier'}</span>
            </button>

            <button
              onClick={runAuditNow}
              disabled={Boolean(busyAction)}
              className={`px-3.5 py-2 rounded-full text-xs font-black border inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
                isDark
                  ? 'bg-indigo-500/18 border-indigo-400/30 text-indigo-200 hover:bg-indigo-500/28'
                  : 'bg-indigo-50 border-indigo-200/90 text-indigo-700 hover:bg-indigo-100'
              }`}
            >
              {busyAction === 'audit' ? <Loader2 size={12} className="animate-spin" /> : <Search size={12} />}
              <span>{busyAction === 'audit' ? 'Auditing...' : 'Audit 6×/Day'}</span>
            </button>

            <button
              onClick={runPeerChat}
              disabled={Boolean(busyAction)}
              className={`px-3.5 py-2 rounded-full text-xs font-black border inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
                isDark
                  ? 'bg-amber-500/18 border-amber-400/30 text-amber-200 hover:bg-amber-500/28'
                  : 'bg-amber-50 border-amber-200/90 text-amber-700 hover:bg-amber-100'
              }`}
            >
              {busyAction === 'peer' ? <Loader2 size={12} className="animate-spin" /> : <Handshake size={12} />}
              <span>{busyAction === 'peer' ? 'Asking...' : 'Peer AI'}</span>
            </button>

            <button
              onClick={runRescue}
              disabled={Boolean(busyAction)}
              className={`px-3.5 py-2 rounded-full text-xs font-black border inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
                isDark
                  ? 'bg-rose-500/18 border-rose-400/30 text-rose-200 hover:bg-rose-500/28'
                  : 'bg-rose-50 border-rose-200/90 text-rose-700 hover:bg-rose-100'
              }`}
            >
              {busyAction === 'rescue' ? <Loader2 size={12} className="animate-spin" /> : <Siren size={12} />}
              <span>{busyAction === 'rescue' ? 'Rescuing...' : 'Rescue'}</span>
            </button>

            <a
              href={`${adminBasePath}/nc-arena`}
              target="_blank"
              rel="noreferrer"
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-black border transition-all ${
                isDark
                  ? 'bg-cyan-500/18 border-cyan-400/30 text-cyan-200 hover:bg-cyan-500/28'
                  : 'bg-cyan-50 border-cyan-200/90 text-cyan-800 hover:bg-cyan-100'
              }`}
            >
              <Shield size={13} /> 50-Rule Lab <ExternalLink size={11} />
            </a>
          </div>

          {/* VEX NCA 3-WAY CONCURRENCY STRIP */}
          <div className={`pt-3.5 border-t flex flex-wrap items-center justify-between gap-2.5 text-[11px] ${dividerCls}`}>
            <div className="flex flex-wrap items-center gap-2 font-mono">
              <span className={`font-black ${isDark ? 'text-fuchsia-300' : 'text-violet-700'}`}>
                ⚡ Vex NCA 3-Way:
              </span>
              <span className={`px-3 py-1 rounded-full border font-bold ${subPodCls}`}>
                Slot 1 (Barrier): <b className={isDark ? 'text-emerald-300' : 'text-emerald-700'}>{slots.barrierPrioritySlot || 'IDLE'}</b>
              </span>
              <span className={`px-3 py-1 rounded-full border font-bold ${subPodCls}`}>
                Lane A: <b className={isDark ? 'text-violet-300' : 'text-violet-700'}>{slots.upgradeCheckLaneA || 'IDLE'}</b>
              </span>
              <span className={`px-3 py-1 rounded-full border font-bold ${subPodCls}`}>
                Lane B: <b className={isDark ? 'text-cyan-300' : 'text-cyan-700'}>{slots.upgradeCheckLaneB || 'IDLE'}</b>
              </span>
            </div>
            <span
              className={`px-3 py-1 rounded-full border text-[10.5px] font-extrabold ${
                isDark
                  ? 'bg-amber-500/12 border-amber-400/25 text-amber-300'
                  : 'bg-amber-50 border-amber-200/90 text-amber-800'
              }`}
            >
              📜 Maruf Boss Strict Rule: Auto-Destroy Barrier Immediately After Finish
            </span>
          </div>
        </div>
      </div>

      {/* BARRIER RED-VS-BLUE DEADCODE PLAYGROUND (100% FAKE AMOUNTS) + GLOBAL AI PAUSE + 4-LAYER FILTER CLONES */}
      <div className={`rounded-[28px] p-5 space-y-4 ${podCls}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`w-11 h-11 rounded-[16px] border flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-emerald-500/15 border-emerald-400/25 text-emerald-300'
                  : 'bg-emerald-50 border-emerald-200/80 text-emerald-600'
              }`}
            >
              <ShieldCheck size={20} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className={`text-sm font-black tracking-tight ${headingCls}`}>
                  Barrier Red-vs-Blue Deadcode Playground (4-Layer Onion + Canary + Auto-Clone Filters)
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[10px] font-black border ${
                    deadcodeStatus?.aiControl?.paused
                      ? isDark
                        ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                      : isDark
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      deadcodeStatus?.aiControl?.paused ? 'bg-amber-500' : 'bg-emerald-500 animate-pulse'
                    }`}
                  />
                  {deadcodeStatus?.aiControl?.paused ? 'ALL ROUTINE AI PAUSED (PLAYGROUND MODE)' : 'ROUTINE AI ACTIVE'}
                </span>
              </div>
              <p className={`text-[11.5px] mt-1 leading-relaxed ${mutedCls}`}>
                ১০০% <b className={headingCls}>Fake Sandbox Amount</b> দিয়ে সব AI + Tom একসাথে Barrier-এ Secret 4-Layer Deadcode Link বানিয়ে ক্র্যাক/ক্যানারি/রিপ্লে/১,৫০০ Burst টেস্ট করে (কোনো আসল ফান্ড টাচ হয় না)।
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => togglePauseAllAis(!deadcodeStatus?.aiControl?.paused)}
              disabled={Boolean(busyAction)}
              className={`pl-2 pr-4 py-1.5 rounded-full text-xs font-black text-white inline-flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50 ${
                deadcodeStatus?.aiControl?.paused
                  ? 'bg-gradient-to-r from-[#059669] to-[#10B981] shadow-[0_8px_20px_-6px_rgba(16,185,129,0.48)]'
                  : 'bg-gradient-to-r from-amber-500 to-orange-500 shadow-[0_8px_20px_-6px_rgba(245,158,11,0.45)]'
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
                {busyAction === 'pause' ? (
                  <Loader2 size={12} className="animate-spin" />
                ) : deadcodeStatus?.aiControl?.paused ? (
                  <Play size={12} />
                ) : (
                  <Pause size={12} />
                )}
              </span>
              <span>
                {busyAction === 'pause'
                  ? 'Updating...'
                  : deadcodeStatus?.aiControl?.paused
                    ? 'Resume Routine AI'
                    : 'Pause All AI Jobs'}
              </span>
            </button>

            <button
              onClick={runBarrierPlayground}
              disabled={Boolean(busyAction)}
              className="pl-2 pr-4 py-1.5 rounded-full text-xs font-black bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#D946EF] hover:brightness-105 active:scale-[0.98] text-white inline-flex items-center gap-2 shadow-[0_10px_24px_-8px_rgba(168,85,247,0.52)] transition-all cursor-pointer disabled:opacity-50"
            >
              <span className="w-6 h-6 rounded-full bg-white/20 border border-white/35 flex items-center justify-center shrink-0">
                {busyAction === 'playground' ? <Loader2 size={12} className="animate-spin" /> : <FlaskConical size={12} />}
              </span>
              <span>
                {busyAction === 'playground' ? 'Running 8 Rounds + 1,500 Burst...' : 'Run Live Barrier Playground (Fake Amounts)'}
              </span>
            </button>
          </div>
        </div>

        {/* Live Pipeline Telemetry */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
          <div className={`rounded-[20px] border p-3 ${subPodCls}`}>
            <div className={`text-[10.5px] font-bold ${mutedCls}`}>Nested Layers</div>
            <div className={`text-sm font-black mt-0.5 ${isDark ? 'text-cyan-300' : 'text-cyan-700'}`}>4-Layer Onion</div>
          </div>
          <div className={`rounded-[20px] border p-3 ${subPodCls}`}>
            <div className={`text-[10.5px] font-bold ${mutedCls}`}>Filter-2 Lanes (Peak)</div>
            <div className={`text-sm font-black mt-0.5 ${isDark ? 'text-violet-300' : 'text-violet-700'}`}>
              {deadcodeStatus?.pipeline?.activeFilter2Lanes ?? 2} / {playgroundReport?.pipelineMetrics?.peakFilter2Lanes ?? deadcodeStatus?.pipeline?.peakFilter2Lanes ?? 2}
            </div>
          </div>
          <div className={`rounded-[20px] border p-3 ${subPodCls}`}>
            <div className={`text-[10.5px] font-bold ${mutedCls}`}>Canary Traps Blocked</div>
            <div className={`text-sm font-black mt-0.5 ${isDark ? 'text-rose-300' : 'text-rose-600'}`}>
              {(deadcodeStatus?.pipeline?.canaryTripsBlocked ?? 0) + (playgroundReport?.pipelineMetrics?.canaryTripsBlocked ?? 0)}
            </div>
          </div>
          <div className={`rounded-[20px] border p-3 ${subPodCls}`}>
            <div className={`text-[10.5px] font-bold ${mutedCls}`}>SLA Target (&lt;2.5s)</div>
            <div className={`text-sm font-black mt-0.5 ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
              {playgroundReport?.pipelineMetrics?.maxObservedLatencyMs !== undefined ? `${playgroundReport.pipelineMetrics.maxObservedLatencyMs}ms` : 'READY'}
            </div>
          </div>
          <div className={`rounded-[20px] border p-3 col-span-2 sm:col-span-1 ${subPodCls}`}>
            <div className={`text-[10.5px] font-bold ${mutedCls}`}>Playground Score</div>
            <div className={`text-sm font-black mt-0.5 ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>
              {playgroundReport ? `${playgroundReport.score} (${playgroundReport.scorePct}%)` : 'Not Run Yet'}
            </div>
          </div>
        </div>

        {playgroundReport?.rounds?.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {playgroundReport.rounds.map((rd) => (
              <div key={rd.id} className={`rounded-[20px] border p-3.5 text-xs ${subPodCls}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-black ${headingCls}`}>#{rd.id} {rd.title}</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                      rd.passed
                        ? isDark
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : isDark
                          ? 'bg-rose-500/20 text-rose-300 border-rose-400/30'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    {rd.passed ? '✅ PASS' : '❌ FAIL'}
                  </span>
                </div>
                <div className={`text-[10.5px] mt-1 ${mutedCls}`}>
                  🟦 {rd.generatorAi} vs 🟥 {rd.testerAi} · <b className={headingCls}>{rd.fakeAmountLabel}</b>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ROW 0: MONITOR 10-CATEGORY SYSTEM RATING CARDS + 3-STAGE VIRUS FILTER + 10-MINOR-BUG QUEUE */}
      {monitor && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(monitor.ratings || []).map((card) => (
              <div key={card.squadId} className={`rounded-[28px] p-5 space-y-3.5 ${podCls}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className={`text-xs font-black ${headingCls}`}>{card.squadName}</div>
                    <div className={`text-[10.5px] mt-0.5 ${mutedCls}`}>{card.role}</div>
                  </div>
                  <div className="text-right shrink-0 flex flex-wrap justify-end gap-1">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                        isDark
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      Sec {card.securityPct}%
                    </span>
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                        isDark
                          ? 'bg-violet-500/15 text-violet-300 border-violet-400/25'
                          : 'bg-violet-50 text-violet-700 border-violet-200'
                      }`}
                    >
                      Skill {card.skillPct}%
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(monitor.ratingKeys || []).map((rk) => {
                    const val = Number(card.metrics?.[rk.key] ?? 85);
                    const low = val < 80;
                    return (
                      <div
                        key={rk.key}
                        className={`px-2.5 py-2 rounded-2xl border text-[10.5px] ${
                          low
                            ? isDark
                              ? 'border-rose-500/45 bg-rose-500/12'
                              : 'border-rose-200 bg-rose-50/80'
                            : subPodCls
                        }`}
                      >
                        <div className="flex justify-between font-bold gap-1">
                          <span className={`truncate ${headingCls}`}>{rk.label}</span>
                          <span
                            className={
                              low
                                ? isDark
                                  ? 'text-rose-300 font-black'
                                  : 'text-rose-600 font-black'
                                : isDark
                                  ? 'text-emerald-300 font-black'
                                  : 'text-emerald-700 font-black'
                            }
                          >
                            {val}%
                          </span>
                        </div>
                        <div className={`h-1.5 rounded-full mt-1.5 overflow-hidden ${trackCls}`}>
                          <div
                            className={`h-full rounded-full ${
                              low ? 'bg-rose-500' : 'bg-gradient-to-r from-[#059669] via-[#10B981] to-[#34D399]'
                            }`}
                            style={{ width: `${val}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className={`flex flex-wrap items-center justify-between gap-1 text-[10.5px] font-mono pt-2.5 border-t ${dividerCls} ${mutedCls}`}>
                  <span>
                    Tactical Barriers:{' '}
                    <b className={isDark ? 'text-violet-300' : 'text-violet-700'}>
                      {card.tacticalBarriersCompleted || 0}
                    </b>{' '}
                    · Acc:{' '}
                    <b className={isDark ? 'text-emerald-300' : 'text-emerald-700'}>
                      {card.lastAccuracyPct || 99}%
                    </b>
                  </span>
                  {card.restingAiActive ? (
                    <span className={`font-black ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>
                      😴 1 AI Resting · 2 AIs + Peer Help
                    </span>
                  ) : (
                    <span>
                      &lt;80% Tasks:{' '}
                      <b
                        className={
                          card.lowMetricTasks?.length
                            ? isDark
                              ? 'text-rose-300'
                              : 'text-rose-600'
                            : isDark
                              ? 'text-emerald-300'
                              : 'text-emerald-700'
                        }
                      >
                        {card.lowMetricTasks?.length || 0}
                      </b>
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* MONITOR PERIMETER, 3-STAGE VIRUS FILTER & 10-MINOR-BUG BATCH QUEUE */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className={`rounded-[28px] p-5 ${podCls}`}>
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-[14px] border flex items-center justify-center shrink-0 ${
                      isDark
                        ? 'bg-emerald-500/15 border-emerald-400/25 text-emerald-300'
                        : 'bg-emerald-50 border-emerald-200/80 text-emerald-600'
                    }`}
                  >
                    <ShieldCheck size={17} />
                  </div>
                  <h3 className={`text-xs font-black ${headingCls}`}>
                    3-Stage API Virus Filter &amp; 3-Barrier Admin Perimeter
                  </h3>
                </div>
                <span
                  className={`text-[10px] font-black px-3 py-1 rounded-full border shrink-0 ${
                    monitor.runtimeState?.adminPerimeterRings?.hardcoreModeActive
                      ? isDark
                        ? 'bg-rose-500/20 text-rose-300 border-rose-400/30'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                      : isDark
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {monitor.runtimeState?.adminPerimeterRings?.hardcoreModeActive ? '🔥 HARDCORE MODE' : '🛡️ 3 RINGS ARMED'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2.5 text-[10.5px] font-mono">
                <div className={`p-3 rounded-[18px] border ${subPodCls}`}>
                  <div className={mutedCls}>API Inspected</div>
                  <div className={`text-base font-black mt-0.5 ${isDark ? 'text-cyan-300' : 'text-cyan-700'}`}>
                    {monitor.runtimeState?.virusFilterStats?.inspected || 0}
                  </div>
                </div>
                <div className={`p-3 rounded-[18px] border ${subPodCls}`}>
                  <div className={mutedCls}>Viruses Killed</div>
                  <div className={`text-base font-black mt-0.5 ${isDark ? 'text-rose-300' : 'text-rose-600'}`}>
                    {monitor.runtimeState?.virusFilterStats?.killed || 0}
                  </div>
                </div>
                <div className={`p-3 rounded-[18px] border ${subPodCls}`}>
                  <div className={mutedCls}>Filter Latency</div>
                  <div className={`text-base font-black mt-0.5 ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                    {monitor.runtimeState?.virusFilterStats?.lastAvgUs || 12} µs
                  </div>
                </div>
              </div>
            </div>

            <div className={`rounded-[28px] p-5 ${podCls}`}>
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-[14px] border flex items-center justify-center shrink-0 ${
                      isDark
                        ? 'bg-amber-500/15 border-amber-400/25 text-amber-300'
                        : 'bg-amber-50 border-amber-200/80 text-amber-600'
                    }`}
                  >
                    <AlertTriangle size={17} />
                  </div>
                  <h3 className={`text-xs font-black ${headingCls}`}>
                    6×/Day Read-Only Audit · Minor Bug Batch (Alert at 10)
                  </h3>
                </div>
                <span
                  className={`text-[10px] font-black px-3 py-1 rounded-full border shrink-0 ${
                    isDark
                      ? 'bg-amber-500/15 text-amber-300 border-amber-400/25'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {monitor.queuedMinorCount || 0} / 10 Queued
                </span>
              </div>
              <div className={`max-h-[88px] overflow-y-auto space-y-1.5 text-[11px] custom-scrollbar p-3 rounded-[18px] border ${subPodCls}`}>
                {(monitor.minorBugs || []).length === 0 ? (
                  <div className={mutedCls}>
                    No minor UI/dark-light glitches queued. Click &quot;Audit 6×/Day&quot; to run an instant scan!
                  </div>
                ) : (
                  (monitor.minorBugs || []).slice(0, 5).map((b) => (
                    <div key={b.id} className={`flex justify-between gap-2 ${headingCls}`}>
                      <span className="truncate">
                        <b>[{b.location}]</b> {b.detail}
                      </span>
                      <span className={`text-[9.5px] font-mono font-bold shrink-0 ${isDark ? 'text-amber-300' : 'text-amber-700'}`}>
                        {b.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ROW 1: LEADERBOARD + BOSS CHAT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`lg:col-span-7 rounded-[28px] p-5 ${podCls}`}>
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-[15px] border flex items-center justify-center shrink-0 ${
                  isDark
                    ? 'bg-amber-500/15 border-amber-400/25 text-amber-300'
                    : 'bg-amber-50 border-amber-200/80 text-amber-600'
                }`}
              >
                <Trophy size={18} />
              </div>
              <div>
                <h2 className={`text-sm font-black tracking-tight ${headingCls}`}>
                  Guardian Competition &amp; System Heartbeats
                </h2>
                <p className={`text-[11px] ${mutedCls}`}>Real-time morale, serial approvals &amp; weekly standings</p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 text-[10px] font-black px-3 py-1 rounded-full border ${
                isDark
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> LIVE 5s
            </span>
          </div>

          <div className="space-y-2.5">
            {leaderboard.map((g, i) => {
              const st = hbs[g.id]?.status || 'HEALTHY';
              const healthy = st === 'HEALTHY' || st === 'RECOVERED';
              return (
                <div
                  key={g.id}
                  className={`p-3.5 rounded-[20px] border flex items-center justify-between gap-3 transition-all ${subPodCls} ${
                    isDark ? 'hover:border-violet-400/35' : 'hover:bg-white hover:border-violet-300/80'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-lg w-6 text-center shrink-0">{['🥇', '🥈', '🥉'][i] || `#${i + 1}`}</span>
                    <img
                      src={g.avatarUrl}
                      alt=""
                      className={`w-10 h-10 rounded-[14px] border shrink-0 object-cover ${
                        isDark ? 'border-violet-400/40' : 'border-violet-200'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className={`text-xs font-black truncate ${headingCls}`}>
                        {g.systemEnglishName} {g.systemTitle} {g.level}{' '}
                        <span className={isDark ? 'text-violet-300' : 'text-violet-700'}>
                          + {g.aiEnglishName} {g.aiTitle} {g.level}
                        </span>
                      </div>
                      <div className={`text-[10.5px] font-mono mt-0.5 ${mutedCls}`}>
                        Serial: <b className={isDark ? 'text-emerald-300' : 'text-emerald-700'}>{g.lastSerialApproved}</b> · Morale:{' '}
                        <b className={isDark ? 'text-amber-300' : 'text-amber-700'}>{g.morale || 100}%</b> · Status:{' '}
                        <b className={healthy ? (isDark ? 'text-emerald-300' : 'text-emerald-700') : (isDark ? 'text-rose-300' : 'text-rose-600')}>
                          {st}
                        </b>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className={`text-base font-black font-mono ${isDark ? 'text-cyan-300' : 'text-violet-700'}`}>
                      {g.weeklyScore || 0}
                    </div>
                    <div className={`text-[9px] font-extrabold tracking-wider ${mutedCls}`}>WEEKLY PTS</div>
                  </div>
                </div>
              );
            })}

            <div
              className={`p-3.5 rounded-[20px] border flex items-center justify-between gap-3 ${
                isDark
                  ? 'border-fuchsia-500/35 bg-fuchsia-500/10'
                  : 'border-fuchsia-200/90 bg-gradient-to-r from-fuchsia-50/90 to-violet-50/80'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-base w-6 text-center">🔴</span>
                <div>
                  <div className={`text-xs font-black flex flex-wrap items-center gap-1.5 ${headingCls}`}>
                    <span>Vex NCA {arbiter.level || 1}</span>
                    <span
                      className={`text-[10px] px-2.5 py-0.5 rounded-full border font-extrabold ${
                        isDark
                          ? 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/30'
                          : 'bg-white text-fuchsia-700 border-fuchsia-200'
                      }`}
                    >
                      50-Rule Judge
                    </span>
                  </div>
                  <div className={`text-[10.5px] font-mono mt-0.5 ${isDark ? 'text-fuchsia-200/85' : 'text-fuchsia-800/85'}`}>
                    Bugs Caught: <b>{arbiter.bugsCaught || 0}</b> · Approved: <b>{arbiter.totalApproved || 0}</b> · Blocked: <b>{arbiter.totalRejected || 0}</b>
                  </div>
                </div>
              </div>
              <div className={`font-mono font-black text-sm shrink-0 ${isDark ? 'text-fuchsia-300' : 'text-fuchsia-700'}`}>
                Lv.{arbiter.level || 1}
              </div>
            </div>
          </div>
        </div>

        {/* DIRECT BOSS <-> AI CHAT */}
        <div className={`lg:col-span-5 rounded-[28px] p-5 flex flex-col ${podCls}`}>
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-[14px] bg-gradient-to-br from-[#7C3AED] via-[#A855F7] to-[#D946EF] text-white flex items-center justify-center shadow-[0_8px_18px_-6px_rgba(168,85,247,0.48)] shrink-0">
                <Zap size={16} />
              </div>
              <h2 className={`text-sm font-black tracking-tight ${headingCls}`}>
                Direct Boss ↔ Guardian &amp; AI Chat
              </h2>
            </div>

            <select
              value={chatTarget}
              onChange={(e) => setChatTarget(e.target.value)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold border outline-none cursor-pointer ${selectCls}`}
            >
              <option value="all">🔥 ALL SQUAD</option>
              <option value="nc_vault">🛡️ Rex + Vex</option>
              <option value="nc_guide">👁️ Kael + Nyx</option>
              <option value="nc_guard">⚔️ Zane + Orin</option>
            </select>
          </div>

          <div
            className={`flex-1 min-h-[245px] max-h-[310px] overflow-y-auto p-3.5 rounded-[22px] border space-y-2.5 mb-3 custom-scrollbar ${
              isDark
                ? 'bg-[#0B0A1A]/75 border-violet-500/15'
                : 'bg-[#FAF8FF]/95 border-violet-100'
            }`}
          >
            {chatHistory.length === 0 ? (
              <div className={`text-center text-xs font-semibold py-12 ${mutedCls}`}>
                বস, আপনার গার্ডিয়ানদের সাথে সরাসরি কথা বলুন!
              </div>
            ) : (
              chatHistory.slice(-20).map((m) => (
                <div
                  key={m.id}
                  className={`max-w-[88%] px-3.5 py-2.5 rounded-[18px] text-xs leading-relaxed ${
                    m.sender === 'boss'
                      ? 'ml-auto bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#C026D3] text-white rounded-br-md shadow-[0_8px_20px_-8px_rgba(147,51,234,0.52)]'
                      : isDark
                        ? 'bg-[#171530] border border-violet-500/20 text-violet-50 rounded-bl-md'
                        : 'bg-white border border-violet-200/75 text-[#1E1B4B] rounded-bl-md shadow-[0_6px_16px_-10px_rgba(109,40,217,0.16)]'
                  }`}
                >
                  <div className={`text-[10px] font-black mb-0.5 ${m.sender === 'boss' ? 'text-white/80' : isDark ? 'text-violet-300' : 'text-violet-700'}`}>
                    {m.senderName || m.sender}
                  </div>
                  <div className="font-medium break-words">{m.text}</div>
                </div>
              ))
            )}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendBossChat()}
              placeholder="বস, মেসেজ বা নির্দেশ লিখুন..."
              className={`flex-1 px-4 py-2.5 rounded-full text-xs font-medium border outline-none transition-all ${
                isDark
                  ? 'bg-[#171530] border-violet-500/20 text-white placeholder:text-violet-300/45 focus:border-violet-400'
                  : 'bg-[#FAF8FF] border-violet-200/80 text-[#1E1B4B] placeholder:text-[#8A85AD] focus:bg-white focus:border-violet-400 focus:ring-2 focus:ring-violet-200/60'
              }`}
            />
            <button
              onClick={() => sendBossChat()}
              disabled={sendingChat}
              className="pl-2 pr-4 py-2 rounded-full text-xs font-black bg-gradient-to-r from-[#059669] via-[#0D9488] to-[#10B981] hover:brightness-105 active:scale-[0.98] text-white inline-flex items-center gap-2 shadow-[0_10px_22px_-8px_rgba(16,185,129,0.5)] transition-all cursor-pointer disabled:opacity-50 shrink-0"
            >
              <span className="w-6 h-6 rounded-full bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
                {sendingChat ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
              </span>
              <span>{sendingChat ? '...' : 'Send'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ROW 2: DAILY 25 NC TASKS + BARRIER UPGRADE % & INVENTED NC CODES */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`lg:col-span-5 rounded-[28px] p-5 ${podCls}`}>
          <div className="flex items-center gap-3 mb-4">
            <div
              className={`w-10 h-10 rounded-[15px] border flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-cyan-500/15 border-cyan-400/25 text-cyan-300'
                  : 'bg-cyan-50 border-cyan-200/80 text-cyan-700'
              }`}
            >
              <Activity size={18} />
            </div>
            <div>
              <h2 className={`text-sm font-black tracking-tight ${headingCls}`}>
                Daily 25 NC Tasks &amp; Barrier Upgrade %
              </h2>
              <p className={`text-[11px] ${mutedCls}`}>Daily output progress &amp; upgrade milestones</p>
            </div>
          </div>

          <div className="space-y-3">
            {dailyTasks.map((t) => {
              const done = Number(t.todayCompleted || 0);
              const target = Number(t.todayTarget || 25);
              const pct = Math.min(100, Math.round((done / Math.max(1, target)) * 100));
              const upPct = Math.min(100, Number(t.upgradeProgressPct || 0));
              return (
                <div key={t.guardianId} className={`p-3.5 rounded-[20px] border space-y-2 ${subPodCls}`}>
                  <div className="flex items-center justify-between gap-2 text-xs font-black">
                    <span className={`truncate ${headingCls}`}>{t.guardianName} + {t.aiName}</span>
                    <div className="flex gap-1.5 shrink-0">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] border font-black ${
                          isDark
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        Upgrade {upPct}%
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] border font-black ${
                          isDark
                            ? 'bg-violet-500/15 text-violet-300 border-violet-400/25'
                            : 'bg-violet-50 text-violet-700 border-violet-200'
                        }`}
                      >
                        {done}/{target} NC
                      </span>
                    </div>
                  </div>
                  <div className={`h-1.5 rounded-full overflow-hidden ${trackCls}`}>
                    <div className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#D946EF]" style={{ width: `${pct}%` }} />
                  </div>
                  <div className={`h-1.5 rounded-full overflow-hidden ${trackCls}`}>
                    <div className="h-full rounded-full bg-gradient-to-r from-[#059669] via-[#10B981] to-[#34D399]" style={{ width: `${upPct}%` }} />
                  </div>
                  <div className={`flex justify-between text-[10.5px] font-mono ${mutedCls}`}>
                    <span>
                      Barrier Pts: <b className={isDark ? 'text-cyan-300' : 'text-violet-700'}>{t.barrierPoints || 0}</b>
                    </span>
                    <span>
                      Backlog Debt:{' '}
                      <b className={Number(t.backlogDebt || 0) > 0 ? (isDark ? 'text-rose-300' : 'text-rose-600') : (isDark ? 'text-emerald-300' : 'text-emerald-700')}>
                        {t.backlogDebt || 0}
                      </b>{' '}
                      · Total: <b className={headingCls}>{t.totalInventedAllTime || 0}</b>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className={`lg:col-span-7 rounded-[28px] p-5 ${podCls}`}>
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-[15px] border flex items-center justify-center shrink-0 ${
                  isDark
                    ? 'bg-violet-500/15 border-violet-400/25 text-violet-300'
                    : 'bg-violet-50 border-violet-200/80 text-violet-600'
                }`}
              >
                <Sparkles size={18} />
              </div>
              <div>
                <h2 className={`text-sm font-black tracking-tight ${headingCls}`}>
                  🧬 AI-Invented Short NC Language Library (Supabase)
                </h2>
                <p className={`text-[11px] ${mutedCls}`}>Gauntlet-verified defensive micro-primitives</p>
              </div>
            </div>
            <span
              className={`text-[10.5px] font-black px-3 py-1 rounded-full border shrink-0 ${
                isDark
                  ? 'bg-amber-500/15 text-amber-300 border-amber-400/25'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              {inventedCodes.length} Verified
            </span>
          </div>

          <div className="max-h-[300px] overflow-y-auto space-y-2.5 custom-scrollbar pr-1">
            {inventedCodes.length === 0 ? (
              <div className={`py-12 px-4 rounded-[20px] border text-center text-xs font-semibold ${subPodCls} ${mutedCls}`}>
                Click &quot;Run Clone Barrier&quot; above to watch AIs invent verified NC codes!
              </div>
            ) : (
              inventedCodes.slice(0, 25).map((c) => (
                <div key={c.id} className={`p-3 rounded-[18px] border ${subPodCls}`}>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className={`font-mono font-black ${isDark ? 'text-cyan-300' : 'text-violet-700'}`}>
                      {c.ncCode}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        isDark
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {c.creatorBadge} · {c.gauntletScore || '50/50'}
                    </span>
                  </div>
                  <div className={`text-xs font-extrabold mt-1 ${headingCls}`}>{c.meaning}</div>
                  <div className={`text-[11px] mt-0.5 leading-relaxed ${mutedCls}`}>{c.logic}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ROW 3: PRIVATE AI KHATA (NOTEBOOKS) + FRIENDLY PEER AI CHAT */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className={`rounded-[28px] p-5 ${podCls}`}>
          <div className="flex items-center gap-3 mb-4">
            <div
              className={`w-10 h-10 rounded-[15px] border flex items-center justify-center shrink-0 ${
                isDark
                  ? 'bg-amber-500/15 border-amber-400/25 text-amber-300'
                  : 'bg-amber-50 border-amber-200/80 text-amber-600'
              }`}
            >
              <BookOpen size={18} />
            </div>
            <div>
              <h2 className={`text-sm font-black tracking-tight ${headingCls}`}>
                📓 Private AI Scratchpad Notebooks (&quot;খাতা&quot;)
              </h2>
              <p className={`text-[11px] ${mutedCls}`}>Encrypted internal drafts before gauntlet review</p>
            </div>
          </div>

          <div className="max-h-[280px] overflow-y-auto space-y-3 custom-scrollbar pr-1">
            {notebooks.map((nb) => (
              <div key={nb.guardianId} className={`p-3.5 rounded-[20px] border space-y-2 ${subPodCls}`}>
                <div className="flex justify-between items-center text-xs font-black">
                  <span className={isDark ? 'text-amber-300' : 'text-amber-700'}>{nb.ownerBadge || nb.guardianId}</span>
                  <span className={`font-mono text-[10px] font-bold ${mutedCls}`}>
                    {(nb.entries || []).length} draft(s)
                  </span>
                </div>
                {(nb.entries || []).slice(-3).reverse().map((e) => (
                  <div
                    key={e.id}
                    className={`p-3 rounded-2xl border text-[11.5px] ${
                      isDark
                        ? 'bg-[#090818] border-violet-500/25 text-violet-100'
                        : 'bg-[#1E1B4B] border-indigo-900/60 text-indigo-50 shadow-[0_8px_20px_-10px_rgba(30,27,75,0.45)]'
                    }`}
                  >
                    <div className="flex justify-between items-center text-[10px] text-indigo-200/75 mb-1">
                      <span className="font-bold text-amber-300">{e.title || 'NC Draft'}</span>
                      <span>{e.ts ? new Date(e.ts).toLocaleTimeString() : ''}</span>
                    </div>
                    <div className="font-mono font-black text-cyan-300 break-all">{e.draftNc}</div>
                    <div className="text-indigo-100/90 mt-1 leading-relaxed">{e.thought}</div>
                  </div>
                ))}
                {(!nb.entries || nb.entries.length === 0) && (
                  <div className={`text-[11px] ${mutedCls}`}>খাতা ফাঁকা — পরের ব্যারিয়ার ড্রাফটের অপেক্ষায়।</div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className={`rounded-[28px] p-5 ${podCls}`}>
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-[15px] border flex items-center justify-center shrink-0 ${
                  isDark
                    ? 'bg-fuchsia-500/15 border-fuchsia-400/25 text-fuchsia-300'
                    : 'bg-fuchsia-50 border-fuchsia-200/80 text-fuchsia-600'
                }`}
              >
                <Users size={18} />
              </div>
              <div>
                <h2 className={`text-sm font-black tracking-tight ${headingCls}`}>
                  🤝 Friendly Peer-to-Peer AI Discussions
                </h2>
                <p className={`text-[11px] ${mutedCls}`}>Cross-squad security brainstorming feed</p>
              </div>
            </div>
            <span
              className={`text-[10px] font-black px-3 py-1 rounded-full border shrink-0 ${
                isDark
                  ? 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-400/25'
                  : 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200'
              }`}
            >
              Vex NCA Excluded
            </span>
          </div>

          <div className="max-h-[280px] overflow-y-auto space-y-2.5 custom-scrollbar pr-1">
            {peerMessages.length === 0 ? (
              <div className={`py-12 px-4 rounded-[20px] border text-center text-xs font-semibold ${subPodCls} ${mutedCls}`}>
                Click &quot;Peer AI&quot; above to let Guardians exchange friendly security ideas!
              </div>
            ) : (
              peerMessages.slice(0, 20).map((p) => {
                let cleanText = String(p.text || '').trim();
                if (cleanText.startsWith('{') && cleanText.endsWith('}')) {
                  try {
                    const parsed = JSON.parse(cleanText);
                    cleanText = String(parsed.opinion || parsed.reply || parsed.message || parsed.text || cleanText);
                  } catch (_) {}
                }
                return (
                  <div key={p.id} className={`p-3.5 rounded-[18px] border ${subPodCls}`}>
                    <div className="flex justify-between items-center gap-2 text-[10.5px] font-extrabold">
                      <span className={isDark ? 'text-fuchsia-300' : 'text-fuchsia-700'}>
                        🤝 {p.fromName || p.fromId} → {p.toId}
                      </span>
                      <span className={`font-mono font-normal ${mutedCls}`}>
                        {p.createdAt ? new Date(p.createdAt).toLocaleTimeString() : ''}
                      </span>
                    </div>
                    <div className={`text-xs mt-1.5 leading-relaxed font-medium ${headingCls}`}>{cleanText}</div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
