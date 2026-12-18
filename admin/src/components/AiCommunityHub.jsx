import React, { useState, useEffect, useCallback } from 'react';
import {
  Send,
  RefreshCw,
  Check,
  X,
  BookOpen,
  ThumbsUp,
  UserPlus,
  Crown,
  Copy,
  Sparkles,
  LogOut,
  MessageSquare,
  ChevronLeft,
  ChevronRight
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

export default function AiCommunityHub({ useThemeHook, apiBase }) {
  const themeObj = typeof useThemeHook === 'function' ? useThemeHook() : { theme: 'light' };
  const isDark = themeObj.isDark ?? themeObj.theme === 'dark';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msgInput, setMsgInput] = useState('');
  const [busy, setBusy] = useState('');
  const [toast, setToast] = useState({ msg: '', err: false });
  const [inviteOpen, setInviteOpen] = useState(false);
  const [expandedReplyIds, setExpandedReplyIds] = useState({});
  const [notepadMemberId, setNotepadMemberId] = useState(null);
  const [notepadPage, setNotepadPage] = useState(1);
  const [copiedKey, setCopiedKey] = useState('');

  const showToast = (msg, err = false) => {
    setToast({ msg, err });
    setTimeout(() => setToast({ msg: '', err: false }), 3500);
  };

  const copyText = (txt, key) => {
    navigator.clipboard?.writeText(String(txt || '')).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1600);
  };

  const fetchCommunity = useCallback(async (silent = true) => {
    if (!silent) setLoading(true);
    try {
      const r = await fetch(`${apiBase}/api/admin/community/state`, {
        headers: { 'X-TP-Device-Fp': getAdminDeviceFp() }
      });
      const j = await r.json();
      if (j.success && j.data) setData(j.data);
    } catch (_) {
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    fetchCommunity(false);
    const id = setInterval(() => fetchCommunity(true), 5000);
    return () => clearInterval(id);
  }, [fetchCommunity]);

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
      if (action === 'clear_all') showToast('টেবিল খালি করা হয়েছে।');
      else if (action === 'dismiss') showToast(`${j.dismissed || 'AI'} কাজে ফিরে গেছে।`);
      else if (memberId === 'ai_tom') showToast('Tom আপনার পাশের আসনে বসে গেছে!');
      else if (memberId === 'all_idle') showToast(`${(j.added || []).length} জন ফ্রি AI টেবিলে বসেছে!`);
      else showToast(`${j.invited || 'AI'} টেবিলে বসেছে!`);
      await fetchCommunity(true);
    } catch (e) {
      showToast(e.message, true);
    } finally {
      setBusy('');
    }
  };

  const likeMember = async (memberId) => {
    try {
      const r = await fetch(`${apiBase}/api/admin/community/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TP-Device-Fp': getAdminDeviceFp() },
        body: JSON.stringify({ memberId })
      });
      const j = await r.json();
      if (j.success) {
        showToast(`${j.memberName}-কে লাইক দিয়েছেন (${j.likesCount})`);
        await fetchCommunity(true);
      }
    } catch (_) {}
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
      if (!j.success) return showToast(j.error || 'Prompt failed', true);
      showToast('আপনার বার্তা টেবিলে পৌঁছেছে — AI-দের উত্তর আসছে!');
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
    try {
      const r = await fetch(`${apiBase}/api/admin/community/hand`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TP-Device-Fp': getAdminDeviceFp() },
        body: JSON.stringify({ memberId, decision, count: 3 })
      });
      const j = await r.json();
      if (!j.success) return showToast(j.error || 'Action failed', true);
      showToast(decision === 'accept' ? 'ডিকোড কাজ অ্যাসাইন করা হয়েছে!' : 'বাতিল করা হয়েছে।');
      await fetchCommunity(true);
    } catch (e) {
      showToast(e.message, true);
    } finally {
      setBusy('');
    }
  };

  const members = Array.isArray(data?.members) ? data.members : [];
  const seated = members.filter((m) => m.seated);
  const tomMember = seated.find((m) => m.id === 'ai_tom');
  const otherSeated = seated.filter((m) => m.id !== 'ai_tom');
  const notepadMember = members.find((m) => m.id === notepadMemberId) || null;
  const notepadItems = Array.isArray(notepadMember?.workspace?.items) ? notepadMember.workspace.items : [];
  const itemsPerPage = 4;
  const totalPages = Math.max(1, Math.ceil(notepadItems.length / itemsPerPage));
  const currentNotes = notepadItems.slice((notepadPage - 1) * itemsPerPage, notepadPage * itemsPerPage);

  const cardSurface = isDark
    ? 'bg-[#0f1326] border-purple-500/20 text-slate-100'
    : 'bg-white border-slate-200/90 text-slate-900 shadow-xs';
  const softSurface = isDark
    ? 'bg-[#090d1f] border-purple-500/15 text-slate-200'
    : 'bg-slate-50 border-slate-200/80 text-slate-800';

  return (
    <div className="space-y-5 pb-6">
      {toast.msg && (
        <div
          className={`fixed bottom-20 lg:bottom-6 right-4 z-50 px-4 py-3 rounded-2xl text-xs font-bold shadow-xl border ${
            toast.err
              ? 'bg-rose-600 text-white border-rose-500'
              : 'bg-purple-600 text-white border-purple-500'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* CLEAN TRUSTPAY HEADER */}
      <div className={`p-5 rounded-3xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${cardSurface}`}>
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-400 mb-1">
            <Sparkles size={13} /> TrustPay AI Boardroom
          </div>
          <h1 className="text-xl md:text-2xl font-black tracking-tight">
            Executive Community &amp; Decode Studio
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            বস মারুফ (চেয়ার) + টম ও নির্বাচিত AI সদস্যরা — সরাসরি ডিকোড, টাস্ক ও নোটপ্যাড।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => manageSeat('ai_tom', 'invite')}
            disabled={Boolean(busy)}
            className="px-3.5 py-2 rounded-xl text-xs font-extrabold bg-purple-600 hover:bg-purple-700 text-white inline-flex items-center gap-1.5 cursor-pointer transition-all"
          >
            <Crown size={14} /> Seat Tom
          </button>
          <button
            onClick={() => manageSeat('all_idle', 'invite')}
            disabled={Boolean(busy)}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border inline-flex items-center gap-1.5 cursor-pointer transition-all ${softSurface}`}
          >
            <UserPlus size={14} /> Seat Idle AIs
          </button>
          <button
            onClick={() => setInviteOpen(true)}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border inline-flex items-center gap-1.5 cursor-pointer transition-all ${softSurface}`}
          >
            Manage ({seated.length})
          </button>
          <button
            onClick={() => fetchCommunity(false)}
            className={`p-2 rounded-xl border cursor-pointer ${softSurface}`}
            aria-label="Refresh"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* BOSS PROMPT TABLE BAR */}
      <div className={`p-5 rounded-3xl border space-y-3 ${cardSurface}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center font-black text-xs">
              M
            </span>
            <div>
              <div className="text-xs font-black">Boss Maruf · Table Prompt</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                এখানে নির্দেশ দিন — প্রথম ৩ জন AI-এর উত্তর সরাসরি কার্ডে দেখা যাবে।
              </div>
            </div>
          </div>
          {seated.length > 0 && (
            <button
              onClick={() => manageSeat('all', 'clear_all')}
              className="text-[11px] font-bold text-rose-500 hover:underline cursor-pointer"
            >
              Clear Table
            </button>
          )}
        </div>

        {data?.tablePrompt?.text && (
          <div className={`p-3.5 rounded-2xl border text-xs leading-relaxed ${softSurface}`}>
            <span className="text-[10px] font-black uppercase tracking-wider text-purple-600 dark:text-purple-400 block mb-1">
              Active Table Prompt
            </span>
            {data.tablePrompt.text}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={msgInput}
            onChange={(e) => setMsgInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') sendTablePrompt(); }}
            placeholder="টম ও AI-দের নির্দেশ বা প্রশ্ন লিখুন..."
            className={`flex-1 px-4 py-3 rounded-2xl border text-sm font-medium outline-none focus:border-purple-500 ${
              isDark
                ? 'bg-[#070a18] border-purple-500/25 text-white placeholder:text-slate-500'
                : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:bg-white'
            }`}
          />
          <button
            onClick={() => sendTablePrompt()}
            disabled={busy === 'msg' || !msgInput.trim()}
            className="px-5 py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:opacity-95 text-white text-xs font-black inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Send size={14} /> {busy === 'msg' ? 'Sending...' : 'Send to Table'}
          </button>
        </div>
      </div>

      {/* SEATED MEMBERS CLEAN RESPONSIVE GRID */}
      {seated.length === 0 ? (
        <div className={`p-10 rounded-3xl border text-center ${cardSurface}`}>
          <MessageSquare size={28} className="mx-auto text-purple-500 mb-2 opacity-80" />
          <div className="text-sm font-black">টেবিল এখন খালি আছে</div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            উপরের <b>Seat Tom</b> অথবা <b>Seat Idle AIs</b> বাটনে চাপ দিয়ে সদস্যদের বসান।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[...(tomMember ? [tomMember] : []), ...otherSeated].map((m) => {
            const isTom = m.id === 'ai_tom';
            const hasReply = Boolean(m.latestReply?.text);
            const showReply = hasReply && (isTom || m.isTop3Reply || expandedReplyIds[m.id]);
            const raised = Boolean(m.hand?.handRaised);
            const noteCount = Array.isArray(m.workspace?.items) ? m.workspace.items.length : 0;

            return (
              <div
                key={m.id}
                className={`p-4 rounded-3xl border flex flex-col justify-between gap-3 transition-all ${
                  isTom
                    ? isDark
                      ? 'bg-[#141132] border-purple-500/45'
                      : 'bg-purple-50/50 border-purple-200'
                    : cardSurface
                }`}
              >
                {/* Member Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl shrink-0 border ${
                        isTom
                          ? 'bg-purple-600/15 border-purple-500/40'
                          : isDark
                            ? 'bg-slate-900 border-slate-700'
                            : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      {m.emoji || '🤖'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-black text-sm truncate">{m.name}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-500/15 text-purple-600 dark:text-purple-300">
                          {isTom ? 'ASSISTANT' : (m.badge || 'AI')}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {m.shortRoleBn || m.title || 'TrustPay Specialist'}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => manageSeat(m.id, 'dismiss')}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                    title="Leave Seat"
                  >
                    <LogOut size={14} />
                  </button>
                </div>

                {/* Reply Area */}
                {showReply ? (
                  <div className={`p-3 rounded-2xl border text-xs leading-relaxed ${softSurface}`}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-black text-purple-600 dark:text-purple-400">
                        {isTom ? 'TOM REPLY' : (m.latestReply?.topRank ? `REPLY #${m.latestReply.topRank}` : 'AI REPLY')}
                      </span>
                      {m.latestReply?.latencyMs ? (
                        <span className="text-[10px] font-mono text-slate-400">{m.latestReply.latencyMs}ms</span>
                      ) : null}
                    </div>
                    <p className="whitespace-pre-wrap break-words">{m.latestReply.text}</p>
                  </div>
                ) : hasReply ? (
                  <button
                    onClick={() => setExpandedReplyIds((p) => ({ ...p, [m.id]: true }))}
                    className={`w-full py-2 rounded-xl border text-xs font-bold cursor-pointer ${softSurface}`}
                  >
                    View Reply
                  </button>
                ) : (
                  <div className="text-[11px] text-slate-400 italic py-1">
                    টেবিলে প্রস্তুত — আপনার নির্দেশের অপেক্ষায় আছে।
                  </div>
                )}

                {/* Action Footer */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => likeMember(m.id)}
                      className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer ${softSurface}`}
                    >
                      <ThumbsUp size={12} className="text-purple-600 dark:text-purple-400" /> {m.likes || 0}
                    </button>
                    <button
                      onClick={() => { setNotepadMemberId(m.id); setNotepadPage(1); }}
                      className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer ${softSurface}`}
                    >
                      <BookOpen size={12} className="text-indigo-500" /> Notepad ({noteCount})
                    </button>
                  </div>

                  {raised && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleHand(m.id, 'accept')}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check size={12} /> Accept
                      </button>
                      <button
                        onClick={() => handleHand(m.id, 'reject')}
                        className="p-1.5 rounded-xl bg-rose-500/15 text-rose-500 cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MANAGE / INVITE SEATS MODAL */}
      {inviteOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setInviteOpen(false)}
        >
          <div
            className={`w-full max-w-md rounded-3xl border p-5 space-y-3 max-h-[80vh] overflow-y-auto ${cardSurface}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base">Manage AI Seats</h3>
              <button onClick={() => setInviteOpen(false)} className="p-1.5 rounded-lg cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <div className="space-y-2">
              {members.map((m) => (
                <div key={m.id} className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${softSurface}`}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-lg">{m.emoji || '🤖'}</span>
                    <div className="min-w-0">
                      <div className="text-xs font-black truncate">{m.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{m.shortRoleBn || m.title}</div>
                    </div>
                  </div>
                  <button
                    onClick={() => manageSeat(m.id, m.seated ? 'dismiss' : 'invite')}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-black cursor-pointer ${
                      m.seated
                        ? 'bg-rose-500/15 text-rose-500'
                        : 'bg-purple-600 text-white'
                    }`}
                  >
                    {m.seated ? 'Remove' : 'Seat'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* IN-APP MULTI-PAGE NOTEPAD MODAL (ZERO BROKEN BROWSER LINKS!) */}
      {notepadMember && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setNotepadMemberId(null)}
        >
          <div
            className={`w-full max-w-xl rounded-3xl border p-5 space-y-4 max-h-[85vh] overflow-y-auto ${cardSurface}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-black text-base">
                  {notepadMember.emoji} {notepadMember.name} · Decode Notepad
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Page {notepadPage} of {totalPages} · {notepadItems.length} saved decodes
                </p>
              </div>
              <button onClick={() => setNotepadMemberId(null)} className="p-1.5 rounded-lg cursor-pointer">
                <X size={18} />
              </button>
            </div>

            {currentNotes.length === 0 ? (
              <div className={`p-6 rounded-2xl border text-center text-xs text-slate-500 dark:text-slate-400 ${softSurface}`}>
                এই AI-এর নোটপ্যাডে এখনো কোনো ডিকোড সাবমিট হয়নি। টেবিলে প্রশ্ন করে Accept করলেই এখানে লাইভ চলে আসবে।
              </div>
            ) : (
              <div className="space-y-3">
                {currentNotes.map((item, idx) => {
                  const key = `${notepadMember.id}_${notepadPage}_${idx}`;
                  const codeVal = item.code || item.deadcode || item.nc || JSON.stringify(item);
                  return (
                    <div key={key} className={`p-3.5 rounded-2xl border space-y-1.5 ${softSurface}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-black text-purple-600 dark:text-purple-400">
                          {item.plain || item.label || `Decode #${(notepadPage - 1) * itemsPerPage + idx + 1}`}
                        </span>
                        <button
                          onClick={() => copyText(codeVal, key)}
                          className="px-2 py-1 rounded-lg bg-purple-600/15 text-purple-600 dark:text-purple-300 text-[10px] font-black inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy size={11} /> {copiedKey === key ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <pre className="text-[11px] font-mono break-all whitespace-pre-wrap opacity-90">{codeVal}</pre>
                      {(item.meaningBn || item.meaning || item.description) && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.meaningBn || item.meaning || item.description}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                disabled={notepadPage <= 1}
                onClick={() => setNotepadPage((p) => Math.max(1, p - 1))}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 ${softSurface}`}
              >
                <ChevronLeft size={14} /> Prev Page
              </button>
              <span className="text-xs font-black">Page {notepadPage} / {totalPages}</span>
              <button
                disabled={notepadPage >= totalPages}
                onClick={() => setNotepadPage((p) => Math.min(totalPages, p + 1))}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 ${softSurface}`}
              >
                Next Page <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
