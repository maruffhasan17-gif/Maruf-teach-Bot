import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  Lock,
  ShieldCheck,
  Send,
  RefreshCw,
  Check,
  X,
  Trophy,
  Sparkles,
  BookOpen,
  Hand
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
  const { isDark } = useThemeHook();
  const [vaultUnlocked, setVaultUnlocked] = useState(
    Boolean(window.__tpVaultUnlock && Date.now() < window.__tpVaultUnlock.expiresAt)
  );
  const [checking2fa, setChecking2fa] = useState(true);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [msgInput, setMsgInput] = useState('');
  const [sampleAmount, setSampleAmount] = useState('1000 USDT');
  const [busy, setBusy] = useState('');
  const [toast, setToast] = useState({ msg: '', err: false });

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

  const sendMessage = async (customText) => {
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
      if (!j.success) return showToast(j.error || 'Failed to post', true);
      showToast('💬 Tom ও Community AI-রা রিপ্লাই দিয়েছে এবং আগ্রহীরা হাত (🙋) উঠিয়েছে!');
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
      const r = await fetch(`${apiBase}/api/admin/community/hand-decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-TP-Device-Fp': getAdminDeviceFp() },
        body: JSON.stringify({ memberId, decision, sampleAmount })
      });
      const j = await r.json();
      if (!j.success) return showToast(j.error || 'Action failed', true);
      if (decision === 'accept') {
        const pick = j.tomsHardestPick;
        showToast(
          pick
            ? `🏆 Decode Notepad জমা হয়েছে! Tom's Hardest Pick: ${pick.memberName} (${pick.hardnessScore}/100)!`
            : '✅ Accepted AI submitted unique symbol decode!'
        );
      } else {
        showToast('Skipped for this round.');
      }
      await fetchCommunity(true);
    } catch (e) {
      showToast(e.message, true);
    } finally {
      setBusy('');
    }
  };

  if (checking2fa) {
    return <div className="p-8 text-center text-sm font-bold text-slate-400">Checking Master Google 2FA...</div>;
  }

  if (!vaultUnlocked) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 rounded-3xl border text-center space-y-4 bg-gradient-to-br from-slate-900 via-[#0d1026] to-slate-950 border-purple-500/35 text-white shadow-2xl">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-purple-600/20 border border-purple-500/40 flex items-center justify-center text-purple-300">
          <Lock size={30} />
        </div>
        <h2 className="text-xl font-black">AI Community Locked (Google 2FA Required)</h2>
        <p className="text-xs text-slate-300 leading-relaxed">
          বাম দিকের <b>TrustPay লোগোতে ৫ বার ট্যাপ</b> করে আপনার ৬ সংখ্যার Google Authenticator কোড দিন — সাথে সাথেই <b>Headmaster Tom &amp; 6-AI Community</b> খুলে যাবে!
        </p>
      </div>
    );
  }

  const cardCls = isDark ? 'bg-[#0b1022] border-slate-800/80 text-slate-100' : 'bg-white border-slate-200 text-slate-900';
  const subCardCls = isDark ? 'bg-[#070b18] border-slate-800/70' : 'bg-slate-50 border-slate-200/90';

  const members = data?.members || [];
  const decodes = data?.decodes || [];
  const hardest = data?.tomsHardestPick || null;
  const raisedCount = members.filter((m) => m.hand?.handRaised).length;

  return (
    <div className="space-y-5 pb-10">
      {toast.msg && (
        <div className={`fixed top-5 right-5 z-[1000] px-4 py-3 rounded-2xl text-xs font-black text-white shadow-2xl ${toast.err ? 'bg-rose-600' : 'bg-emerald-600'}`}>
          {toast.msg}
        </div>
      )}

      {/* TOP COMMUNITY HEADER */}
      <div className="rounded-3xl p-5 border border-purple-500/35 bg-gradient-to-r from-indigo-950 via-purple-950/80 to-slate-950 text-white shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <Users size={20} className="text-purple-300" />
              <h1 className="text-lg font-black">TrustPay 6-AI Community &amp; Symbol Decode Lab</h1>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                SHA-256 UNIQUE DB ({data?.totalUniqueDecodesInDb || 0})
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              Headmaster <b>Tom</b> + 5 Multi-Model AIs · কল করলে Tom উত্তর দেবে · আগ্রহী AI-রা 🙋 হাত উঠাবে · আপনি Accept করলেই সবার Decode Notepad-এ কাজ শুরু!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={sampleAmount}
              onChange={(e) => setSampleAmount(e.target.value)}
              placeholder="e.g. 1000 USDT"
              className="w-32 px-3 py-2 rounded-xl bg-black/40 border border-purple-400/30 text-xs font-mono font-bold text-white outline-none"
              title="Sample Send Amount for Symbol Decode"
            />
            <button
              onClick={() => handleHand('all', 'accept')}
              disabled={Boolean(busy)}
              className="px-4 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-emerald-600 to-teal-500 text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-lg"
            >
              <Check size={14} /> {busy === 'hand_all' ? 'Building Decodes...' : `Accept All Hands (${raisedCount}) & Start`}
            </button>
            <button
              onClick={() => fetchCommunity(false)}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title="Refresh Community"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* BOSS MESSAGE / INSTRUCTION INPUT */}
        <div className="mt-4 flex flex-wrap gap-2">
          <input
            type="text"
            value={msgInput}
            onChange={(e) => setMsgInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
            placeholder='বস, Tom বা সব AI-দের উদ্দেশ্যে লিখুন (যেমন: "Tom, আজ সবাই শুধু সিম্বল দিয়ে Send 1000 USDT ডিকোড বানাও!")...'
            className="flex-1 min-w-[240px] px-4 py-2.5 rounded-xl bg-black/45 border border-purple-400/35 text-xs text-white placeholder-slate-400 outline-none"
          />
          <button
            onClick={() => sendMessage()}
            disabled={Boolean(busy)}
            className="px-5 py-2.5 rounded-xl text-xs font-black bg-gradient-to-r from-purple-600 to-pink-600 text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Send size={14} /> {busy === 'msg' ? 'Sending to 6 AIs...' : 'Post to Community'}
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2">
          {[
            'Tom, তুমি কি উপস্থিত আছো? সবাইকে নতুন সিম্বল ডিকোডের নিয়ম বুঝিয়ে দাও!',
            'সবাই শুধু সিম্বল ব্যবহার করে Send 1000 USDT-এর অ্যাসিমেট্রিক ডিকোড বানাও — কারা অংশ নিতে চাও হাত উঠাও!',
            'Tom, সবার Decode Notepad যাচাই করে বলো কার ডিকোড সবচেয়ে হার্ড হয়েছে!'
          ].map((preset, idx) => (
            <button
              key={idx}
              onClick={() => sendMessage(preset)}
              disabled={Boolean(busy)}
              className="text-[11px] px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-purple-100 font-bold cursor-pointer disabled:opacity-40"
            >
              ✨ {preset.slice(0, 44)}...
            </button>
          ))}
        </div>
      </div>

      {/* HEADMASTER TOM'S HARDEST DECODE PICK BANNER */}
      {hardest && (
        <div className="rounded-3xl p-4 border border-amber-400/45 bg-gradient-to-r from-amber-500/15 via-purple-600/15 to-pink-500/15 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 text-xs font-black text-amber-400">
              <Trophy size={16} /> 🏆 Tom&apos;s Hardest Symbol Decode Pick · {hardest.memberEmoji} {hardest.memberName} ({hardest.memberTitle})
            </div>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-400/40">
              Hardness {hardest.hardnessScore}/100 · SHA-256 Unique ✓
            </span>
          </div>
          <div className="p-3 rounded-2xl bg-black/50 border border-amber-400/30 font-mono text-sm font-black text-cyan-300 break-all">
            {hardest.sendPattern}
          </div>
          <div className="mt-2 text-xs text-slate-300">
            <b>অর্থ ({hardest.sampleAmount}):</b> {hardest.meaning}
          </div>
          <div className="mt-1 text-[11px] font-mono text-emerald-400">
            <b>Server Receive Auto-Correct:</b> {hardest.receiveNormalized}
          </div>
        </div>
      )}

      {/* 6 AI MEMBER PROFILE CARDS + LIVE REPLY CARDS + RAISE-HAND ACCEPT CONTROLS */}
      <div>
        <h2 className="text-sm font-black mb-3 flex items-center gap-2">
          <Sparkles size={16} className="text-purple-400" /> 6 Community Members (প্রোফাইলের নিচে সবার লাইভ কথা ও 🙋 হাত উঠানো)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {members.map((m) => {
            const raised = Boolean(m.hand?.handRaised);
            const isTom = m.id === 'ai_tom';
            return (
              <div
                key={m.id}
                className={`rounded-3xl border p-4 flex flex-col justify-between gap-3 ${cardCls} ${isTom ? 'ring-2 ring-purple-500/50' : ''}`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center text-xl shrink-0 border"
                        style={{ backgroundColor: `${m.accent}22`, borderColor: `${m.accent}66` }}
                      >
                        {m.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-black truncate flex items-center gap-1.5">
                          {m.name}
                          <span
                            className="text-[9px] px-2 py-0.5 rounded-full font-black"
                            style={{ backgroundColor: `${m.accent}28`, color: m.accent }}
                          >
                            {m.badge}
                          </span>
                        </div>
                        <div className="text-[10.5px] text-slate-400 truncate">{m.title}</div>
                      </div>
                    </div>
                    {raised && (
                      <span className="px-2 py-1 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-400 border border-amber-400/40 animate-pulse shrink-0">
                        🙋 Hand Up!
                      </span>
                    )}
                  </div>

                  {/* REPLY CARD RIGHT BELOW PROFILE */}
                  <div className={`p-3 rounded-2xl border text-xs leading-relaxed ${subCardCls}`}>
                    {m.latestReply ? (
                      <>
                        <div className="text-[10px] font-bold text-slate-400 mb-1 flex justify-between">
                          <span>💬 Community Reply</span>
                          <span>{new Date(m.latestReply.createdAt).toLocaleTimeString()}</span>
                        </div>
                        <div>{m.latestReply.text}</div>
                      </>
                    ) : (
                      <div className="text-slate-400">{m.specialty}</div>
                    )}
                  </div>
                </div>

                {/* RAISE HAND -> BOSS ACCEPT / SKIP ACTION BAR */}
                <div className="pt-2 border-t border-slate-800/40 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-400 truncate flex items-center gap-1">
                    <Hand size={12} className={raised ? 'text-amber-400' : 'text-slate-500'} />
                    {m.hand?.note || 'Ready'}
                  </span>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      onClick={() => handleHand(m.id, 'accept')}
                      disabled={Boolean(busy)}
                      className="px-2.5 py-1.5 rounded-xl text-[10.5px] font-black bg-emerald-600 hover:bg-emerald-500 text-white inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Check size={12} /> {busy === `hand_${m.id}` ? '...' : 'Accept'}
                    </button>
                    {!isTom && raised && (
                      <button
                        onClick={() => handleHand(m.id, 'skip')}
                        disabled={Boolean(busy)}
                        className="px-2 py-1.5 rounded-xl text-[10.5px] font-black bg-slate-700 hover:bg-slate-600 text-slate-200 cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* UNIQUE DECODE NOTEPADS ("খাতা") — DECODE ON TOP, EXACT MEANING BELOW */}
      <div className={`rounded-3xl border p-5 ${cardCls}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-sm font-black flex items-center gap-2">
            <BookOpen size={16} className="text-cyan-400" /> 📓 Global Unique Decode Notepads (উপরে Symbol Decode · নিচে অর্থ ও Receive অটো-কারেক্ট)
          </h2>
          <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 inline-flex items-center gap-1">
            <ShieldCheck size={12} /> Zero-Duplicate SHA-256 Filter Active
          </span>
        </div>

        {decodes.length === 0 ? (
          <p className="text-xs text-slate-400">
            বস, উপরে কোনো মেসেজ দিন অথবা যেকোনো AI-এর <b>Accept</b> বাটনে ক্লিক করুন — সাথে সাথে ওদের Decode Notepad এখানে ভেসে উঠবে!
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {decodes.map((d) => (
              <div
                key={d.id}
                className={`p-4 rounded-2xl border space-y-2 ${d.isTomsHardestPick ? 'border-amber-400/60 bg-amber-500/5' : subCardCls}`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-black">
                    {d.memberEmoji} {d.memberName}{' '}
                    {d.isTomsHardestPick && (
                      <span className="ml-1 px-2 py-0.5 rounded-full text-[9.5px] bg-amber-500/20 text-amber-400">
                        🏆 Tom&apos;s Hardest
                      </span>
                    )}
                  </span>
                  <span className="font-mono text-[10px] font-black text-emerald-400">
                    Hardness {d.hardnessScore}/100 · Unique ✓
                  </span>
                </div>

                {/* TOP: PURE SYMBOL DECODE */}
                <div className="p-2.5 rounded-xl bg-black/55 border border-cyan-500/30 font-mono text-xs font-black text-cyan-300 break-all select-all">
                  {d.sendPattern}
                </div>

                {/* BOTTOM: EXACT MEANING & SERVER AUTO-CORRECT */}
                <div className="text-xs leading-relaxed">
                  <b className="text-purple-400">অর্থ ({d.sampleAmount}):</b> {d.meaning}
                </div>
                <div className="text-[10.5px] font-mono text-slate-400">
                  <b>Receive Self-Correct:</b> {d.receiveNormalized}
                </div>
                <div className="text-[9.5px] font-mono text-slate-500 flex justify-between">
                  <span>SHA-256: {String(d.canonicalHash || '').slice(0, 14)}...</span>
                  <span>{d.modelUsed}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
