import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, X, Send, MessageCircle } from 'lucide-react';
import { useLocation } from 'react-router-dom';

const PAGE_PROMPTS = {
  '/': [
    'বস, কী খুঁজছেন? আজকের GRAM আর USDT ব্যালেন্স একদম সামনেই আছে!',
    'বস, একটু আড্ডা দেবেন নাকি অর্ডার চেক করবেন? আমি এখানেই আছি!'
  ],
  '/bot-wallet': [
    'বস, ট্রেজারি ভল্ট চেক করছেন? ডিপোজিট বা উইথড্র নিয়ে কিছু লাগলে বলুন!',
    'সব ফান্ড একদম সেফ আছে বস — কোনো সাহায্য লাগলে ট্যাপ করুন!'
  ],
  '/treasury-deposit': [
    'বস, শুধু TON আর BEP-20 ক্লিন করে রেখেছি — একদম ঝামেলামুক্ত!',
    'ডিপোজিট অ্যাড্রেস কপি করতে কোনো সমস্যা হলে আমাকে বলুন বস!'
  ],
  '/community': [
    'বস, লাইভ ৩ডি বোর্ডরুমে যাবেন নাকি গ্রুপে আড্ডা দেবেন?'
  ]
};

const GENERAL_CHATS = [
  'বস, কী খুঁজছেন? আমাকে বলুন, এক সেকেন্ডে বের করে দিচ্ছি!',
  'হাই বস! কাজ করতে করতে ক্লান্ত? চলুন ২ মিনিট আড্ডা দিই 😄',
  'বস মারুফ, সিস্টেম আর ৫-লেয়ার ব্যারিয়ার ১০০% স্মুথ চলছে!'
];

export default function FloatingAiBuddy({ apiBase, isDark }) {
  const location = useLocation();
  const [bubbleText, setBubbleText] = useState('');
  const [bubbleVisible, setBubbleVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [chats, setChats] = useState([
    { id: 'w1', from: 'ai', name: 'Tom AI', text: 'হাই বস মারুফ! 👋 কী খুঁজছেন বা কী নিয়ে আড্ডা দেবেন বলুন?' }
  ]);
  const feedRef = useRef(null);

  // Friendly periodic floating prompt tailored to the current page
  useEffect(() => {
    if (open) { setBubbleVisible(false); return; }
    const pool = PAGE_PROMPTS[location.pathname] || GENERAL_CHATS;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const showT = setTimeout(() => {
      setBubbleText(pick);
      setBubbleVisible(true);
    }, 3200);
    const hideT = setTimeout(() => setBubbleVisible(false), 12000);
    return () => { clearTimeout(showT); clearTimeout(hideT); };
  }, [location.pathname, open]);

  useEffect(() => {
    if (open && feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [chats, open]);

  const sendBuddyMsg = async () => {
    const txt = input.trim();
    if (!txt || sending) return;
    setInput('');
    setChats((prev) => [...prev, { id: 'u_' + Date.now(), from: 'boss', text: txt }]);
    setSending(true);
    try {
      const r = await fetch(`${apiBase}/api/admin/community/group-send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: txt })
      });
      const j = await r.json();
      const firstReply = j?.aiReplies?.[0];
      setChats((prev) => [
        ...prev,
        {
          id: 'a_' + Date.now(),
          from: 'ai',
          name: firstReply?.senderName || 'Tom AI',
          text: firstReply?.text || 'জি বস! আমি আপনার কথাটা বুঝেছি — বলুন আর কী করতে পারি?'
        }
      ]);
    } catch (_) {
      setChats((prev) => [
        ...prev,
        { id: 'a_' + Date.now(), from: 'ai', name: 'Tom AI', text: 'বস, আমি আছি! বলুন কী খুঁজছেন বা কী নিয়ে কথা বলব?' }
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed right-4 bottom-20 lg:bottom-16 z-40 flex flex-col items-end gap-2.5 pointer-events-none">
      {/* FLOATING MINI CHAT DRAWER */}
      {open && (
        <div className={`pointer-events-auto tp-modal-in w-[320px] sm:w-[340px] rounded-2xl border overflow-hidden shadow-2xl flex flex-col ${
          isDark ? 'bg-[#0e111d] border-white/10 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
        }`}>
          <div className="px-4 py-3 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-purple-600 to-indigo-500 text-white flex items-center justify-center">
                <Sparkles size={14} />
              </div>
              <div>
                <div className="text-xs font-black leading-tight">Tom · AI Buddy</div>
                <div className="text-[10px] text-emerald-500 font-bold">● Online · Boss Assistant</div>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer">
              <X size={15} />
            </button>
          </div>

          <div ref={feedRef} className="h-64 overflow-y-auto p-3 space-y-2.5 custom-scrollbar">
            {chats.map((c) => (
              <div key={c.id} className={`flex flex-col ${c.from === 'boss' ? 'items-end' : 'items-start'}`}>
                {c.from !== 'boss' && <span className="text-[10px] font-extrabold text-purple-600 dark:text-purple-400 mb-0.5 px-1">{c.name}</span>}
                <div className={`max-w-[85%] px-3 py-2 rounded-2xl text-xs leading-relaxed ${
                  c.from === 'boss'
                    ? 'bg-purple-600 text-white rounded-br-sm'
                    : isDark ? 'bg-white/[0.06] text-slate-100 rounded-bl-sm' : 'bg-slate-100 text-slate-800 rounded-bl-sm'
                }`}>
                  {c.text}
                </div>
              </div>
            ))}
            {sending && <div className="text-[11px] text-purple-500 font-bold px-1">Tom is typing...</div>}
          </div>

          <div className="p-2.5 border-t border-slate-200/80 dark:border-white/10 flex items-center gap-1.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') sendBuddyMsg(); }}
              placeholder="বস, কিছু বলুন..."
              className={`flex-1 px-3 py-2 rounded-xl border text-xs outline-none ${
                isDark ? 'bg-[#080a12] border-white/10 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
            <button
              onClick={sendBuddyMsg}
              disabled={sending || !input.trim()}
              className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center cursor-pointer disabled:opacity-40"
            >
              <Send size={13} />
            </button>
          </div>
        </div>
      )}

      {/* PROACTIVE SPEECH BUBBLE ("বস, কী খুঁজছেন?") */}
      {!open && bubbleVisible && bubbleText && (
        <div
          onClick={() => { setBubbleVisible(false); setOpen(true); }}
          className={`pointer-events-auto tp-modal-in max-w-[260px] px-3.5 py-2.5 rounded-2xl rounded-br-sm border text-xs font-semibold leading-snug shadow-lg cursor-pointer flex items-start gap-2 ${
            isDark ? 'bg-[#121629] border-purple-500/35 text-slate-100' : 'bg-white border-purple-200 text-slate-800'
          }`}
        >
          <span className="flex-1">{bubbleText}</span>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setBubbleVisible(false); }}
            className="text-slate-400 hover:text-slate-600 shrink-0"
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* SLEEK FLOATING AI ORB BUTTON */}
      <button
        type="button"
        onClick={() => { setBubbleVisible(false); setOpen((v) => !v); }}
        className="pointer-events-auto tp-float w-11 h-11 rounded-full bg-gradient-to-tr from-purple-600 to-indigo-500 text-white shadow-lg shadow-purple-600/35 flex items-center justify-center cursor-pointer hover:scale-105 active:scale-95 transition-transform"
        title="Chat with Tom AI"
      >
        {open ? <X size={18} /> : <MessageCircle size={18} />}
      </button>
    </div>
  );
}
