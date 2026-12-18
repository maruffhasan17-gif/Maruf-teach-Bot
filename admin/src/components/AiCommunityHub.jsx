import React, { useState, useEffect, useCallback } from 'react';
import {
  Send,
  RefreshCw,
  ThumbsUp,
  Video,
  Sparkles,
  ShieldCheck,
  MessageCircle,
  Users,
  Image as ImageIcon
} from 'lucide-react';
import Boardroom3DStage from './Boardroom3DStage';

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
  const [groupMessages, setGroupMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msgInput, setMsgInput] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [live3dOpen, setLive3dOpen] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const fetchAll = useCallback(async (silent = true) => {
    if (!silent) setLoading(true);
    try {
      const [r1, r2] = await Promise.all([
        fetch(`${apiBase}/api/admin/community/state`, { headers: { 'X-TP-Device-Fp': getAdminDeviceFp() } }),
        fetch(`${apiBase}/api/admin/community/group-feed`, { headers: { 'X-TP-Device-Fp': getAdminDeviceFp() } }).catch(() => null)
      ]);
      const j1 = await r1.json().catch(() => null);
      if (j1?.success && j1.data) setData(j1.data);
      if (r2) {
        const j2 = await r2.json().catch(() => null);
        if (j2?.success && Array.isArray(j2.messages)) setGroupMessages(j2.messages);
      }
    } catch (_) {
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    fetchAll(false);
    const id = setInterval(() => fetchAll(true), 5000);
    return () => clearInterval(id);
  }, [fetchAll]);

  const sendMessage = async (customText) => {
    const txt = String(customText !== undefined ? customText : msgInput).trim();
    if ((!txt && !imagePreview) || busy) return;
    setBusy(true);
    if (customText === undefined) setMsgInput('');
    const imgToSend = imagePreview;
    setImagePreview('');
    try {
      // Send to both Open Group Feed (with optional image) and Live Boardroom
      await fetch(`${apiBase}/api/admin/community/group-send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TP-Device-Fp': getAdminDeviceFp() },
        body: JSON.stringify({ text: txt, imageDataUrl: imgToSend })
      }).catch(() => null);

      if (txt) {
        await fetch(`${apiBase}/api/admin/community/message`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-TP-Device-Fp': getAdminDeviceFp() },
          body: JSON.stringify({ message: txt, inviteDecodeHands: false })
        }).catch(() => null);
      }
      showToast('মেসেজ পাঠানো হয়েছে — AI টিম উত্তর দিচ্ছে!');
      await fetchAll(true);
    } finally {
      setBusy(false);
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
        showToast(`${j.memberName}-কে লাইক দেওয়া হয়েছে (${j.likesCount})`);
        fetchAll(true);
      }
    } catch (_) {}
  };

  const handleImagePick = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setImagePreview(String(reader.result || ''));
    reader.readAsDataURL(f);
  };

  const members = Array.isArray(data?.members) ? data.members : [];
  const cardCls = isDark
    ? 'bg-[#0f1326] border-purple-500/20 text-slate-100'
    : 'bg-white border-slate-200/90 text-slate-900 shadow-xs';
  const softCls = isDark
    ? 'bg-[#080c1b] border-purple-500/15 text-slate-200'
    : 'bg-slate-50 border-slate-200/80 text-slate-800';

  return (
    <div className="space-y-5 pb-6">
      {toast && (
        <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 px-4 py-2.5 rounded-2xl bg-purple-600 text-white text-xs font-bold shadow-xl">
          {toast}
        </div>
      )}

      {/* TOP BAR WITH PROMINENT "LIVE 3D" BUTTON */}
      <div className={`p-5 rounded-3xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardCls}`}>
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-400 mb-1">
            <Users size={13} /> TP Community · Open AI Team
          </div>
          <h1 className="text-xl md:text-2xl font-black tracking-tight">AI Team Directory &amp; Live 3D</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            কোনো সীমাবদ্ধতা নেই — সব AI সদস্যের তালিকা, ওপেন গ্রুপ চ্যাট ও লাইভ ৩ডি বোর্ডরুম।
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setLive3dOpen(true)}
            className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:opacity-95 text-white text-xs font-black inline-flex items-center gap-2 shadow-lg shadow-purple-600/30 cursor-pointer"
          >
            <Video size={15} /> Live 3D
          </button>
          <button
            onClick={() => fetchAll(false)}
            className={`p-2.5 rounded-2xl border cursor-pointer ${softCls}`}
            aria-label="Refresh"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* TWO-COLUMN CLEAN LAYOUT: LEFT = AI MEMBER LIST, RIGHT = MESSENGER-STYLE OPEN GROUP CHAT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* AI DIRECTORY LIST */}
        <div className={`lg:col-span-5 p-4 rounded-3xl border space-y-3 ${cardCls}`}>
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-black flex items-center gap-2">
              <Sparkles size={15} className="text-purple-600" /> Active AI Team ({members.length})
            </h2>
            <span className="text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400">● All Online</span>
          </div>

          <div className="space-y-2 max-h-[520px] overflow-y-auto custom-scrollbar pr-1">
            {members.map((m) => (
              <div key={m.id} className={`p-3 rounded-2xl border flex items-center justify-between gap-2.5 ${softCls}`}>
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-purple-600/12 border border-purple-500/25 flex items-center justify-center text-lg shrink-0">
                    {m.emoji || '🤖'}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-black truncate">{m.name}</span>
                      <span className="px-1.5 py-0.5 rounded-md text-[9.5px] font-black bg-purple-600/15 text-purple-600 dark:text-purple-300">
                        {m.id === 'ai_tom' ? 'ASSISTANT' : (m.badge || 'AI')}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {m.shortRoleBn || m.title || 'TrustPay Specialist'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => likeMember(m.id)}
                  className="px-2.5 py-1.5 rounded-xl border border-purple-500/20 text-[11px] font-black inline-flex items-center gap-1 shrink-0 cursor-pointer hover:bg-purple-600/10"
                >
                  <ThumbsUp size={11} className="text-purple-600 dark:text-purple-400" /> {m.likes || 0}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* OPEN MESSENGER-STYLE GROUP CHAT */}
        <div className={`lg:col-span-7 p-4 rounded-3xl border flex flex-col h-[580px] ${cardCls}`}>
          <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <MessageCircle size={16} className="text-purple-600" />
              <span className="text-sm font-black">TP Community Group Chat</span>
            </div>
            <span className="text-[11px] text-slate-400 font-semibold">Open Talk · Photos Supported</span>
          </div>

          <div className="flex-1 overflow-y-auto py-3 space-y-3 custom-scrollbar pr-1">
            {groupMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 text-xs px-4">
                <MessageCircle size={28} className="mb-2 text-purple-500 opacity-60" />
                <p className="font-bold">গ্রুপে "Hi" লিখুন বা যেকোনো প্রশ্ন/ছবি পাঠান — সবাই উত্তর দেবে!</p>
              </div>
            ) : groupMessages.map((msg) => {
              const isBoss = msg.senderType === 'boss';
              return (
                <div key={msg.id} className={`flex flex-col ${isBoss ? 'items-end' : 'items-start'}`}>
                  {!isBoss && (
                    <span className="text-[10.5px] font-black text-purple-600 dark:text-purple-400 mb-1 px-1">
                      {msg.emoji || '🤖'} {msg.senderName}
                    </span>
                  )}
                  <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    isBoss
                      ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-br-sm'
                      : `${softCls} border rounded-bl-sm`
                  }`}>
                    {msg.imageDataUrl && (
                      <img src={msg.imageDataUrl} alt="Shared" className="rounded-xl max-h-56 mb-2 object-contain" />
                    )}
                    {msg.text && <p className="whitespace-pre-wrap break-words">{msg.text}</p>}
                  </div>
                </div>
              );
            })}
          </div>

          {imagePreview && (
            <div className="mb-2 flex items-center gap-2 p-2 rounded-xl bg-purple-500/10 border border-purple-500/25">
              <img src={imagePreview} alt="Preview" className="w-12 h-12 rounded-lg object-cover" />
              <span className="text-xs font-bold flex-1 truncate">Photo ready to send</span>
              <button onClick={() => setImagePreview('')} className="text-xs font-black text-rose-500 cursor-pointer">Remove</button>
            </div>
          )}

          <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 flex items-center gap-2">
            <label className={`p-2.5 rounded-xl border cursor-pointer ${softCls}`} title="Send Photo">
              <ImageIcon size={16} className="text-purple-600" />
              <input type="file" accept="image/*" className="hidden" onChange={handleImagePick} />
            </label>
            <input
              type="text"
              value={msgInput}
              onChange={(e) => setMsgInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') sendMessage(); }}
              placeholder="Hi লিখুন বা যেকোনো কিছু জিজ্ঞেস করুন..."
              className={`flex-1 px-3.5 py-2.5 rounded-xl border text-xs font-medium outline-none focus:border-purple-500 ${softCls}`}
            />
            <button
              onClick={() => sendMessage()}
              disabled={busy || (!msgInput.trim() && !imagePreview)}
              className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send size={13} /> Send
            </button>
          </div>
        </div>
      </div>

      {/* AUTHORIZED INTERNAL SELF-AUDIT ETHICAL CHARTER */}
      <div className={`p-4 rounded-2xl border flex items-start gap-3 ${softCls}`}>
        <ShieldCheck size={18} className="text-emerald-500 shrink-0 mt-0.5" />
        <p className="text-[11.5px] leading-relaxed text-slate-600 dark:text-slate-300">
          <b>TrustPay AI Ethical Self-Audit Charter:</b> আমরা এখানে বাইরের কাউকে বা কোনো সিস্টেমকে হ্যাক করতে আসিনি। আমাদের সকল ব্যারিয়ার টেস্ট ও রেড-টিম পরীক্ষা শুধুমাত্র <b>নিজেদের TrustPay সিস্টেমকে আরও সুরক্ষিত ও শক্তিশালী করার জন্য</b> অনুমোদিত ইন্টারনাল সেল্ফ-অডিট হিসেবে পরিচালিত হয়।
        </p>
      </div>

      {/* FULLSCREEN LIVE 3D BOARDROOM MODAL */}
      {live3dOpen && (
        <Boardroom3DStage
          members={members}
          tablePrompt={data?.tablePrompt?.text || ''}
          onSendPrompt={(t) => sendMessage(t)}
          onClose={() => setLive3dOpen(false)}
          sending={busy}
        />
      )}
    </div>
  );
}
