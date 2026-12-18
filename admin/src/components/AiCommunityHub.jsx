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
  Image as ImageIcon,
  Loader2,
  X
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

const SQUIRCLE_THEMES = [
  {
    light: 'bg-emerald-50 border-emerald-200/80 text-emerald-700',
    dark: 'bg-emerald-500/15 border-emerald-400/25 text-emerald-300'
  },
  {
    light: 'bg-amber-50 border-amber-200/80 text-amber-700',
    dark: 'bg-amber-500/15 border-amber-400/25 text-amber-300'
  },
  {
    light: 'bg-gradient-to-br from-[#7C3AED] via-[#A855F7] to-[#D946EF] border-white/25 text-white shadow-[0_8px_18px_-6px_rgba(168,85,247,0.48)]',
    dark: 'bg-gradient-to-br from-[#7C3AED] via-[#A855F7] to-[#D946EF] border-violet-300/25 text-white shadow-[0_8px_18px_-6px_rgba(168,85,247,0.42)]'
  },
  {
    light: 'bg-violet-50 border-violet-200/80 text-violet-700',
    dark: 'bg-violet-500/15 border-violet-400/25 text-violet-300'
  }
];

function LotusWatermark({ isDark }) {
  return (
    <svg
      viewBox="0 0 220 180"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none absolute -right-4 -bottom-4 w-48 h-40 transition-opacity ${
        isDark ? 'opacity-[0.10] text-violet-300' : 'opacity-[0.16] text-violet-400'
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

export default function AiCommunityHub({ useThemeHook, apiBase }) {
  const themeObj = typeof useThemeHook === 'function' ? useThemeHook() : { theme: 'light' };
  const isDark = themeObj.isDark ?? themeObj.theme === 'dark';

  const [data, setData] = useState(null);
  const [groupMessages, setGroupMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msgInput, setMsgInput] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [likingId, setLikingId] = useState('');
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
    if (likingId === memberId) return;
    setLikingId(memberId);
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
    } catch (_) {
    } finally {
      setLikingId('');
    }
  };

  const handleImagePick = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setImagePreview(String(reader.result || ''));
    reader.readAsDataURL(f);
  };

  const members = Array.isArray(data?.members) ? data.members : [];

  const podCls = isDark
    ? 'bg-[#111022]/95 border border-violet-500/20 text-violet-50 shadow-[0_16px_40px_-14px_rgba(0,0,0,0.55)]'
    : 'bg-white border border-violet-200/70 text-[#1E1B4B] shadow-[0_14px_36px_-14px_rgba(109,40,217,0.14)]';

  const softPodCls = isDark
    ? 'bg-[#171530]/85 border border-violet-500/15 text-violet-100'
    : 'bg-[#FAF8FF] border border-violet-200/65 text-[#1E1B4B]';

  const headingCls = isDark ? 'text-white' : 'text-[#1E1B4B]';
  const mutedCls = isDark ? 'text-violet-200/65' : 'text-[#64618A]';

  return (
    <div className="space-y-5 pb-8">
      {toast && (
        <div
          className={`fixed bottom-20 lg:bottom-6 right-5 z-50 inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-extrabold text-white shadow-[0_14px_32px_-8px_rgba(124,58,237,0.55)] bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#D946EF]`}
        >
          <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" />
          {toast}
        </div>
      )}

      {/* TOP BOTANICAL PEARL HERO POD WITH SIGNATURE "LIVE 3D" VIOLET-MAGENTA PILL CTA */}
      <div className={`relative overflow-hidden p-5 sm:p-6 rounded-[28px] transition-colors ${podCls}`}>
        <LotusWatermark isDark={isDark} />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            {/* Floating Greeting & Connected Capsules */}
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-[11px] font-extrabold tracking-wide border ${
                  isDark
                    ? 'bg-[#1A1736] border-violet-400/25 text-violet-300'
                    : 'bg-white border-violet-200/80 text-violet-700 shadow-[0_6px_18px_-8px_rgba(109,40,217,0.22)]'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.7)]" />
                <Users size={12} /> TP Community · Open AI Team
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold border ${
                  isDark
                    ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                    : 'bg-emerald-50 border-emerald-200/90 text-emerald-700'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Connected · {members.length} Active
              </span>
            </div>

            <div>
              <h1 className={`text-xl md:text-2xl font-black tracking-tight ${headingCls}`}>
                AI Team Directory &amp; Live 3D
              </h1>
              <p className={`text-xs mt-1 max-w-2xl leading-relaxed ${mutedCls}`}>
                কোনো সীমাবদ্ধতা নেই — সব AI সদস্যের তালিকা, ওপেন গ্রুপ চ্যাট ও লাইভ ৩ডি বোর্ডরুম।
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setLive3dOpen(true)}
              className="group pl-2 pr-5 py-2 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#D946EF] hover:brightness-105 active:scale-[0.98] text-white text-xs font-black inline-flex items-center gap-2.5 shadow-[0_12px_28px_-8px_rgba(168,85,247,0.58)] transition-all cursor-pointer"
            >
              <span className="w-7 h-7 rounded-full bg-white/20 border border-white/35 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Video size={14} />
              </span>
              <span className="tracking-wide">Live 3D</span>
            </button>

            <button
              onClick={() => fetchAll(false)}
              disabled={loading}
              className={`w-11 h-11 rounded-full border inline-flex items-center justify-center transition-all cursor-pointer disabled:opacity-60 ${
                isDark
                  ? 'bg-[#191732] border-violet-500/25 text-violet-200 hover:bg-violet-500/15'
                  : 'bg-white border-violet-200/80 text-[#1E1B4B] shadow-[0_8px_20px_-8px_rgba(109,40,217,0.22)] hover:bg-violet-50'
              }`}
              aria-label="Refresh"
              title="Refresh Community"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin text-violet-500' : ''} />
            </button>
          </div>
        </div>
      </div>

      {/* TWO-COLUMN BOTANICAL PEARL LAYOUT: LEFT = AI DIRECTORY, RIGHT = OPEN GROUP CHAT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* AI DIRECTORY LIST POD */}
        <div className={`lg:col-span-5 p-5 rounded-[28px] space-y-4 ${podCls}`}>
          <div className="flex items-center justify-between gap-2">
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
                  Active AI Team ({members.length})
                </h2>
                <p className={`text-[11px] font-medium ${mutedCls}`}>Tap thumbs-up to boost morale</p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold border ${
                isDark
                  ? 'bg-emerald-500/15 border-emerald-400/25 text-emerald-300'
                  : 'bg-emerald-50 border-emerald-200/90 text-emerald-700'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> All Online
            </span>
          </div>

          <div className="space-y-2.5 max-h-[520px] overflow-y-auto custom-scrollbar pr-1">
            {members.length === 0 && loading ? (
              <div className={`py-14 rounded-[22px] border flex flex-col items-center justify-center gap-2 text-xs font-bold ${softPodCls}`}>
                <Loader2 size={20} className="animate-spin text-violet-500" />
                <span className={mutedCls}>Loading AI Team...</span>
              </div>
            ) : (
              members.map((m, idx) => {
                const sq = SQUIRCLE_THEMES[idx % SQUIRCLE_THEMES.length];
                const isLiking = likingId === m.id;
                return (
                  <div
                    key={m.id}
                    className={`p-3 rounded-[20px] border flex items-center justify-between gap-2.5 transition-all ${softPodCls} ${
                      isDark ? 'hover:border-violet-400/35' : 'hover:border-violet-300/90 hover:bg-white hover:shadow-[0_8px_22px_-12px_rgba(109,40,217,0.2)]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-[16px] border flex items-center justify-center text-lg shrink-0 ${
                          isDark ? sq.dark : sq.light
                        }`}
                      >
                        {m.emoji || '🤖'}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-xs font-black truncate ${headingCls}`}>{m.name}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9.5px] font-black tracking-wide shrink-0 ${
                              isDark
                                ? 'bg-violet-500/20 text-violet-200 border border-violet-400/25'
                                : 'bg-violet-100/80 text-violet-700 border border-violet-200/80'
                            }`}
                          >
                            {m.id === 'ai_tom' ? 'ASSISTANT' : (m.badge || 'AI')}
                          </span>
                        </div>
                        <p className={`text-[11px] truncate mt-0.5 ${mutedCls}`}>
                          {m.shortRoleBn || m.title || 'TrustPay Specialist'}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => likeMember(m.id)}
                      disabled={isLiking}
                      className={`px-3 py-1.5 rounded-full border text-[11px] font-black inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-all active:scale-95 disabled:opacity-60 ${
                        isDark
                          ? 'bg-[#111022] border-violet-400/25 text-violet-200 hover:bg-violet-500/20'
                          : 'bg-white border-violet-200/80 text-violet-700 hover:bg-violet-50 shadow-[0_4px_12px_-6px_rgba(109,40,217,0.2)]'
                      }`}
                    >
                      {isLiking ? (
                        <Loader2 size={11} className="animate-spin text-violet-500" />
                      ) : (
                        <ThumbsUp size={11} className={isDark ? 'text-violet-300' : 'text-violet-600'} />
                      )}
                      {m.likes || 0}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* OPEN MESSENGER-STYLE GROUP CHAT POD */}
        <div className={`lg:col-span-7 p-5 rounded-[28px] flex flex-col h-[596px] ${podCls}`}>
          <div
            className={`flex items-center justify-between gap-2 pb-3.5 border-b ${
              isDark ? 'border-violet-500/15' : 'border-violet-100'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[15px] bg-gradient-to-br from-[#7C3AED] via-[#A855F7] to-[#D946EF] text-white flex items-center justify-center shadow-[0_8px_18px_-6px_rgba(168,85,247,0.48)] shrink-0">
                <MessageCircle size={18} />
              </div>
              <div>
                <span className={`text-sm font-black block leading-tight ${headingCls}`}>
                  TP Community Group Chat
                </span>
                <span className={`text-[11px] font-medium ${mutedCls}`}>
                  Live Open Feed &amp; Boardroom Sync
                </span>
              </div>
            </div>
            <span
              className={`hidden sm:inline-flex items-center px-3 py-1 rounded-full text-[10.5px] font-extrabold border ${
                isDark
                  ? 'bg-[#171530] border-violet-500/20 text-violet-300'
                  : 'bg-violet-50/80 border-violet-200/70 text-violet-700'
              }`}
            >
              Open Talk · Photos Supported
            </span>
          </div>

          {/* Messages Feed Surface */}
          <div
            className={`flex-1 overflow-y-auto my-3 p-3.5 rounded-[22px] border space-y-3 custom-scrollbar ${
              isDark
                ? 'bg-[#0B0A1A]/75 border-violet-500/15'
                : 'bg-[#FAF8FF]/90 border-violet-100/90'
            }`}
          >
            {groupMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <div
                  className={`w-14 h-14 rounded-[20px] border flex items-center justify-center mb-3 ${
                    isDark
                      ? 'bg-violet-500/15 border-violet-400/25 text-violet-300'
                      : 'bg-white border-violet-200/80 text-violet-600 shadow-[0_10px_24px_-10px_rgba(109,40,217,0.2)]'
                  }`}
                >
                  <MessageCircle size={24} />
                </div>
                <p className={`text-xs font-extrabold ${headingCls}`}>
                  গ্রুপে &quot;Hi&quot; লিখুন বা যেকোনো প্রশ্ন/ছবি পাঠান — সবাই উত্তর দেবে!
                </p>
                <p className={`text-[11px] mt-1 ${mutedCls}`}>
                  Messages sync directly with the AI Team &amp; Live 3D Boardroom
                </p>
              </div>
            ) : (
              groupMessages.map((msg) => {
                const isBoss = msg.senderType === 'boss';
                return (
                  <div key={msg.id} className={`flex flex-col ${isBoss ? 'items-end' : 'items-start'}`}>
                    {!isBoss && (
                      <span
                        className={`text-[10.5px] font-extrabold mb-1 px-1.5 inline-flex items-center gap-1 ${
                          isDark ? 'text-violet-300' : 'text-violet-700'
                        }`}
                      >
                        <span>{msg.emoji || '🤖'}</span>
                        <span>{msg.senderName}</span>
                      </span>
                    )}
                    <div
                      className={`max-w-[85%] rounded-[20px] px-4 py-2.5 text-xs leading-relaxed ${
                        isBoss
                          ? 'bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#C026D3] text-white rounded-br-md shadow-[0_10px_22px_-10px_rgba(147,51,234,0.55)]'
                          : isDark
                            ? 'bg-[#171530] border border-violet-500/20 text-violet-50 rounded-bl-md'
                            : 'bg-white border border-violet-200/75 text-[#1E1B4B] rounded-bl-md shadow-[0_6px_18px_-10px_rgba(109,40,217,0.16)]'
                      }`}
                    >
                      {msg.imageDataUrl && (
                        <img
                          src={msg.imageDataUrl}
                          alt="Shared"
                          className="rounded-2xl max-h-56 mb-2 object-contain border border-white/20"
                        />
                      )}
                      {msg.text && <p className="whitespace-pre-wrap break-words font-medium">{msg.text}</p>}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {imagePreview && (
            <div
              className={`mb-2.5 flex items-center gap-3 p-2.5 rounded-2xl border ${
                isDark
                  ? 'bg-violet-500/12 border-violet-400/30 text-violet-100'
                  : 'bg-violet-50 border-violet-200/90 text-[#1E1B4B]'
              }`}
            >
              <img src={imagePreview} alt="Preview" className="w-12 h-12 rounded-xl object-cover border border-violet-300/40" />
              <div className="flex-1 min-w-0">
                <span className="text-xs font-extrabold block truncate">Photo ready to send</span>
                <span className={`text-[10.5px] ${mutedCls}`}>Will be attached to your group message</span>
              </div>
              <button
                onClick={() => setImagePreview('')}
                className={`px-3 py-1.5 rounded-full text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  isDark
                    ? 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
                    : 'bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100'
                }`}
              >
                <X size={12} /> Remove
              </button>
            </div>
          )}

          {/* Composer Bar */}
          <div className="pt-1 flex items-center gap-2">
            <label
              className={`w-11 h-11 rounded-[16px] border flex items-center justify-center shrink-0 cursor-pointer transition-all ${
                isDark
                  ? 'bg-violet-500/15 border-violet-400/25 text-violet-300 hover:bg-violet-500/25'
                  : 'bg-violet-50 border-violet-200/80 text-violet-600 hover:bg-violet-100/80'
              }`}
              title="Send Photo"
            >
              <ImageIcon size={18} />
              <input type="file" accept="image/*" className="hidden" onChange={handleImagePick} />
            </label>

            <input
              type="text"
              value={msgInput}
              onChange={(e) => setMsgInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') sendMessage();
              }}
              placeholder="Hi লিখুন বা যেকোনো কিছু জিজ্ঞেস করুন..."
              className={`flex-1 px-4 py-2.5 rounded-full border text-xs font-medium outline-none transition-all ${
                isDark
                  ? 'bg-[#171530] border-violet-500/20 text-white placeholder:text-violet-300/45 focus:border-violet-400'
                  : 'bg-[#FAF8FF] border-violet-200/80 text-[#1E1B4B] placeholder:text-[#8A85AD] focus:bg-white focus:border-violet-400 focus:ring-2 focus:ring-violet-200/60'
              }`}
            />

            <button
              onClick={() => sendMessage()}
              disabled={busy || (!msgInput.trim() && !imagePreview)}
              className="pl-2 pr-4 py-2 rounded-full bg-gradient-to-r from-[#059669] via-[#0D9488] to-[#10B981] hover:brightness-105 active:scale-[0.98] text-white text-xs font-black inline-flex items-center gap-2 shadow-[0_10px_22px_-8px_rgba(16,185,129,0.52)] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            >
              <span className="w-6 h-6 rounded-full bg-white/20 border border-white/30 flex items-center justify-center shrink-0">
                {busy ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
              </span>
              <span>{busy ? 'Sending...' : 'Send'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* AUTHORIZED INTERNAL SELF-AUDIT ETHICAL CHARTER PEARL POD */}
      <div className={`p-4 sm:p-5 rounded-[28px] flex items-start gap-3.5 ${podCls}`}>
        <div
          className={`w-10 h-10 rounded-[15px] border flex items-center justify-center shrink-0 ${
            isDark
              ? 'bg-emerald-500/15 border-emerald-400/25 text-emerald-300'
              : 'bg-emerald-50 border-emerald-200/80 text-emerald-600'
          }`}
        >
          <ShieldCheck size={20} />
        </div>
        <p className={`text-[12px] leading-relaxed ${mutedCls}`}>
          <b className={headingCls}>TrustPay AI Ethical Self-Audit Charter:</b> আমরা এখানে বাইরের কাউকে বা কোনো সিস্টেমকে হ্যাক করতে আসিনি। আমাদের সকল ব্যারিয়ার টেস্ট ও রেড-টিম পরীক্ষা শুধুমাত্র{' '}
          <b className={isDark ? 'text-emerald-300' : 'text-emerald-700'}>
            নিজেদের TrustPay সিস্টেমকে আরও সুরক্ষিত ও শক্তিশালী করার জন্য
          </b>{' '}
          অনুমোদিত ইন্টারনাল সেল্ফ-অডিট হিসেবে পরিচালিত হয়।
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
