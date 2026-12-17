import React, { useState, useEffect, useCallback } from 'react';
import {
  Lock,
  ShieldCheck,
  Send,
  RefreshCw,
  Check,
  X,
  Trophy,
  BookOpen,
  ThumbsUp,
  UserPlus,
  Link2,
  Crown,
  Copy,
  Sparkles,
  LogOut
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

function RobotSeatAvatar({ member, onClick, onTrack, onLike, expandedReply, onToggleReply, isThrone = false }) {
  const raised = Boolean(member.hand?.handRaised);
  const isWriting = member.workspace?.status === 'WRITING_LIVE' || member.hand?.status === 'writing_live';
  const hasStudio = Boolean(member.workspace && (member.workspace.items?.length > 0 || isWriting));
  const hasReply = Boolean(member.latestReply && member.latestReply.text);
  const showBubbleAuto = hasReply && (isThrone || member.isTop3Reply || expandedReply);
  const rankBadge = isThrone
    ? '👑 TOM REPLY'
    : (member.latestReply?.topRank ? `💬 REPLY #${member.latestReply.topRank}` : '💬 AI REPLY');

  return (
    <div className="flex flex-col items-center w-full max-w-[235px]">
      {/* FLOATING SPEECH-BUBBLE REPLY CARD RIGHT ABOVE THE ROBOT'S HEAD! */}
      {showBubbleAuto ? (
        <div
          className={`mb-2 w-full p-2.5 rounded-2xl border text-left shadow-xl relative ${
            isThrone
              ? 'bg-gradient-to-br from-amber-500/20 via-purple-950/85 to-slate-950 border-amber-400/60'
              : 'bg-[#0b1330]/95 border-cyan-400/55'
          }`}
        >
          <div className="flex items-center justify-between gap-1 mb-1">
            <span
              className={`px-2 py-0.5 rounded-full text-[9px] font-black tracking-wide ${
                isThrone ? 'bg-amber-400 text-slate-950' : 'bg-cyan-500/25 text-cyan-300 border border-cyan-400/40'
              }`}
            >
              {rankBadge}
            </span>
            <span className="text-[9px] font-mono text-slate-400">
              {member.latestReply?.latencyMs ? `${member.latestReply.latencyMs}ms` : ''}
            </span>
          </div>
          <p className="text-[11px] text-slate-100 leading-relaxed line-clamp-4">
            {member.latestReply.text}
          </p>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <a
              href={`${window.location.pathname.replace(/\/community\/?$/, '')}/notepad/${member.id}`}
              target="_blank"
              rel="noreferrer"
              className="text-[9.5px] font-black text-cyan-300 hover:text-cyan-200 underline"
            >
              🔗 Open Notepad (New Tab)
            </a>
            {!isThrone && !member.isTop3Reply && (
              <button
                type="button"
                onClick={() => onToggleReply && onToggleReply(member.id)}
                className="text-[9px] text-slate-400 hover:text-white underline cursor-pointer"
              >
                Hide
              </button>
            )}
          </div>
        </div>
      ) : hasReply ? (
        <button
          type="button"
          onClick={() => onToggleReply && onToggleReply(member.id)}
          className="mb-2 px-2.5 py-1 rounded-full text-[10px] font-black bg-purple-500/20 hover:bg-purple-500/40 text-purple-200 border border-purple-400/45 cursor-pointer transition-all"
        >
          💬 AI Reply দেখুন (Click)
        </button>
      ) : null}

      {/* ROBOT OR TOM THRONE AVATAR */}
      <button
        type="button"
        onClick={onClick}
        className="group relative flex flex-col items-center cursor-pointer focus:outline-none transition-transform hover:scale-105"
      >
        <div
          className={`relative flex items-center justify-center rounded-2xl border-2 shadow-2xl ${
            isThrone
              ? 'w-16 h-16 bg-gradient-to-br from-amber-500/30 via-purple-700/40 to-slate-950 border-amber-400 shadow-amber-500/25'
              : 'w-14 h-14 bg-gradient-to-br from-slate-900 to-slate-950'
          }`}
          style={!isThrone ? { borderColor: member.accent, boxShadow: `0 0 22px ${member.accent}35` } : undefined}
        >
          <span className={isThrone ? 'text-3xl' : 'text-2xl'}>{member.emoji}</span>
          {isThrone && (
            <span className="absolute -top-2.5 -right-2.5 w-6 h-6 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shadow">
              <Crown size={13} />
            </span>
          )}
          {raised && (
            <span className="absolute -top-2 -left-2 px-1.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-slate-950 animate-bounce shadow">
              🙋
            </span>
          )}
        </div>

        {/* NAME + SHORT ROLE DESCRIPTION RIGHT UNDERNEATH NAME */}
        <div className="mt-1.5 text-center">
          <div className="text-xs font-black text-white group-hover:text-cyan-300">
            {member.name}
            <span
              className="ml-1.5 px-1.5 py-0.2 rounded-full text-[8.5px] font-black"
              style={{ backgroundColor: `${member.accent}28`, color: member.accent }}
            >
              {isThrone ? 'ASSISTANT' : member.badge}
            </span>
          </div>
          <div className="text-[10px] text-slate-400 leading-tight mt-0.5 max-w-[190px]">
            {member.shortRoleBn || member.title}
          </div>
        </div>
      </button>

      {/* DIRECT LIKE ICON + LIVE TRACK BUTTON RIGHT UNDER DESCRIPTION */}
      <div className="mt-1.5 flex items-center justify-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => onLike && onLike(member.id)}
          className="px-2 py-0.5 rounded-full text-[9.5px] font-black bg-emerald-500/15 hover:bg-emerald-500/35 border border-emerald-400/45 text-emerald-300 inline-flex items-center gap-1 cursor-pointer transition-all"
          title="কাজ ভালো লাগলে লাইক দিন"
        >
          <ThumbsUp size={10} /> {member.likes || 0}
        </button>
        {hasStudio && (
          <button
            type="button"
            onClick={() => onTrack && onTrack(member.id)}
            className={`px-2 py-0.5 rounded-full text-[9.5px] font-black border cursor-pointer transition-all ${
              isWriting
                ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300 animate-pulse'
                : 'bg-cyan-500/15 hover:bg-cyan-500/30 border-cyan-400/50 text-cyan-300'
            }`}
          >
            {isWriting ? '👁️ Track Live...' : '👁️ Track'}
          </button>
        )}
      </div>
    </div>
  );
}

export default function AiCommunityHub({ apiBase }) {
  const [vaultUnlocked, setVaultUnlocked] = useState(
    Boolean(window.__tpVaultUnlock && Date.now() < window.__tpVaultUnlock.expiresAt)
  );
  const [checking2fa, setChecking2fa] = useState(true);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [msgInput, setMsgInput] = useState('');
  const [sampleAmount, setSampleAmount] = useState('1000 USDT');
  const [decodeCount, setDecodeCount] = useState(3);
  const [busy, setBusy] = useState('');
  const [toast, setToast] = useState({ msg: '', err: false });
  const [inviteOpen, setInviteOpen] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState(null);
  const [trackMemberId, setTrackMemberId] = useState(null);
  const [expandedReplyIds, setExpandedReplyIds] = useState({});
  const [copiedId, setCopiedId] = useState('');
  const [copiedTomLink, setCopiedTomLink] = useState(false);

  const toggleMemberReply = (id) => {
    setExpandedReplyIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copyText = (txt, id) => {
    navigator.clipboard?.writeText(String(txt || '')).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(''), 1800);
  };

  const showToast = (msg, err = false) => {
    setToast({ msg, err });
    setTimeout(() => setToast({ msg: '', err: false }), 3800);
  };

  const checkVault = useCallback(async () => {
    try {
      const r = await fetch(`${apiBase}/api/admin/vault-armor/status`, {
        headers: { 'X-TP-Device-Fp': getAdminDeviceFp() }
      });
      const j = await r.json();
      setVaultUnlocked(Boolean(!j.decoyMode && (j.unlocked || (window.__tpVaultUnlock && Date.now() < window.__tpVaultUnlock.expiresAt))));
    } catch (_) {
      setVaultUnlocked(Boolean(window.__tpVaultUnlock && Date.now() < window.__tpVaultUnlock.expiresAt));
    } finally {
      setChecking2fa(false);
    }
  }, [apiBase]);

  const fetchCommunity = useCallback(async (silent = true) => {
    if (!vaultUnlocked) return;
    if (!silent) setLoading(true);
    try {
      const r = await fetch(`${apiBase}/api/admin/community/state`, {
        headers: { 'X-TP-Device-Fp': getAdminDeviceFp() }
      });
      const j = await r.json();
      if (j.require2faUnlock) {
        setVaultUnlocked(false);
        return;
      }
      if (j.success && j.data) setData(j.data);
    } catch (_) {
    } finally {
      if (!silent) setLoading(false);
    }
  }, [apiBase, vaultUnlocked]);

  useEffect(() => {
    checkVault();
    const onUnlock = (e) => {
      if (e?.detail?.decoyMode || e?.detail?.unlocked === false) {
        setVaultUnlocked(false);
        setData(null);
      } else if (e?.detail?.unlocked) {
        setVaultUnlocked(true);
      }
    };
    window.addEventListener('tp-vault-unlock-change', onUnlock);
    return () => window.removeEventListener('tp-vault-unlock-change', onUnlock);
  }, [checkVault]);

  useEffect(() => {
    if (!vaultUnlocked) return;
    fetchCommunity(false);
    const id = setInterval(() => fetchCommunity(true), 5000);
    return () => clearInterval(id);
  }, [vaultUnlocked, fetchCommunity]);

  const manageSeat = async (memberId, action = 'invite') => {
    if (busy) return;
    setBusy(`seat_${memberId}`);
    try {
      const r = await fetch(`${apiBase}/api/admin/community/invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TP-Device-Fp': getAdminDeviceFp() },
        body: JSON.stringify({
          memberId,
          action,
          inviteToken: memberId === 'ai_tom' ? (data?.tomInviteToken || '') : ''
        })
      });
      const j = await r.json();
      if (!j.success) return showToast(j.error || 'Could not update seat', true);
      if (action === 'clear_all') showToast('🪑 টেবিল খালি করা হয়েছে!');
      else if (action === 'dismiss') showToast(`👋 ${j.dismissed} কাজে ফিরে গেছে!`);
      else if (memberId === 'ai_tom') showToast('👑 Tom আপনার পাশের ছোট সিংহাসনে বসে গেছে!');
      else if (memberId === 'all_idle') showToast(`🤖 ${(j.added || []).length} জন ফ্রি (Idle) রোবট টেবিলে বসেছে!`);
      else showToast(`🤖 ${j.invited} চেয়ারে বসে গেছে!`);
      await fetchCommunity(true);
    } catch (e) {
      showToast(e.message, true);
    } finally {
      setBusy('');
    }
  };

  const copyTomInviteLink = async () => {
    const token = data?.tomInviteToken || 'TP-TOM-INVITE';
    const link = `${window.location.origin}${window.location.pathname}?tomInvite=${encodeURIComponent(token)}`;
    try { await navigator.clipboard.writeText(link); } catch (_) {}
    setCopiedTomLink(true);
    setTimeout(() => setCopiedTomLink(false), 2500);
    // Also seat Tom on the Royal Side Throne automatically!
    await manageSeat('ai_tom', 'invite');
  };

  const likeMember = async (memberId) => {
    try {
      const r = await fetch(`${apiBase}/api/admin/community/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TP-Device-Fp': getAdminDeviceFp() },
        body: JSON.stringify({ memberId })
      });
      const j = await r.json();
      if (!j.success) return showToast(j.error || 'Like failed', true);
      showToast(`👍 ${j.memberName}-এর কাজে লাইক দিয়েছেন! (Total: ${j.likesCount})`);
      await fetchCommunity(true);
    } catch (e) {
      showToast(e.message, true);
    }
  };

  const sendTablePrompt = async (customText) => {
    const txt = String(customText !== undefined ? customText : msgInput).trim();
    if (!txt || busy) return;
    setBusy('msg');
    if (customText === undefined) setMsgInput('');
    try {
      const r = await fetch(`${apiBase}/api/admin/community/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TP-Device-Fp': getAdminDeviceFp() },
        body: JSON.stringify({ message: txt, inviteDecodeHands: true })
      });
      const j = await r.json();
      if (!j.success) return showToast(j.error || 'Failed to place prompt', true);
      showToast('✨ আপনার কথা টেবিলে গেছে! টম ও প্রথম ৩ জন AI-এর উত্তর ওদের মাথার উপরে কার্ডে চলে এসেছে!');
      await fetchCommunity(true);
    } catch (e) {
      showToast(e.message, true);
    } finally {
      setBusy('');
    }
  };

  const handleHand = async (memberId, decision) => {
    if (busy) return;
    setBusy(`hand_${memberId}`);
    if (decision === 'accept' && memberId !== 'all') {
      setTrackMemberId(memberId); // Auto-open VS Code Live Track Studio for Boss!
    }
    try {
      const r = await fetch(`${apiBase}/api/admin/community/hand-decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TP-Device-Fp': getAdminDeviceFp() },
        body: JSON.stringify({ memberId, decision, sampleAmount, decodeCount })
      });
      const j = await r.json();
      if (!j.success) return showToast(j.error || 'Decode failed', true);
      if (decision === 'accept') {
        const pick = j.tomsHardestPick;
        showToast(pick ? `🏆 ${j.targetCount || decodeCount}টি করে Decode সাবমিট! Tom's Hardest: ${pick.memberName} (${pick.hardnessScore}/100)!` : '✅ Accepted AI submitted decodes!');
      }
      await fetchCommunity(true);
    } catch (e) {
      showToast(e.message, true);
    } finally {
      setBusy('');
    }
  };

  if (checking2fa) {
    return <div className="p-10 text-center text-sm font-bold text-slate-400">Checking Master Google 2FA...</div>;
  }

  if (!vaultUnlocked) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 rounded-3xl border text-center space-y-4 bg-[#060917] border-purple-500/40 text-white shadow-2xl">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-purple-600/20 border border-purple-500/40 flex items-center justify-center text-purple-300">
          <Lock size={30} />
        </div>
        <h2 className="text-xl font-black">Executive AI Boardroom Locked (Google 2FA)</h2>
        <p className="text-xs text-slate-300 leading-relaxed">
          আগে Dashboard-এ গিয়ে গোপন ২-কার্ড আনলক করে আপনার ৬ সংখ্যার <b>Google Authenticator</b> কোড দিন — সাথে সাথেই আপনার Executive Community Boardroom খুলে যাবে!
        </p>
      </div>
    );
  }

  const members = data?.members || [];
  const tom = members.find((m) => m.id === 'ai_tom') || null;
  const robots = members.filter((m) => m.id !== 'ai_tom');
  const leftRobots = robots.slice(0, 3);
  const rightRobots = robots.slice(3, 6);
  const seatedCount = (data?.seatedIds || []).length;
  const raisedCount = members.filter((m) => m.seated && m.hand?.handRaised).length;
  const top3Replies = data?.top3Replies || data?.top2Replies || [];
  const tomReply = data?.tomReply || null;
  const decodes = data?.decodes || [];
  const hardest = data?.tomsHardestPick || null;
  const inspectedMember = selectedMemberId ? members.find((m) => m.id === selectedMemberId) : null;
  const trackedMember = trackMemberId ? members.find((m) => m.id === trackMemberId) : null;

  return (
    <div className="min-h-[88vh] rounded-3xl p-5 md:p-6 bg-[#040712] text-slate-100 border border-purple-500/25 shadow-2xl space-y-6 relative overflow-hidden">
      {/* AMBIENT DARK WAR-ROOM GLOW */}
      <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-[220px] rounded-full bg-purple-600/15 blur-3xl" />

      {toast.msg && (
        <div className={`fixed top-5 right-5 z-[1000] px-4 py-3 rounded-2xl text-xs font-black text-white shadow-2xl ${toast.err ? 'bg-rose-600' : 'bg-emerald-600'}`}>
          {toast.msg}
        </div>
      )}

      {/* TOP EXECUTIVE ACTION BAR */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <Crown size={20} className="text-amber-400" />
            <h1 className="text-lg font-black tracking-tight text-white">TrustPay Executive AI Boardroom</h1>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-purple-500/20 text-purple-300 border border-purple-400/40">
              {seatedCount}/7 SEATED
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
              FIRST-3 ABOVE-HEAD REPLIES
            </span>
          </div>
          <p className="text-[11.5px] text-slate-400 mt-0.5">
            বসের মেইন চেয়ার · পাশে টমের ছোট সিংহাসন · ৬ জন ফ্রি (Idle) রোবট · ক্লিক করলেই রোল ও 👍 লাইক!
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={copyTomInviteLink}
            disabled={Boolean(busy)}
            className="px-3.5 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 inline-flex items-center gap-1.5 cursor-pointer shadow-lg"
          >
            {copiedTomLink ? <><Check size={14} /> Link Copied &amp; Tom Seated!</> : <><Link2 size={14} /> Invite Tom (Link)</>}
          </button>

          <button
            onClick={() => setInviteOpen((v) => !v)}
            className="px-3.5 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-cyan-600 to-blue-600 text-white inline-flex items-center gap-1.5 cursor-pointer shadow-lg"
          >
            <UserPlus size={14} /> Invite Idle AI
          </button>

          {seatedCount > 0 && (
            <button
              onClick={() => manageSeat('all', 'clear_all')}
              disabled={Boolean(busy)}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-white/5 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border border-white/10 inline-flex items-center gap-1 cursor-pointer"
            >
              <LogOut size={13} /> Clear Table
            </button>
          )}

          <button
            onClick={() => fetchCommunity(false)}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title="Sync Room"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* IDLE-ONLY INVITE DRAWER (NEVER DISTURBS BUSY WORKING AIs!) */}
      {inviteOpen && (
        <div className="relative z-10 rounded-2xl p-4 bg-[#0a1026] border border-cyan-500/35 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-black text-cyan-300">🤖 Invite Idle Robots to the Boardroom Table</h3>
              <p className="text-[11px] text-slate-400">শুধু যারা এখন ফ্রি (Idle) বসে আছে, তাদেরই ইনভাইট করা যাবে — যারা কাজ করছে ওদের বিরক্ত করা হবে না!</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => manageSeat('all_idle', 'invite')}
                disabled={Boolean(busy)}
                className="px-3 py-1.5 rounded-xl text-[11px] font-black bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
              >
                ➕ Invite All Idle Robots
              </button>
              <button
                onClick={() => setInviteOpen(false)}
                className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-white/10 text-slate-300 cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {robots.map((r) => (
              <div key={r.id} className="p-3 rounded-xl bg-[#050816] border border-white/10 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-black text-white truncate">{r.emoji} {r.name}</div>
                  <div className="text-[10px] text-slate-400 truncate">{r.title}</div>
                  <div className="text-[10px] font-bold mt-0.5">
                    {r.isBusyWorking ? (
                      <span className="text-amber-400">🔒 Busy Working (Skip)</span>
                    ) : r.seated ? (
                      <span className="text-emerald-400">✓ Seated at Table</span>
                    ) : (
                      <span className="text-cyan-400">🟢 Idle — Ready</span>
                    )}
                  </div>
                </div>
                {r.isBusyWorking ? (
                  <span className="px-2.5 py-1 rounded-lg text-[10px] font-black bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0">
                    Working
                  </span>
                ) : r.seated ? (
                  <button
                    onClick={() => manageSeat(r.id, 'dismiss')}
                    disabled={Boolean(busy)}
                    className="px-2.5 py-1.5 rounded-lg text-[10px] font-black bg-rose-600/25 hover:bg-rose-600 text-rose-300 hover:text-white cursor-pointer shrink-0"
                  >
                    Dismiss
                  </button>
                ) : (
                  <button
                    onClick={() => manageSeat(r.id, 'invite')}
                    disabled={Boolean(busy)}
                    className="px-3 py-1.5 rounded-lg text-[10px] font-black bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer shrink-0"
                  >
                    + Invite
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* CENTER VISUAL BOARDROOM STAGE: BOSS MAIN CHAIR + TOM THRONE + TABLE + 6 ROBOTS */}
      {/* ===================================================================== */}
      <div className="relative z-10 rounded-3xl p-5 md:p-7 bg-[radial-gradient(ellipse_at_center,_rgba(109,40,217,0.16)_0%,_rgba(5,8,22,0.96)_70%)] border border-purple-500/30">
        {/* HEAD OF TABLE: BOSS MARUF MAIN CHAIR + TOM'S ROYAL MINI-THRONE RIGHT NEXT TO BOSS */}
        <div className="flex flex-wrap items-end justify-center gap-8 mb-6">
          {/* BOSS MAIN CHAIR */}
          <div className="flex flex-col items-center">
            <div className="mb-1.5 px-3 py-0.5 rounded-full text-[10.5px] font-black bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 shadow-lg">
              👑 Boss Maruf · Supreme Chair
            </div>
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-500/35 via-purple-600/40 to-slate-950 border-2 border-amber-400 flex items-center justify-center text-4xl shadow-[0_0_35px_rgba(251,191,36,0.35)]">
              👑
            </div>
            <span className="mt-1.5 text-[10px] font-black text-amber-300 tracking-wider uppercase">Main Chair</span>
          </div>

          {/* TOM'S ROYAL SIDE THRONE RIGHT BESIDE BOSS */}
          {tom && tom.seated ? (
            <RobotSeatAvatar
              member={tom}
              isThrone
              onClick={() => setSelectedMemberId('ai_tom')}
              onTrack={(id) => setTrackMemberId(id)}
              onLike={(id) => likeMember(id)}
              expandedReply={Boolean(expandedReplyIds.ai_tom)}
              onToggleReply={toggleMemberReply}
            />
          ) : (
            <button
              type="button"
              onClick={copyTomInviteLink}
              className="flex flex-col items-center group cursor-pointer"
            >
              <div className="mb-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500/10 text-amber-300/80 border border-dashed border-amber-400/40">
                Tom&apos;s Side Throne (Empty)
              </div>
              <div className="w-16 h-16 rounded-2xl border-2 border-dashed border-amber-400/45 bg-amber-500/5 group-hover:bg-amber-500/15 flex items-center justify-center text-amber-300 transition-all">
                <Link2 size={22} />
              </div>
              <span className="mt-1.5 text-[9.5px] font-bold text-amber-300/80">Click to Invite Tom</span>
            </button>
          )}
        </div>

        {/* MIDDLE ROW: 3 LEFT ROBOT CHAIRS  |  CENTER GLOWING CONFERENCE TABLE  |  3 RIGHT ROBOT CHAIRS */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* LEFT 3 ROBOT SEATS */}
          <div className="lg:col-span-3 flex lg:flex-col justify-around items-center gap-5">
            {leftRobots.map((r) =>
              r.seated ? (
                <RobotSeatAvatar
                  key={r.id}
                  member={r}
                  onClick={() => setSelectedMemberId(r.id)}
                  onTrack={(id) => setTrackMemberId(id)}
                  onLike={(id) => likeMember(id)}
                  expandedReply={Boolean(expandedReplyIds[r.id])}
                  onToggleReply={toggleMemberReply}
                />
              ) : (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => (r.isBusyWorking ? showToast(`${r.name} এখন ব্যস্ত হয়ে কাজ করছে!`, true) : manageSeat(r.id, 'invite'))}
                  className="flex flex-col items-center opacity-55 hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <span className="text-[9.5px] font-bold text-slate-400 mb-1">
                    {r.isBusyWorking ? `🔒 ${r.name} (Busy)` : `Seat #${r.seatIndex} · Empty`}
                  </span>
                  <div className="w-13 h-13 rounded-2xl border-2 border-dashed border-slate-700 bg-slate-900/50 flex items-center justify-center text-slate-500 text-xs font-black">
                    {r.isBusyWorking ? '🔒' : '+'}
                  </div>
                </button>
              )
            )}
          </div>

          {/* CENTER GLOWING WAR-ROOM CONFERENCE TABLE (BOSS'S PROMPT DISPLAYED RIGHT ON THE TABLE!) */}
          <div className="lg:col-span-6">
            <div className="min-h-[250px] rounded-[42px] p-6 bg-gradient-to-b from-[#11183a] via-[#0b1029] to-[#080c20] border-2 border-cyan-400/40 shadow-[0_0_60px_rgba(6,182,212,0.18),inset_0_0_35px_rgba(168,85,247,0.18)] flex flex-col justify-between items-center text-center relative">
              <div className="px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase bg-cyan-500/15 text-cyan-300 border border-cyan-400/35">
                ⚡ Center Executive Table · Boss&apos;s Live Command
              </div>

              <div className="my-5 w-full">
                {data?.currentTablePrompt ? (
                  <div className="p-4 rounded-2xl bg-black/45 border border-purple-400/35 shadow-inner">
                    <div className="text-[10px] font-black text-amber-300 uppercase tracking-wider mb-1">
                      👑 Boss Maruf Placed On Table:
                    </div>
                    <div className="text-sm md:text-base font-bold text-white leading-relaxed">
                      &ldquo;{data.currentTablePrompt}&rdquo;
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-400 leading-relaxed max-w-md mx-auto">
                    টেবিল একদম প্রস্তুত বস! উপরে <b>Invite Tom</b> আর <b>Invite Idle AI</b> দিয়ে ফ্রি রোবটদের চেয়ারে বসান — তারপর নিচে আপনার প্রম্পট লিখলেই সেটা সরাসরি এই <b>টেবিলের উপরে</b> ভেসে উঠবে!
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] font-mono text-slate-400">
                <span>🪑 Seated: <b className="text-cyan-300">{seatedCount}/7</b></span>
                <span>·</span>
                <span>🙋 Hands Up: <b className="text-amber-300">{raisedCount}</b></span>
                <span>·</span>
                <span>🧬 Unique DB Decodes: <b className="text-emerald-300">{data?.totalUniqueDecodesInDb || 0}</b></span>
              </div>
            </div>
          </div>

          {/* RIGHT 3 ROBOT SEATS */}
          <div className="lg:col-span-3 flex lg:flex-col justify-around items-center gap-5">
            {rightRobots.map((r) =>
              r.seated ? (
                <RobotSeatAvatar
                  key={r.id}
                  member={r}
                  onClick={() => setSelectedMemberId(r.id)}
                  onTrack={(id) => setTrackMemberId(id)}
                  onLike={(id) => likeMember(id)}
                  expandedReply={Boolean(expandedReplyIds[r.id])}
                  onToggleReply={toggleMemberReply}
                />
              ) : (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => (r.isBusyWorking ? showToast(`${r.name} এখন ব্যস্ত হয়ে কাজ করছে!`, true) : manageSeat(r.id, 'invite'))}
                  className="flex flex-col items-center opacity-55 hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <span className="text-[9.5px] font-bold text-slate-400 mb-1">
                    {r.isBusyWorking ? `🔒 ${r.name} (Busy)` : `Seat #${r.seatIndex} · Empty`}
                  </span>
                  <div className="w-13 h-13 rounded-2xl border-2 border-dashed border-slate-700 bg-slate-900/50 flex items-center justify-center text-slate-500 text-xs font-black">
                    {r.isBusyWorking ? '🔒' : '+'}
                  </div>
                </button>
              )
            )}
          </div>
        </div>

        {/* BOSS TABLE PROMPT COMPOSER BAR */}
        <div className="mt-6 pt-5 border-t border-white/10 space-y-2.5">
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={msgInput}
              onChange={(e) => setMsgInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendTablePrompt()}
              placeholder='বস, টেবিলের উপরে আপনার কথা বা নতুন সিম্বল ডিকোডের নিয়ম দিন (শুধু সবচেয়ে ফাস্ট টপ-২ রিপ্লাই কার্ডে আসবে!)...'
              className="flex-1 min-w-[240px] px-4 py-3 rounded-2xl bg-black/60 border border-purple-400/35 text-xs text-white placeholder-slate-400 outline-none focus:border-cyan-400"
            />
            <button
              onClick={() => sendTablePrompt()}
              disabled={Boolean(busy)}
              className="px-5 py-3 rounded-2xl text-xs font-black bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-600 text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-lg"
            >
              <Send size={14} /> {busy === 'msg' ? 'Sending to Table...' : 'Place On Table'}
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {[
                'Tom, আজ সবাইকে শুধু সিম্বল দিয়ে Send 1000 USDT অ্যাসিমেট্রিক ডিকোড বানাতে বলো!',
                'কেউ চেঁচামেচি করবে না — সবচেয়ে ইউনিক ও হার্ড সিম্বল আইডিয়া দাও!'
              ].map((p, i) => (
                <button
                  key={i}
                  onClick={() => sendTablePrompt(p)}
                  disabled={Boolean(busy)}
                  className="text-[10.5px] px-3 py-1 rounded-full bg-white/5 hover:bg-purple-500/20 text-purple-200 border border-white/10 font-bold cursor-pointer"
                >
                  ✨ {p}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={decodeCount}
                onChange={(e) => setDecodeCount(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-xl bg-black/60 border border-purple-400/35 text-[11px] font-black text-purple-200 outline-none"
                title="How many decodes each AI should write"
              >
                {[1, 2, 3, 5, 8, 10].map((n) => (
                  <option key={n} value={n}>{n} Decodes</option>
                ))}
              </select>
              <input
                type="text"
                value={sampleAmount}
                onChange={(e) => setSampleAmount(e.target.value)}
                className="w-28 px-2.5 py-1.5 rounded-xl bg-black/50 border border-cyan-500/30 text-[11px] font-mono font-bold text-cyan-300 outline-none"
                title="Target Send Amount for Decode Notepad"
              />
              <button
                onClick={() => handleHand('all', 'accept')}
                disabled={Boolean(busy) || seatedCount === 0}
                className="px-3.5 py-1.5 rounded-xl text-[11px] font-black bg-emerald-600 hover:bg-emerald-500 text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <Check size={13} /> {busy === 'hand_all' ? 'Writing in VS Studio...' : `Accept Hands (${raisedCount}) → ${decodeCount} Decodes`}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* EXECUTIVE REPLY SUMMARY CARDS: TOM + FIRST 3 FASTEST AI REPLIES! */}
      {/* ===================================================================== */}
      {(tomReply || top3Replies.length > 0) && (
        <div className="relative z-10 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-sm font-black text-white flex items-center gap-2">
              <Sparkles size={16} className="text-amber-400" /> 💬 Community AI Reply Cards (Tom + প্রথম ৩ জন ফাস্ট AI — বাকিদের রিপ্লাই মাথার উপর ক্লিক করলেই দেখাবে!)
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {tomReply && (
              <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/15 via-purple-950/50 to-slate-950 border border-amber-400/50 space-y-2 shadow-xl">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-black text-amber-300">🧠 Tom</span>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-amber-400 text-slate-950">💬 COMMUNITY REPLY</span>
                </div>
                <p className="text-xs text-slate-100 leading-relaxed">{tomReply.text}</p>
                <div className="pt-1 flex justify-between items-center text-[10px] text-slate-400">
                  <span className="font-mono">{tomReply.latencyMs || 0}ms</span>
                  <button onClick={() => likeMember('ai_tom')} className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-300 font-black inline-flex items-center gap-1 cursor-pointer">
                    <ThumbsUp size={11} /> Like
                  </button>
                </div>
              </div>
            )}

            {top3Replies.map((rep, idx) => (
              <div
                key={rep.id}
                className="p-4 rounded-2xl bg-[#0a1026] border border-cyan-400/40 space-y-2 shadow-xl"
              >
                <div className="flex items-center justify-between text-xs gap-1">
                  <span className="font-black text-white truncate">{rep.emoji || '🤖'} {rep.memberName}</span>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-cyan-500/20 text-cyan-300 shrink-0">
                    💬 REPLY #{idx + 1}
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">{rep.text}</p>
                <div className="pt-1 flex justify-between items-center text-[10px] text-slate-400 flex-wrap gap-1">
                  <a
                    href={`${window.location.pathname.replace(/\/community\/?$/, '')}/notepad/${rep.memberId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-black text-cyan-300 hover:text-cyan-200 underline"
                  >
                    🔗 Notepad Link ↗
                  </a>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => handleHand(rep.memberId, 'accept')}
                      disabled={Boolean(busy)}
                      className="px-2 py-1 rounded-lg bg-purple-600/30 hover:bg-purple-600 text-purple-200 font-black cursor-pointer"
                    >
                      ✅ Decode
                    </button>
                    <button
                      onClick={() => likeMember(rep.memberId)}
                      className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-300 font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ThumbsUp size={11} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TOM'S HARDEST PICK + UNIQUE DECODE NOTEPADS */}
      {hardest && (
        <div className="relative z-10 rounded-2xl p-4 border border-amber-400/50 bg-gradient-to-r from-amber-500/15 via-purple-600/15 to-pink-500/15">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="text-xs font-black text-amber-300 inline-flex items-center gap-1.5">
              <Trophy size={15} /> 🏆 Tom&apos;s Hardest Symbol Decode Pick — {hardest.memberName}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-400/20 text-amber-200">
              Hardness {hardest.hardnessScore}/100 · SHA-256 Unique ✓
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-black/55 border border-amber-400/30 font-mono text-sm font-black text-cyan-300 break-all">
            {hardest.sendPattern}
          </div>
          <div className="mt-1.5 text-xs text-slate-200"><b>অর্থ ({hardest.sampleAmount}):</b> {hardest.meaning}</div>
        </div>
      )}

      {decodes.length > 0 && (
        <div className="relative z-10 rounded-2xl p-4 bg-[#080d20] border border-white/10">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-black text-white flex items-center gap-1.5">
              <BookOpen size={15} className="text-cyan-400" /> 📓 Global SHA-256 Unique Decode Notepads
            </h3>
            <span className="text-[10px] font-black text-emerald-400 inline-flex items-center gap-1">
              <ShieldCheck size={12} /> Zero-Duplicate Filter Active
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {decodes.slice(0, 12).map((d) => (
              <div key={d.id} className="rounded-xl bg-[#18181b] border border-slate-700/80 overflow-hidden shadow-lg">
                {/* VS CODE MINI TITLE BAR */}
                <div className="px-3 py-1.5 bg-[#111114] border-b border-slate-800 flex items-center justify-between text-[10.5px]">
                  <div className="flex items-center gap-2">
                    <span className="flex gap-1"><i className="w-2 h-2 rounded-full bg-rose-500 inline-block" /><i className="w-2 h-2 rounded-full bg-amber-400 inline-block" /><i className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /></span>
                    <span className="font-mono font-black text-slate-200">{d.memberEmoji} {d.memberName}</span>
                    {d.isTomsHardestPick && <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-black">🏆 Hardest</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-emerald-400 font-mono">{d.hardnessScore}/100</span>
                    <button
                      onClick={() => setTrackMemberId(d.memberId)}
                      className="px-2 py-0.5 rounded bg-cyan-600/25 hover:bg-cyan-600 text-cyan-200 font-black cursor-pointer"
                    >
                      👁️ Track
                    </button>
                  </div>
                </div>
                <div className="p-3 space-y-2 font-mono text-xs">
                  {/* 1. PLAIN TEXT / URL ON TOP */}
                  <div className="p-2 rounded-lg bg-[#0d1117] border border-emerald-500/25 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[9.5px] text-emerald-400 font-black uppercase">// 1. Plain Text / URL / Action</div>
                      <div className="text-emerald-200 break-all mt-0.5">{d.plainTarget || `Send ${d.sampleAmount}`}</div>
                    </div>
                    <button onClick={() => copyText(d.plainTarget || d.sampleAmount, `p_${d.id}`)} className="shrink-0 p-1 rounded bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer" title="Copy Plain">
                      {copiedId === `p_${d.id}` ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                    </button>
                  </div>
                  {/* 2. SECRET SYMBOL DECODE BELOW */}
                  <div className="p-2 rounded-lg bg-[#0d1117] border border-cyan-500/35 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[9.5px] text-cyan-400 font-black uppercase">// 2. Secret Symbol Decode (SHA-256 Unique ✓)</div>
                      <div className="text-cyan-300 font-black break-all mt-0.5 select-all">{d.sendPattern}</div>
                    </div>
                    <button onClick={() => copyText(d.sendPattern, `s_${d.id}`)} className="shrink-0 p-1 rounded bg-white/5 hover:bg-white/15 text-cyan-300 cursor-pointer" title="Copy Secret Decode">
                      {copiedId === `s_${d.id}` ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                    </button>
                  </div>
                  {/* 3. BENGALI EXPLANATION & RECEIVE AUTO-CORRECT */}
                  <div className="p-2 rounded-lg bg-[#121629] border border-purple-500/25 font-sans">
                    <div className="text-[10px] font-black text-amber-300 mb-0.5">🇧🇩 বাংলায় বিস্তারিত অর্থ:</div>
                    <div className="text-[11.5px] text-slate-200 leading-relaxed">{d.meaning}</div>
                    <div className="text-[10px] font-mono text-slate-400 mt-1">↳ Receive Auto-Correct: {d.receiveNormalized}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* LIVE VS CODE / CODE STUDIO TRACK MODAL (EXCLUSIVELY FOR WATCHING ONE AI WRITE + COPY + FINAL OUTPUT) */}
      {trackedMember && (
        <div
          className="fixed inset-0 z-[1000] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 md:p-6"
          onClick={() => setTrackMemberId(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl overflow-hidden bg-[#1e1e1e] border border-cyan-500/45 text-slate-100 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* VS CODE TOP WINDOW BAR */}
            <div className="px-4 py-2.5 bg-[#18181b] border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-rose-500" />
                  <span className="w-3 h-3 rounded-full bg-amber-400" />
                  <span className="w-3 h-3 rounded-full bg-emerald-500" />
                </div>
                <span className="font-mono text-xs font-black text-cyan-300 truncate">
                  {trackedMember.emoji} {trackedMember.name} — {trackedMember.workspace?.fileName || 'decode_studio.tpnc'}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-black ${
                  trackedMember.workspace?.status === 'WRITING_LIVE'
                    ? 'bg-emerald-500/20 text-emerald-300 animate-pulse'
                    : 'bg-purple-500/25 text-purple-200'
                }`}>
                  {trackedMember.workspace?.status === 'WRITING_LIVE' ? '✍️ WRITING LIVE' : '✅ FINAL OUTPUT SUBMITTED'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleHand(trackedMember.id, 'accept')}
                  disabled={Boolean(busy)}
                  className="px-2.5 py-1 rounded-lg text-[10.5px] font-black bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-40"
                >
                  ⚡ Write {decodeCount} New
                </button>
                <button
                  onClick={() => setTrackMemberId(null)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            {/* VS CODE EDITOR CONTENT */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 font-mono text-xs bg-[#1e1e1e]">
              {(!trackedMember.workspace?.items || trackedMember.workspace.items.length === 0) ? (
                <div className="py-12 text-center text-emerald-400 animate-pulse">
                  ✍️ {trackedMember.name} এখন আপনার নির্দেশ অনুযায়ী ফুল পটেনশিয়ালে ইউনিক সিম্বল ডিকোড লিখছে...
                </div>
              ) : (
                trackedMember.workspace.items.map((item, idx) => (
                  <div key={item.id || idx} className="rounded-xl bg-[#141418] border border-slate-700/80 p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-[10.5px] text-slate-400 border-b border-slate-800 pb-1.5">
                      <span className="text-purple-300 font-black">
                        // Decode #{idx + 1} · Hardness {item.hardnessScore}/100 · SHA-256 Unique ✓
                      </span>
                      <button
                        onClick={() => copyText(`PLAIN: ${item.plainTarget || item.sampleAmount}\nDECODE: ${item.sendPattern}\nMEANING: ${item.meaning}`, `all_${item.id}`)}
                        className="px-2 py-0.5 rounded bg-cyan-600/25 hover:bg-cyan-600 text-cyan-200 font-black inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === `all_${item.id}` ? <><Check size={11} /> Copied All!</> : <><Copy size={11} /> Copy Block</>}
                      </button>
                    </div>
                    <div className="flex gap-3">
                      <span className="text-slate-600 select-none w-5 text-right">01</span>
                      <div className="flex-1">
                        <span className="text-slate-500">PLAIN_URL_OR_TEXT = </span>
                        <span className="text-emerald-300 font-bold break-all">&quot;{item.plainTarget || `Send ${item.sampleAmount}`}&quot;</span>
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <span className="text-slate-600 select-none w-5 text-right">02</span>
                      <div className="flex-1">
                        <span className="text-slate-500">SECRET_DECODE     = </span>
                        <span className="text-cyan-300 font-black break-all select-all">&quot;{item.sendPattern}&quot;</span>
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <span className="text-slate-600 select-none w-5 text-right">03</span>
                      <div className="flex-1">
                        <span className="text-slate-500">SERVER_AUTO_FIX   = </span>
                        <span className="text-amber-300 break-all">&quot;{item.receiveNormalized}&quot;</span>
                      </div>
                    </div>
                    <div className="flex gap-3 pt-1">
                      <span className="text-slate-600 select-none w-5 text-right">04</span>
                      <div className="flex-1 font-sans text-xs text-slate-200 bg-purple-950/35 border border-purple-500/25 rounded-lg p-2.5 leading-relaxed">
                        <b className="text-amber-300">🇧🇩 বাংলায় ব্যাখ্যা:</b> {item.meaning}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* VS CODE INTEGRATED TERMINAL FOOTER */}
            <div className="px-4 py-2.5 bg-[#121216] border-t border-slate-800 font-mono text-[10.5px] text-emerald-400 space-y-0.5 max-h-24 overflow-y-auto">
              {(trackedMember.workspace?.logs || []).map((l, i) => (
                <div key={i} className="truncate">{l}</div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CLICK ANY ROBOT OR TOM -> INSPECTOR MODAL (VIEW JOB ROLE + 👍 LIKE WORK + DISMISS) */}
      {inspectedMember && (
        <div
          className="fixed inset-0 z-[999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedMemberId(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl p-6 bg-[#0a0f24] border border-purple-500/45 text-white shadow-2xl space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedMemberId(null)}
              className="absolute top-4 right-4 p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 cursor-pointer"
            >
              <X size={15} />
            </button>

            <div className="flex items-center gap-3.5">
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl border-2"
                style={{ borderColor: inspectedMember.accent, backgroundColor: `${inspectedMember.accent}20` }}
              >
                {inspectedMember.emoji}
              </div>
              <div>
                <div className="text-base font-black">{inspectedMember.name}</div>
                <div className="text-xs text-cyan-300 font-bold">{inspectedMember.title}</div>
                <div className="text-[10.5px] text-emerald-400 font-mono mt-0.5">
                  👍 Total Likes from Boss: <b>{inspectedMember.likes || 0}</b>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-black/45 border border-white/10 text-xs text-slate-200 leading-relaxed">
              <div className="text-[10px] font-black text-purple-300 uppercase mb-1">কিসের কাজ করে (Role &amp; Duty):</div>
              {inspectedMember.jobDetails}
            </div>

            {inspectedMember.latestReply && (
              <div className="p-3.5 rounded-2xl bg-black/45 border border-cyan-500/25 text-xs text-slate-200">
                <div className="text-[10px] font-black text-cyan-300 uppercase mb-1">সর্বশেষ মতামত:</div>
                {inspectedMember.latestReply.text}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                onClick={() => likeMember(inspectedMember.id)}
                className="flex-1 py-2.5 rounded-xl text-xs font-black bg-gradient-to-r from-emerald-600 to-teal-500 text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ThumbsUp size={14} /> 👍 কাজ ভালো লেগেছে (Like)
              </button>
              <button
                onClick={() => {
                  handleHand(inspectedMember.id, 'accept');
                  setSelectedMemberId(null);
                }}
                className="px-3.5 py-2.5 rounded-xl text-xs font-black bg-purple-600 hover:bg-purple-500 text-white cursor-pointer"
              >
                ✅ Decode
              </button>
              <button
                onClick={() => {
                  manageSeat(inspectedMember.id, 'dismiss');
                  setSelectedMemberId(null);
                }}
                className="px-3.5 py-2.5 rounded-xl text-xs font-black bg-rose-600/25 hover:bg-rose-600 text-rose-300 hover:text-white cursor-pointer"
              >
                Leave Seat
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
