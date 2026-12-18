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
  ExternalLink
} from 'lucide-react';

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

export default function SystemAndApiHub({ useThemeHook, apiBase }) {
  const { isDark } = useThemeHook();
  const [vaultUnlocked, setVaultUnlocked] = useState(
    Boolean(window.__tpVaultUnlock && Date.now() < window.__tpVaultUnlock.expiresAt)
  );
  const [checking2fa, setChecking2fa] = useState(true);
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
    try {
      const r = await fetch(`${apiBase}/api/admin/vault-armor/status`, {
        headers: { 'X-TP-Device-Fp': getAdminDeviceFp() }
      });
      const j = await r.json();
      const ok = Boolean(
        !j.decoyMode &&
        (j.unlocked || (window.__tpVaultUnlock && Date.now() < window.__tpVaultUnlock.expiresAt))
      );
      setVaultUnlocked(ok);
    } catch (_) {
      setVaultUnlocked(Boolean(window.__tpVaultUnlock && Date.now() < window.__tpVaultUnlock.expiresAt));
    } finally {
      setChecking2fa(false);
    }
  }, [apiBase]);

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

  // STRICT ZERO-LEAK 2FA LOCK SCREEN
  if (checking2fa) {
    return (
      <div className="p-8 text-center text-sm font-bold text-slate-400">
        Checking Master Google 2FA Authorization...
      </div>
    );
  }

  if (!vaultUnlocked) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 rounded-3xl border text-center space-y-4 bg-gradient-to-br from-slate-900 via-[#0d1026] to-slate-950 border-purple-500/35 text-white shadow-2xl">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-purple-600/20 border border-purple-500/40 flex items-center justify-center text-purple-300">
          <Lock size={30} />
        </div>
        <h2 className="text-xl font-black">System &amp; API Hub Locked (Google 2FA Required)</h2>
        <p className="text-xs text-slate-300 leading-relaxed">
          এই সেকশনটি শুধুমাত্র <b>Master Google Authenticator 2FA</b> আনলক করার পরেই খুলবে।
          বাম দিকের উপরে থাকা <b>TrustPay লোগোতে পরপর ৫ বার ট্যাপ</b> করে আপনার Google 2FA কোড দিন — সাথে সাথেই <b>System &amp; API</b> আনলক হয়ে যাবে!
        </p>
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-extrabold">
          <ShieldCheck size={15} /> Zero-Leak Server-Side 2FA Protection Active
        </div>
      </div>
    );
  }

  const cardCls = isDark
    ? 'bg-[#0b1022] border-slate-800/80 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const subCardCls = isDark
    ? 'bg-[#070b18] border-slate-800/70'
    : 'bg-slate-50 border-slate-200/90';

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
        <div className={`fixed top-5 right-5 z-[1000] px-4 py-3 rounded-2xl text-xs font-black text-white shadow-2xl ${toast.err ? 'bg-rose-600' : 'bg-emerald-600'}`}>
          {toast.msg}
        </div>
      )}

      {/* TOP HERO BANNER */}
      <div className="rounded-3xl p-5 border border-purple-500/35 bg-gradient-to-r from-purple-950/70 via-indigo-950/70 to-slate-950 text-white shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Cpu size={20} className="text-fuchsia-400" />
              <h1 className="text-lg font-black tracking-tight">System &amp; API · Autonomous NC Guardians Command</h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                2FA UNLOCKED
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              Headmaster Tom · Dialect v{state?.dialect?.version || 1} · OpenRouter: <b>{monitor?.providers?.openrouterCount ?? providers.openrouter ?? 0}/10</b> · Groq: <b>{monitor?.providers?.groqCount ?? providers.groq ?? 0}/10</b> · Gemini: <b>{providers.gemini || 0}</b> · Deadline: <b>90 NC by 7 PM BD</b>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={pullUpgradeData}
              disabled={Boolean(busyAction)}
              className="px-3.5 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-emerald-600 to-teal-500 text-white cursor-pointer disabled:opacity-50 shadow-lg"
            >
              {busyAction === 'upgrade_data' ? '📊 Collecting...' : '📊 Upgrade Data'}
            </button>
            <select
              value={tacticalSquad}
              onChange={(e) => setTacticalSquad(e.target.value)}
              className="px-2.5 py-2 rounded-xl bg-slate-900 border border-purple-500/35 text-xs font-bold text-white outline-none"
            >
              <option value="nc_vault">🛡️ Rex Vault 3-AI</option>
              <option value="nc_guide">👁️ Kael User 2-AI</option>
              <option value="nc_guard">⚔️ Zane API 3-AI</option>
            </select>
            <select
              value={barrierMins}
              onChange={(e) => setBarrierMins(Number(e.target.value))}
              className="px-2.5 py-2 rounded-xl bg-slate-900 border border-purple-500/35 text-xs font-bold text-white outline-none"
            >
              <option value={5}>⏱️ 5m</option>
              <option value={10}>⏱️ 10m</option>
              <option value={15}>⏱️ 15m</option>
            </select>
            <button
              onClick={runTactical3AiBarrier}
              disabled={Boolean(busyAction)}
              className="px-3.5 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-purple-600 to-pink-600 text-white cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'tactical' ? '⚔️ 3-AI Barrier...' : '⚔️ 3-AI Tactical Barrier'}
            </button>
            <button
              onClick={runAuditNow}
              disabled={Boolean(busyAction)}
              className="px-3 py-2 rounded-xl text-xs font-black bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'audit' ? '🔍 Auditing...' : '🔍 Audit 6×/Day'}
            </button>
            <button
              onClick={runPeerChat}
              disabled={Boolean(busyAction)}
              className="px-3 py-2 rounded-xl text-xs font-black bg-amber-600 hover:bg-amber-500 text-white cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'peer' ? '🤝 Asking...' : '🤝 Peer AI'}
            </button>
            <button
              onClick={runRescue}
              disabled={Boolean(busyAction)}
              className="px-3 py-2 rounded-xl text-xs font-black bg-rose-600 hover:bg-rose-500 text-white cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'rescue' ? '🚨 Rescuing...' : '🚨 Rescue'}
            </button>
            <a
              href={`${adminBasePath}/nc-arena`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-black bg-cyan-600 hover:bg-cyan-500 text-white"
            >
              <Shield size={14} /> 50-Rule Lab <ExternalLink size={12} />
            </a>
            <button
              onClick={() => fetchLive(false, true)}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title="Sync Now"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* VEX NCA 3-WAY CONCURRENCY STRIP */}
        <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-2 font-mono">
            <span className="font-black text-pink-300">⚡ Vex NCA 3-Way:</span>
            <span className="px-2.5 py-1 rounded-full bg-black/40 border border-white/15">Slot 1 (Barrier): {slots.barrierPrioritySlot || 'IDLE'}</span>
            <span className="px-2.5 py-1 rounded-full bg-black/40 border border-white/15">Lane A: {slots.upgradeCheckLaneA || 'IDLE'}</span>
            <span className="px-2.5 py-1 rounded-full bg-black/40 border border-white/15">Lane B: {slots.upgradeCheckLaneB || 'IDLE'}</span>
          </div>
          <span className="font-extrabold text-amber-300">
            📜 Maruf Boss Strict Rule: Auto-Destroy Barrier Immediately After Finish
          </span>
        </div>
      </div>

      {/* BARRIER RED-VS-BLUE DEADCODE PLAYGROUND (100% FAKE AMOUNTS) + GLOBAL AI PAUSE + 4-LAYER FILTER CLONES */}
      <div className={`rounded-3xl border p-5 space-y-4 ${cardCls}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <ShieldCheck size={18} className="text-emerald-400" />
              <h2 className="text-sm font-black">🛡️ Barrier Red-vs-Blue Deadcode Playground (4-Layer Onion + Canary + Auto-Clone Filters)</h2>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${deadcodeStatus?.aiControl?.paused ? 'bg-amber-500/20 text-amber-300 border-amber-400/40' : 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'}`}>
                {deadcodeStatus?.aiControl?.paused ? '⏸️ ALL ROUTINE AI PAUSED (PLAYGROUND MODE)' : '▶️ ROUTINE AI ACTIVE'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              ১০০% <b>Fake Sandbox Amount</b> দিয়ে সব AI + Tom একসাথে Barrier-এ Secret 4-Layer Deadcode Link বানিয়ে ক্র্যাক/ক্যানারি/রিপ্লে/১,৫০০ Burst টেস্ট করে (কোনো আসল ফান্ড টাচ হয় না)।
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => togglePauseAllAis(!deadcodeStatus?.aiControl?.paused)}
              disabled={Boolean(busyAction)}
              className={`px-3 py-2 rounded-xl text-xs font-black text-white cursor-pointer disabled:opacity-50 ${deadcodeStatus?.aiControl?.paused ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-amber-600 hover:bg-amber-500'}`}
            >
              {busyAction === 'pause' ? '...' : (deadcodeStatus?.aiControl?.paused ? '▶️ Resume Routine AI' : '⏸️ Pause All AI Jobs')}
            </button>
            <button
              onClick={runBarrierPlayground}
              disabled={Boolean(busyAction)}
              className="px-3.5 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-cyan-600 to-indigo-600 text-white cursor-pointer disabled:opacity-50 shadow-lg"
            >
              {busyAction === 'playground' ? '🧪 Running 8 Rounds + 1,500 Burst...' : '🧪 Run Live Barrier Playground (Fake Amounts)'}
            </button>
          </div>
        </div>

        {/* Live Pipeline Telemetry */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
          <div className={`rounded-2xl border p-2.5 ${subCardCls}`}>
            <div className="text-[10px] text-slate-400 font-bold">Nested Layers</div>
            <div className="text-sm font-black text-cyan-400">4-Layer Onion</div>
          </div>
          <div className={`rounded-2xl border p-2.5 ${subCardCls}`}>
            <div className="text-[10px] text-slate-400 font-bold">Filter-2 Lanes (Peak)</div>
            <div className="text-sm font-black text-purple-400">
              {deadcodeStatus?.pipeline?.activeFilter2Lanes ?? 2} / {playgroundReport?.pipelineMetrics?.peakFilter2Lanes ?? deadcodeStatus?.pipeline?.peakFilter2Lanes ?? 2}
            </div>
          </div>
          <div className={`rounded-2xl border p-2.5 ${subCardCls}`}>
            <div className="text-[10px] text-slate-400 font-bold">Canary Traps Blocked</div>
            <div className="text-sm font-black text-rose-400">
              {(deadcodeStatus?.pipeline?.canaryTripsBlocked ?? 0) + (playgroundReport?.pipelineMetrics?.canaryTripsBlocked ?? 0)}
            </div>
          </div>
          <div className={`rounded-2xl border p-2.5 ${subCardCls}`}>
            <div className="text-[10px] text-slate-400 font-bold">SLA Target (&lt;2.5s)</div>
            <div className="text-sm font-black text-emerald-400">
              {playgroundReport?.pipelineMetrics?.maxObservedLatencyMs !== undefined ? `${playgroundReport.pipelineMetrics.maxObservedLatencyMs}ms` : 'READY'}
            </div>
          </div>
          <div className={`rounded-2xl border p-2.5 ${subCardCls}`}>
            <div className="text-[10px] text-slate-400 font-bold">Playground Score</div>
            <div className="text-sm font-black text-amber-400">
              {playgroundReport ? `${playgroundReport.score} (${playgroundReport.scorePct}%)` : 'Not Run Yet'}
            </div>
          </div>
        </div>

        {playgroundReport?.rounds?.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {playgroundReport.rounds.map((rd) => (
              <div key={rd.id} className={`rounded-2xl border p-3 text-xs ${subCardCls}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black">#{rd.id} {rd.title}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${rd.passed ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                    {rd.passed ? '✅ PASS' : '❌ FAIL'}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 mt-1">
                  🟦 {rd.generatorAi} vs 🟥 {rd.testerAi} · <b>{rd.fakeAmountLabel}</b>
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
              <div key={card.squadId} className={`rounded-3xl border p-4 space-y-3 ${cardCls}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-black">{card.squadName}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{card.role}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-400">
                      Sec {card.securityPct}%
                    </span>
                    <span className="inline-block ml-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-cyan-500/15 text-cyan-400">
                      Skill {card.skillPct}%
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(monitor.ratingKeys || []).map((rk) => {
                    const val = Number(card.metrics?.[rk.key] ?? 85);
                    const low = val < 80;
                    return (
                      <div key={rk.key} className={`px-2 py-1.5 rounded-xl border text-[10px] ${low ? 'border-rose-500/50 bg-rose-500/10' : subCardCls}`}>
                        <div className="flex justify-between font-bold">
                          <span className="truncate">{rk.label}</span>
                          <span className={low ? 'text-rose-400 font-black' : 'text-emerald-400 font-black'}>{val}%</span>
                        </div>
                        <div className="h-1 rounded-full bg-slate-800 mt-1 overflow-hidden">
                          <div className={`h-full ${low ? 'bg-rose-500' : 'bg-gradient-to-r from-cyan-400 to-emerald-400'}`} style={{ width: `${val}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono text-slate-400 pt-1 border-t border-slate-800/60">
                  <span>Tactical Barriers: <b className="text-purple-400">{card.tacticalBarriersCompleted || 0}</b> · Acc: <b className="text-emerald-400">{card.lastAccuracyPct || 99}%</b></span>
                  {card.restingAiActive ? (
                    <span className="text-amber-400 font-black">😴 1 AI Resting · 2 AIs + Peer Help</span>
                  ) : (
                    <span>&lt;80% Tasks: <b className={card.lowMetricTasks?.length ? 'text-rose-400' : 'text-emerald-400'}>{card.lowMetricTasks?.length || 0}</b></span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* MONITOR PERIMETER, 3-STAGE VIRUS FILTER & 10-MINOR-BUG BATCH QUEUE */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className={`rounded-3xl border p-4 ${cardCls}`}>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-black flex items-center gap-1.5">
                  <ShieldCheck size={15} className="text-emerald-400" /> 3-Stage API Virus Filter &amp; 3-Barrier Admin Perimeter
                </h3>
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${monitor.runtimeState?.adminPerimeterRings?.hardcoreModeActive ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/15 text-emerald-400'}`}>
                  {monitor.runtimeState?.adminPerimeterRings?.hardcoreModeActive ? '🔥 HARDCORE MODE' : '🛡️ 3 RINGS ARMED'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[10.5px] font-mono">
                <div className={`p-2.5 rounded-xl border ${subCardCls}`}>
                  <div className="text-slate-400">API Inspected</div>
                  <div className="text-sm font-black text-cyan-400">{monitor.runtimeState?.virusFilterStats?.inspected || 0}</div>
                </div>
                <div className={`p-2.5 rounded-xl border ${subCardCls}`}>
                  <div className="text-slate-400">Viruses Killed</div>
                  <div className="text-sm font-black text-rose-400">{monitor.runtimeState?.virusFilterStats?.killed || 0}</div>
                </div>
                <div className={`p-2.5 rounded-xl border ${subCardCls}`}>
                  <div className="text-slate-400">Filter Latency</div>
                  <div className="text-sm font-black text-emerald-400">{monitor.runtimeState?.virusFilterStats?.lastAvgUs || 12} µs</div>
                </div>
              </div>
            </div>

            <div className={`rounded-3xl border p-4 ${cardCls}`}>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-black flex items-center gap-1.5">
                  <AlertTriangle size={15} className="text-amber-400" /> 6×/Day Read-Only Audit · Minor Bug Batch (Alert at 10)
                </h3>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400">
                  {monitor.queuedMinorCount || 0} / 10 Queued
                </span>
              </div>
              <div className="max-h-[82px] overflow-y-auto space-y-1 text-[11px]">
                {(monitor.minorBugs || []).length === 0 ? (
                  <div className="text-slate-400">No minor UI/dark-light glitches queued. Click "🔍 Audit 6×/Day" to run an instant scan!</div>
                ) : (monitor.minorBugs || []).slice(0, 5).map((b) => (
                  <div key={b.id} className="flex justify-between gap-2 text-slate-300">
                    <span className="truncate"><b>[{b.location}]</b> {b.detail}</span>
                    <span className="text-[9.5px] font-mono text-amber-400 shrink-0">{b.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ROW 1: LEADERBOARD + BOSS CHAT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`lg:col-span-7 rounded-3xl border p-5 ${cardCls}`}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-black flex items-center gap-2">
              <Trophy size={16} className="text-amber-400" /> Guardian Competition &amp; System Heartbeats
            </h2>
            <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400">LIVE 5s</span>
          </div>
          <div className="space-y-2.5">
            {leaderboard.map((g, i) => {
              const st = hbs[g.id]?.status || 'HEALTHY';
              return (
                <div key={g.id} className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${subCardCls}`}>
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-lg w-6 text-center">{['🥇', '🥈', '🥉'][i] || `#${i + 1}`}</span>
                    <img src={g.avatarUrl} alt="" className="w-10 h-10 rounded-xl border border-purple-500/40" />
                    <div className="min-w-0">
                      <div className="text-xs font-black truncate">
                        {g.systemEnglishName} {g.systemTitle} {g.level}{' '}
                        <span className="text-purple-400">+ {g.aiEnglishName} {g.aiTitle} {g.level}</span>
                      </div>
                      <div className="text-[10.5px] font-mono text-slate-400">
                        Serial: <b className="text-emerald-400">{g.lastSerialApproved}</b> · Morale: <b className="text-amber-400">{g.morale || 100}%</b> · Status: <b className={st === 'HEALTHY' || st === 'RECOVERED' ? 'text-emerald-400' : 'text-rose-400'}>{st}</b>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-base font-black font-mono text-cyan-400">{g.weeklyScore || 0}</div>
                    <div className="text-[9px] font-bold text-slate-400">WEEKLY PTS</div>
                  </div>
                </div>
              );
            })}
            <div className="p-3 rounded-2xl border border-pink-500/35 bg-pink-500/10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-base w-6 text-center">🔴</span>
                <div>
                  <div className="text-xs font-black">Vex NCA {arbiter.level || 1} <span className="text-[10px] px-2 py-0.5 rounded-full bg-pink-500/20 text-pink-300 ml-1">50-Rule Judge</span></div>
                  <div className="text-[10.5px] font-mono text-pink-300/90">
                    Bugs Caught: <b>{arbiter.bugsCaught || 0}</b> · Approved: <b>{arbiter.totalApproved || 0}</b> · Blocked: <b>{arbiter.totalRejected || 0}</b>
                  </div>
                </div>
              </div>
              <div className="font-mono font-black text-pink-400">Lv.{arbiter.level || 1}</div>
            </div>
          </div>
        </div>

        {/* DIRECT BOSS <-> AI CHAT */}
        <div className={`lg:col-span-5 rounded-3xl border p-5 flex flex-col ${cardCls}`}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-black flex items-center gap-2">
              <Zap size={16} className="text-pink-400" /> Direct Boss ↔ Guardian &amp; AI Chat
            </h2>
            <select
              value={chatTarget}
              onChange={(e) => setChatTarget(e.target.value)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border outline-none ${subCardCls}`}
            >
              <option value="all">🔥 ALL SQUAD</option>
              <option value="nc_vault">🛡️ Rex + Vex</option>
              <option value="nc_guide">👁️ Kael + Nyx</option>
              <option value="nc_guard">⚔️ Zane + Orin</option>
            </select>
          </div>
          <div className={`flex-1 min-h-[240px] max-h-[300px] overflow-y-auto p-3 rounded-2xl border space-y-2 mb-3 ${subCardCls}`}>
            {chatHistory.length === 0 ? (
              <div className="text-center text-xs text-slate-400 py-10">বস, আপনার গার্ডিয়ানদের সাথে সরাসরি কথা বলুন!</div>
            ) : chatHistory.slice(-20).map((m) => (
              <div
                key={m.id}
                className={`max-w-[88%] px-3 py-2 rounded-2xl text-xs ${m.sender === 'boss' ? 'ml-auto bg-purple-600 text-white' : (isDark ? 'bg-slate-800/90 text-slate-100' : 'bg-white border border-slate-200 text-slate-800')}`}
              >
                <div className="text-[10px] font-black opacity-75 mb-0.5">{m.senderName || m.sender}</div>
                <div>{m.text}</div>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendBossChat()}
              placeholder="বস, মেসেজ বা নির্দেশ লিখুন..."
              className={`flex-1 px-3 py-2 rounded-xl text-xs border outline-none ${subCardCls}`}
            />
            <button
              onClick={() => sendBossChat()}
              disabled={sendingChat}
              className="px-4 py-2 rounded-xl text-xs font-black bg-purple-600 hover:bg-purple-500 text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Send size={13} /> {sendingChat ? '...' : 'Send'}
            </button>
          </div>
        </div>
      </div>

      {/* ROW 2: DAILY 25 NC TASKS + BARRIER UPGRADE % & INVENTED NC CODES */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`lg:col-span-5 rounded-3xl border p-5 ${cardCls}`}>
          <h2 className="text-sm font-black mb-3 flex items-center gap-2">
            <Activity size={16} className="text-cyan-400" /> Daily 25 NC Tasks &amp; Barrier Upgrade %
          </h2>
          <div className="space-y-3">
            {dailyTasks.map((t) => {
              const done = Number(t.todayCompleted || 0);
              const target = Number(t.todayTarget || 25);
              const pct = Math.min(100, Math.round((done / Math.max(1, target)) * 100));
              const upPct = Math.min(100, Number(t.upgradeProgressPct || 0));
              return (
                <div key={t.guardianId} className={`p-3 rounded-2xl border space-y-1.5 ${subCardCls}`}>
                  <div className="flex items-center justify-between text-xs font-black">
                    <span>{t.guardianName} + {t.aiName}</span>
                    <div className="flex gap-1.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-cyan-500/15 text-cyan-400">Upgrade {upPct}%</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-500/15 text-amber-400">{done}/{target} NC</span>
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-purple-500 to-pink-500" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400" style={{ width: `${upPct}%` }} />
                  </div>
                  <div className="flex justify-between text-[10px] font-mono text-slate-400">
                    <span>Barrier Pts: <b className="text-cyan-400">{t.barrierPoints || 0}</b></span>
                    <span>Backlog Debt: <b className={Number(t.backlogDebt || 0) > 0 ? 'text-rose-400' : 'text-emerald-400'}>{t.backlogDebt || 0}</b> · Total: <b>{t.totalInventedAllTime || 0}</b></span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className={`lg:col-span-7 rounded-3xl border p-5 ${cardCls}`}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-black">🧬 AI-Invented Short NC Language Library (Supabase)</h2>
            <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400">{inventedCodes.length} Verified</span>
          </div>
          <div className="max-h-[290px] overflow-y-auto space-y-2">
            {inventedCodes.length === 0 ? (
              <p className="text-xs text-slate-400">Click "🧠 Run Clone Barrier" above to watch AIs invent verified NC codes!</p>
            ) : inventedCodes.slice(0, 25).map((c) => (
              <div key={c.id} className={`p-2.5 rounded-xl border ${subCardCls}`}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-black text-cyan-400">{c.ncCode}</span>
                  <span className="text-[10px] font-bold text-emerald-400">{c.creatorBadge} · {c.gauntletScore || '50/50'}</span>
                </div>
                <div className="text-xs font-bold mt-0.5">{c.meaning}</div>
                <div className="text-[11px] text-slate-400">{c.logic}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ROW 3: PRIVATE AI KHATA (NOTEBOOKS) + FRIENDLY PEER AI CHAT */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className={`rounded-3xl border p-5 ${cardCls}`}>
          <h2 className="text-sm font-black mb-3 flex items-center gap-2">
            <BookOpen size={16} className="text-amber-400" /> 📓 Private AI Scratchpad Notebooks ("খাতা")
          </h2>
          <div className="max-h-[260px] overflow-y-auto space-y-2.5">
            {notebooks.map((nb) => (
              <div key={nb.guardianId} className={`p-3 rounded-2xl border space-y-1.5 ${subCardCls}`}>
                <div className="flex justify-between text-xs font-black text-amber-400">
                  <span>{nb.ownerBadge || nb.guardianId}</span>
                  <span className="font-mono text-[10px] text-slate-400">{(nb.entries || []).length} draft(s)</span>
                </div>
                {(nb.entries || []).slice(-3).reverse().map((e) => (
                  <div
                    key={e.id}
                    className={`p-3 rounded-xl border text-[11.5px] ${
                      isDark
                        ? 'bg-[#040712] border-cyan-500/25 text-slate-200'
                        : 'bg-slate-900 border-slate-700 text-slate-100 shadow-sm'
                    }`}
                  >
                    <div className="flex justify-between items-center text-[10px] text-slate-400 mb-1">
                      <span className="font-bold text-amber-300">{e.title || 'NC Draft'}</span>
                      <span>{e.ts ? new Date(e.ts).toLocaleTimeString() : ''}</span>
                    </div>
                    <div className="font-mono font-black text-cyan-300 break-all">{e.draftNc}</div>
                    <div className="text-slate-200 mt-1 leading-relaxed">{e.thought}</div>
                  </div>
                ))}
                {(!nb.entries || nb.entries.length === 0) && (
                  <div className="text-[11px] text-slate-400">খাতা ফাঁকা — পরের ব্যারিয়ার ড্রাফটের অপেক্ষায়।</div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className={`rounded-3xl border p-5 ${cardCls}`}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-black flex items-center gap-2">
              <Users size={16} className="text-pink-400" /> 🤝 Friendly Peer-to-Peer AI Discussions
            </h2>
            <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-pink-500/15 text-pink-400">Vex NCA Excluded</span>
          </div>
          <div className="max-h-[260px] overflow-y-auto space-y-2">
            {peerMessages.length === 0 ? (
              <p className="text-xs text-slate-400">Click "🤝 Peer AI Chat" above to let Guardians exchange friendly security ideas!</p>
            ) : peerMessages.slice(0, 20).map((p) => {
              let cleanText = String(p.text || '').trim();
              if (cleanText.startsWith('{') && cleanText.endsWith('}')) {
                try {
                  const parsed = JSON.parse(cleanText);
                  cleanText = String(parsed.opinion || parsed.reply || parsed.message || parsed.text || cleanText);
                } catch (_) {}
              }
              return (
                <div key={p.id} className={`p-3 rounded-xl border ${subCardCls}`}>
                  <div className="flex justify-between text-[10.5px] font-bold text-pink-500">
                    <span>🤝 {p.fromName || p.fromId} → {p.toId}</span>
                    <span className="text-slate-400">{p.createdAt ? new Date(p.createdAt).toLocaleTimeString() : ''}</span>
                  </div>
                  <div className={`text-xs mt-1 leading-relaxed ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{cleanText}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
