import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, X, Send, MessageCircle, Loader2 } from 'lucide-react';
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

const QUICK_CHIPS = [
  'ব্যালেন্স দেখাও',
  'আড্ডা দিই',
  'হেল্প লাগবে'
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
  }, [chats, open, sending]);

  const sendBuddyMsg = async (overrideText) => {
    const raw = typeof overrideText === 'string' ? overrideText : input;
    const txt = raw.trim();
    if (!txt || sending) return;
    if (typeof overrideText !== 'string') setInput('');
    const historySnapshot = chats.slice(-8).map((c) => ({ from: c.from, text: c.text }));
    setChats((prev) => [...prev, { id: 'u_' + Date.now(), from: 'boss', text: txt }]);
    setSending(true);
    try {
      const r = await fetch(`${apiBase}/api/admin/tom-buddy-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: txt, history: historySnapshot, currentPath: location.pathname })
      });
      const j = await r.json();
      setChats((prev) => [
        ...prev,
        {
          id: 'a_' + Date.now(),
          from: 'ai',
          name: 'Tom',
          text: j?.reply || 'বস, কানেকশনটা একটু ধীর লাগছে — আরেকবার বলুন তো!'
        }
      ]);
    } catch (_) {
      setChats((prev) => [
        ...prev,
        { id: 'a_' + Date.now(), from: 'ai', name: 'Tom', text: 'বস, নেটওয়ার্কের কারণে উত্তর আনতে পারিনি — একটু পর আবার বলুন!' }
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed right-4 bottom-20 lg:bottom-16 z-40 flex flex-col items-end gap-2.5 pointer-events-none">
      {/* FLOATING MINI CHAT POPOVER (BOTANICAL PEARL-GLASS) */}
      {open && (
        <div className={`pointer-events-auto tp-modal-in w-[328px] sm:w-[350px] rounded-[26px] border overflow-hidden backdrop-blur-md flex flex-col ${
          isDark
            ? 'bg-[#111022]/95 border-violet-500/25 text-white shadow-[0_22px_50px_-16px_rgba(0,0,0,0.75)]'
            : 'bg-white/95 border-violet-200/80 text-[#1E1B4B] shadow-[0_18px_44px_-14px_rgba(109,40,217,0.24)]'
        }`}>
          {/* Header */}
          <div className={`px-4 py-3.5 border-b flex items-center justify-between gap-2 ${
            isDark
              ? 'bg-gradient-to-r from-[#171430] via-[#111022] to-[#1A1332] border-violet-500/20'
              : 'bg-gradient-to-r from-[#FAF8FF] via-white to-[#F5F1FF] border-violet-100/90'
          }`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative shrink-0">
                <div className="w-9 h-9 rounded-[14px] bg-gradient-to-br from-[#7C3AED] via-[#9333EA] to-[#D946EF] text-white flex items-center justify-center shadow-[0_8px_18px_-6px_rgba(147,51,234,0.55)]">
                  <Sparkles size={15} />
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#111022]" />
              </div>
              <div className="min-w-0">
                <div className={`text-xs font-black tracking-tight leading-tight truncate ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
                  Tom · AI Buddy
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span className={`text-[10px] font-extrabold ${isDark ? 'text-emerald-300' : 'text-emerald-600'}`}>
                    Online · Boss Assistant
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className={`w-7.5 h-7.5 rounded-full border flex items-center justify-center transition cursor-pointer shrink-0 ${
                isDark
                  ? 'bg-[#1A1733] border-violet-500/25 text-slate-300 hover:text-white'
                  : 'bg-white border-violet-200/80 text-[#5B587E] hover:text-[#1E1B4B] hover:bg-violet-50'
              }`}
              title="Close"
            >
              <X size={14} />
            </button>
          </div>

          {/* Chat Feed */}
          <div ref={feedRef} className={`h-64 overflow-y-auto p-3.5 space-y-2.5 custom-scrollbar ${
            isDark ? 'bg-[#0B0A18]/45' : 'bg-[#FCFBFF]'
          }`}>
            {chats.map((c) => (
              <div key={c.id} className={`flex flex-col tp-tab-in ${c.from === 'boss' ? 'items-end' : 'items-start'}`}>
                {c.from !== 'boss' && (
                  <span className={`text-[10px] font-extrabold mb-1 px-1.5 ${isDark ? 'text-violet-300' : 'text-[#7C3AED]'}`}>
                    {c.name}
                  </span>
                )}
                <div className={`max-w-[85%] px-3.5 py-2.5 rounded-[18px] text-xs font-medium leading-relaxed ${
                  c.from === 'boss'
                    ? 'bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#C026D3] text-white rounded-br-[5px] shadow-[0_8px_18px_-8px_rgba(147,51,234,0.55)]'
                    : isDark
                      ? 'bg-[#171530] border border-violet-500/20 text-violet-50 rounded-bl-[5px]'
                      : 'bg-white border border-violet-100/90 text-[#1E1B4B] rounded-bl-[5px] shadow-[0_4px_14px_-8px_rgba(109,40,217,0.16)]'
                }`}>
                  {c.text}
                </div>
              </div>
            ))}
            {sending && (
              <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-bold tp-tab-in ${
                isDark
                  ? 'bg-violet-500/12 border-violet-500/25 text-violet-300'
                  : 'bg-violet-50 border-violet-200/80 text-[#7C3AED]'
              }`}>
                <Loader2 size={12} className="animate-spin" />
                <span>Tom is typing...</span>
              </div>
            )}
          </div>

          {/* Quick-Chat Starter Chips (Single-Line Whitespace-Nowrap) */}
          <div className={`px-3 pt-2.5 pb-1.5 border-t flex items-center gap-1.5 overflow-x-auto custom-scrollbar ${
            isDark ? 'bg-[#111022]/90 border-violet-500/15' : 'bg-white border-violet-100/90'
          }`}>
            {QUICK_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={sending}
                onClick={() => sendBuddyMsg(chip)}
                className={`whitespace-nowrap shrink-0 px-3 py-1 rounded-full text-[11px] font-extrabold border transition-all active:scale-[0.97] cursor-pointer disabled:opacity-50 ${
                  isDark
                    ? 'bg-[#181632] border-violet-500/25 text-violet-200 hover:bg-violet-500/20 hover:border-violet-400/50'
                    : 'bg-[#FAF9FF] border-violet-200/80 text-[#1E1B4B] hover:bg-violet-50 hover:border-violet-300 hover:text-[#7C3AED]'
                }`}
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Input Bar + Emerald/Violet Send Pill */}
          <div className={`px-3 pb-3 pt-1.5 flex items-center gap-2 ${
            isDark ? 'bg-[#111022]/90' : 'bg-white'
          }`}>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') sendBuddyMsg(); }}
              placeholder="বস, কিছু বলুন..."
              className={`flex-1 h-9.5 px-3.5 rounded-full border text-xs font-medium outline-none transition ${
                isDark
                  ? 'bg-[#0B0A18]/90 border-violet-500/25 text-white placeholder:text-slate-500 focus:border-violet-400 focus:ring-2 focus:ring-violet-500/20'
                  : 'bg-[#FAF9FF] border-violet-200/80 text-[#1E1B4B] placeholder:text-slate-400 focus:border-violet-500 focus:bg-white focus:ring-2 focus:ring-violet-500/15'
              }`}
            />
            <button
              type="button"
              onClick={() => sendBuddyMsg()}
              disabled={sending || !input.trim()}
              className="w-9.5 h-9.5 rounded-full bg-gradient-to-r from-[#059669] via-[#00A87E] to-[#00C896] hover:brightness-105 text-white flex items-center justify-center shadow-[0_8px_18px_-6px_rgba(5,150,105,0.55)] active:scale-95 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
              title="Send"
            >
              {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            </button>
          </div>
        </div>
      )}

      {/* PROACTIVE SPEECH BUBBLE ("বস, কী খুঁজছেন?") */}
      {!open && bubbleVisible && bubbleText && (
        <div
          onClick={() => { setBubbleVisible(false); setOpen(true); }}
          className={`pointer-events-auto tp-modal-in max-w-[272px] px-4 py-3 rounded-[22px] rounded-br-[6px] border backdrop-blur-md text-xs font-bold leading-snug cursor-pointer flex items-start gap-2.5 transition hover:scale-[1.01] ${
            isDark
              ? 'bg-[#111022]/95 border-violet-500/30 text-violet-50 shadow-[0_14px_32px_-12px_rgba(0,0,0,0.7)]'
              : 'bg-white/95 border-violet-200/80 text-[#1E1B4B] shadow-[0_12px_28px_-10px_rgba(109,40,217,0.22)]'
          }`}
        >
          <span className={`w-6 h-6 rounded-[10px] border flex items-center justify-center shrink-0 mt-0.5 ${
            isDark
              ? 'bg-violet-500/15 border-violet-500/30 text-violet-300'
              : 'bg-violet-50 border-violet-200/80 text-[#7C3AED]'
          }`}>
            <Sparkles size={12} />
          </span>
          <span className="flex-1">{bubbleText}</span>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setBubbleVisible(false); }}
            className={`p-0.5 rounded-full transition shrink-0 cursor-pointer ${
              isDark ? 'text-slate-400 hover:text-white' : 'text-slate-400 hover:text-[#1E1B4B]'
            }`}
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* FLOATING ROYAL VIOLET-MAGENTA ORB BUTTON WITH PULSE HALO & CIRCULAR ICON RING */}
      <div className="relative pointer-events-auto tp-float">
        {!open && (
          <span className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#7C3AED] to-[#D946EF] opacity-35 animate-ping pointer-events-none" />
        )}
        <button
          type="button"
          onClick={() => { setBubbleVisible(false); setOpen((v) => !v); }}
          className="relative w-12 h-12 rounded-full bg-gradient-to-tr from-[#7C3AED] via-[#9333EA] to-[#D946EF] text-white shadow-[0_12px_28px_-6px_rgba(147,51,234,0.62)] border border-white/25 flex items-center justify-center cursor-pointer hover:scale-105 active:scale-95 transition-transform"
          title="Chat with Tom AI"
        >
          <span className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
            {open ? <X size={16} /> : <MessageCircle size={16} />}
          </span>
          {!open && (
            <span className="absolute top-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-white dark:ring-[#111022]" />
          )}
        </button>
      </div>
    </div>
  );
}
