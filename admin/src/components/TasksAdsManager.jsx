import React, { useState, useEffect, useCallback } from 'react';
import {
  Gift,
  Send,
  Users,
  Zap,
  Globe,
  Sparkles,
  PlusCircle,
  RefreshCw,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Trash2,
  Edit3,
  PlayCircle,
  ShieldCheck,
  AlertTriangle,
  Save,
  Check,
  Loader2
} from 'lucide-react';

const TASK_TYPES = [
  { id: 'channel', label: 'Channel', labelBn: 'চ্যানেল', Icon: Send, color: 'sky', needsJoin: true },
  { id: 'group', label: 'Group', labelBn: 'গ্রুপ', Icon: Users, color: 'indigo', needsJoin: true },
  { id: 'bot', label: 'Bot', labelBn: 'বট', Icon: Zap, color: 'violet', needsJoin: false },
  { id: 'website', label: 'Website', labelBn: 'ওয়েবসাইট', Icon: Globe, color: 'amber', needsJoin: false },
  { id: 'app', label: 'App', labelBn: 'অ্যাপ', Icon: Sparkles, color: 'fuchsia', needsJoin: false }
];

function autoExtractHandle(url) {
  const m = String(url || '').trim().match(/(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([a-zA-Z0-9_]{4,})(?:\/|\?|$)/i);
  if (m && m[1] && !m[1].startsWith('+') && m[1].toLowerCase() !== 'joinchat') {
    return `@${m[1]}`;
  }
  return '';
}

export default function TasksAdsManager({ useThemeHook, apiBase }) {
  const { theme } = useThemeHook();
  const isDark = theme === 'dark';

  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('all');

  // AdsGram Settings State
  const [adsBlockId, setAdsBlockId] = useState('');
  const [adsRewardBdt, setAdsRewardBdt] = useState('0.25');
  const [adsDailyLimit, setAdsDailyLimit] = useState('5');
  const [totalAdsWatched, setTotalAdsWatched] = useState(0);
  const [savingAds, setSavingAds] = useState(false);
  const [adsNotice, setAdsNotice] = useState(null);

  // Task Form State
  const [editingId, setEditingId] = useState(null);
  const [taskType, setTaskType] = useState('channel');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [url, setUrl] = useState('');
  const [chatId, setChatId] = useState('');
  const [rewardBdt, setRewardBdt] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [formNotice, setFormNotice] = useState(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/admin/tasks?_t=${Date.now()}`);
      const data = await res.json();
      if (data?.success) {
        setTasks(Array.isArray(data.tasks) ? data.tasks : []);
        if (data.adsgram) {
          setAdsBlockId(data.adsgram.adsgramBlockId || '');
          setAdsRewardBdt(String(data.adsgram.adsgramRewardBdt ?? 0.25));
          setAdsDailyLimit(String(data.adsgram.adsgramDailyLimit ?? 5));
          setTotalAdsWatched(Number(data.adsgram.totalGlobalAdsWatched || 0));
        }
      }
    } catch (e) {
      console.error('Failed to load admin tasks:', e);
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleSaveAdsgram = async (e) => {
    e.preventDefault();
    setSavingAds(true);
    setAdsNotice(null);
    try {
      const res = await fetch(`${apiBase}/api/admin/adsgram-config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adsgramBlockId: adsBlockId.trim(),
          adsgramRewardBdt: parseFloat(adsRewardBdt) || 0.25,
          adsgramDailyLimit: parseInt(adsDailyLimit, 10) || 5
        })
      });
      const data = await res.json();
      if (!res.ok || !data?.success) throw new Error(data?.error || 'Failed to save AdsGram config');
      setAdsNotice({
        type: 'success',
        text: adsBlockId.trim()
          ? `AdsGram Block ID (${adsBlockId.trim()}) ও দৈনিক ${adsDailyLimit}টি অ্যাড সেটআপ সেভ হয়েছে!`
          : 'AdsGram Block ID খালি রেখে সেভ করা হয়েছে (Pending Mode)।'
      });
    } catch (err) {
      setAdsNotice({ type: 'error', text: err.message });
    } finally {
      setSavingAds(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setTaskType('channel');
    setTitle('');
    setDescription('');
    setUrl('');
    setChatId('');
    setRewardBdt('1');
  };

  const handleUrlChange = (val) => {
    setUrl(val);
    if ((taskType === 'channel' || taskType === 'group') && !chatId.trim()) {
      const extracted = autoExtractHandle(val);
      if (extracted) setChatId(extracted);
    }
  };

  const handleSubmitTask = async (e) => {
    e.preventDefault();
    setFormNotice(null);
    if (!title.trim()) return setFormNotice({ type: 'error', text: 'টাস্কের নাম (Title) লিখুন।' });
    if (!url.trim() || !/^https?:\/\//i.test(url.trim())) {
      return setFormNotice({ type: 'error', text: 'সঠিক লিংক দিন (যেমন: https://t.me/username বা https://...)' });
    }

    setSubmitting(true);
    try {
      const endpoint = editingId
        ? `${apiBase}/api/admin/tasks/${editingId}`
        : `${apiBase}/api/admin/tasks`;
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          type: taskType,
          url: url.trim(),
          chatId: (taskType === 'channel' || taskType === 'group') ? chatId.trim() : '',
          rewardBdt: parseFloat(rewardBdt) || 0
        })
      });
      const data = await res.json();
      if (!res.ok || !data?.success) throw new Error(data?.error || 'Could not save task');

      setFormNotice({
        type: 'success',
        text: editingId ? 'টাস্ক সফলভাবে আপডেট হয়েছে!' : 'নতুন টাস্ক সফলভাবে MiniApp-এ লাইভ হয়েছে!'
      });
      resetForm();
      fetchAll();
    } catch (err) {
      setFormNotice({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditTask = (task) => {
    setEditingId(task.id);
    setTaskType(task.type || 'channel');
    setTitle(task.title || '');
    setDescription(task.description || '');
    setUrl(task.url || '');
    setChatId(task.chatId || '');
    setRewardBdt(String(task.rewardBdt ?? 1));
    setFormNotice(null);
  };

  const handleToggleActive = async (task) => {
    try {
      const res = await fetch(`${apiBase}/api/admin/tasks/${task.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !task.active })
      });
      const data = await res.json();
      if (data?.success) {
        setTasks(prev => prev.map(t => t.id === task.id ? { ...t, active: !task.active } : t));
      }
    } catch (_) {}
  };

  const handleDeleteTask = async (task) => {
    if (!window.confirm(`"${task.title}" টাস্কটি মুছে ফেলতে চান?`)) return;
    try {
      const res = await fetch(`${apiBase}/api/admin/tasks/${task.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data?.success) {
        setTasks(prev => prev.filter(t => t.id !== task.id));
        if (editingId === task.id) resetForm();
      }
    } catch (_) {}
  };

  const visibleTasks = filterType === 'all' ? tasks : tasks.filter(t => t.type === filterType);
  const totalClaims = tasks.reduce((acc, t) => acc + Number(t.completedCount || 0), 0);
  const activeTasksCount = tasks.filter(t => t.active).length;

  const badgeStyles = {
    channel: isDark ? 'bg-sky-500/15 text-sky-300 border-sky-500/30' : 'bg-sky-50 text-sky-700 border-sky-200/80',
    group: isDark ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' : 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
    bot: isDark ? 'bg-violet-500/15 text-violet-300 border-violet-500/30' : 'bg-violet-50 text-violet-700 border-violet-200/80',
    website: isDark ? 'bg-amber-500/15 text-amber-300 border-amber-500/30' : 'bg-amber-50 text-amber-700 border-amber-200/80',
    app: isDark ? 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30' : 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200/80'
  };

  const pearlPod = isDark
    ? 'bg-[#111022]/95 border-violet-500/20 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.65)] backdrop-blur-md'
    : 'bg-white/95 border-violet-200/70 shadow-[0_14px_36px_-14px_rgba(109,40,217,0.14)] backdrop-blur-md';

  const insetPod = isDark
    ? 'bg-[#0B0A18]/80 border-violet-500/15'
    : 'bg-[#FAF9FF] border-violet-100/90';

  const headingText = isDark ? 'text-white' : 'text-[#1E1B4B]';
  const mutedText = isDark ? 'text-slate-400' : 'text-[#5B587E]';
  const labelText = isDark ? 'text-violet-200/80' : 'text-[#3B366B]';

  const inputBase = isDark
    ? 'bg-[#0B0A18]/90 border-violet-500/20 text-white placeholder:text-slate-500 focus:border-violet-400 focus:ring-2 focus:ring-violet-500/20'
    : 'bg-[#FAF9FF] border-violet-200/75 text-[#1E1B4B] placeholder:text-slate-400 focus:border-violet-500 focus:bg-white focus:ring-2 focus:ring-violet-500/15';

  return (
    <div className="space-y-5 pb-10 tp-page-in">
      {/* Page Header Pearl Pod */}
      <div className={`rounded-[28px] p-4 sm:p-5 border flex flex-wrap items-center justify-between gap-4 ${pearlPod}`}>
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-[18px] bg-gradient-to-br from-[#7C3AED] via-[#9333EA] to-[#D946EF] text-white flex items-center justify-center shadow-[0_10px_24px_-8px_rgba(147,51,234,0.55)] shrink-0">
            <Gift size={22} />
          </div>
          <div>
            <h1 className={`text-xl font-black tracking-tight ${headingText}`}>
              Tasks &amp; AdsGram Studio
            </h1>
            <p className={`text-xs font-medium mt-0.5 ${mutedText}`}>
              Add Channel, Group, Bot, Website &amp; App tasks + manage Daily AdsGram Block
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className={`px-3.5 py-2 rounded-full text-xs font-bold border flex items-center gap-2 ${
            isDark
              ? 'bg-[#171530] border-violet-500/25 text-violet-100'
              : 'bg-[#FAF9FF] border-violet-200/80 text-[#1E1B4B]'
          }`}>
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span>Active: <span className="text-emerald-500 font-black tabular-nums">{activeTasksCount}</span></span>
            <span className="opacity-35">•</span>
            <span>Claims: <span className="text-violet-500 font-black tabular-nums">{totalClaims}</span></span>
          </div>
          <button
            type="button"
            onClick={fetchAll}
            className={`h-9.5 px-4 rounded-full border text-xs font-extrabold flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer ${
              isDark
                ? 'bg-[#171530] border-violet-500/25 text-violet-100 hover:bg-violet-500/15 hover:border-violet-400/40'
                : 'bg-white border-violet-200/80 text-[#1E1B4B] hover:bg-violet-50/70 shadow-xs'
            }`}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-violet-500' : 'text-violet-500'} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Top Pearl Pod: AdsGram Daily Block Configuration */}
      <form
        onSubmit={handleSaveAdsgram}
        className={`rounded-[28px] p-5 border backdrop-blur-md ${
          isDark
            ? 'bg-gradient-to-br from-[#14112B]/95 via-[#111022]/95 to-[#18122E]/95 border-violet-500/25 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.65)]'
            : 'bg-gradient-to-br from-white via-[#FDFBFF] to-[#F5F2FF]/90 border-violet-200/75 shadow-[0_14px_36px_-14px_rgba(109,40,217,0.14)]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className={`w-9 h-9 rounded-[14px] border flex items-center justify-center shrink-0 ${
              isDark
                ? 'bg-violet-500/15 border-violet-500/30 text-violet-300'
                : 'bg-violet-50 border-violet-200/80 text-violet-600'
            }`}>
              <PlayCircle size={18} />
            </div>
            <h2 className={`text-sm font-black tracking-tight ${headingText}`}>
              AdsGram Daily Block Control (Tasks Page Top Card)
            </h2>
            <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1.5 border ${
              adsBlockId.trim()
                ? (isDark ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-emerald-50 text-emerald-700 border-emerald-200/90')
                : (isDark ? 'bg-amber-500/15 text-amber-300 border-amber-500/30' : 'bg-amber-50 text-amber-700 border-amber-200/90')
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${adsBlockId.trim() ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              {adsBlockId.trim() ? 'LIVE ACTIVE' : 'BLOCK ID NEEDED'}
            </span>
          </div>
          <span className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
            isDark
              ? 'bg-[#0B0A18]/80 border-violet-500/20 text-slate-300'
              : 'bg-white border-violet-200/70 text-[#5B587E]'
          }`}>
            Total Global Ads Watched: <b className={`font-black tabular-nums ml-0.5 ${isDark ? 'text-violet-300' : 'text-[#7C3AED]'}`}>{totalAdsWatched}</b>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
          <div className="md:col-span-5">
            <label className={`block text-[11px] font-bold mb-1.5 ${labelText}`}>
              AdsGram Block ID
            </label>
            <input
              type="text"
              value={adsBlockId}
              onChange={(e) => setAdsBlockId(e.target.value)}
              placeholder="e.g. 12345 (from AdsGram dashboard)"
              className={`w-full h-10.5 px-3.5 rounded-2xl text-xs font-mono font-semibold border outline-none transition ${inputBase}`}
            />
          </div>
          <div className="md:col-span-2">
            <label className={`block text-[11px] font-bold mb-1.5 ${labelText}`}>
              Reward / Ad (৳)
            </label>
            <input
              type="number"
              step="0.05"
              min="0"
              max="50"
              value={adsRewardBdt}
              onChange={(e) => setAdsRewardBdt(e.target.value)}
              className={`w-full h-10.5 px-3.5 rounded-2xl text-xs font-black tabular-nums border outline-none transition ${inputBase}`}
            />
          </div>
          <div className="md:col-span-2">
            <label className={`block text-[11px] font-bold mb-1.5 ${labelText}`}>
              Daily Limit (Ads)
            </label>
            <input
              type="number"
              min="1"
              max="20"
              value={adsDailyLimit}
              onChange={(e) => setAdsDailyLimit(e.target.value)}
              className={`w-full h-10.5 px-3.5 rounded-2xl text-xs font-black tabular-nums border outline-none transition ${inputBase}`}
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={savingAds}
              className="w-full h-10.5 px-4 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] hover:brightness-105 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-[0_10px_24px_-8px_rgba(147,51,234,0.52)] active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {savingAds ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              <span>{savingAds ? 'Saving...' : 'Save AdsGram Config'}</span>
            </button>
          </div>
        </div>

        {adsNotice && (
          <div className={`mt-3.5 px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 tp-tab-in border ${
            adsNotice.type === 'success'
              ? (isDark ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25' : 'bg-emerald-50 text-emerald-700 border-emerald-200/80')
              : (isDark ? 'bg-rose-500/15 text-rose-300 border-rose-500/25' : 'bg-rose-50 text-rose-700 border-rose-200/80')
          }`}>
            {adsNotice.type === 'success' ? <CheckCircle2 size={14} className="shrink-0" /> : <AlertTriangle size={14} className="shrink-0" />}
            <span>{adsNotice.text}</span>
          </div>
        )}
      </form>

      {/* Side-by-Side 2-Column Studio: Left = Create/Edit Task | Right = Active Tasks List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Add / Edit Task Form */}
        <form
          onSubmit={handleSubmitTask}
          className={`lg:col-span-5 rounded-[28px] p-5 sm:p-6 border space-y-4 ${pearlPod}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className={`w-9 h-9 rounded-[14px] border flex items-center justify-center shrink-0 ${
                editingId
                  ? (isDark ? 'bg-amber-500/15 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-200/80 text-amber-600')
                  : (isDark ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200/80 text-emerald-600')
              }`}>
                {editingId ? <Edit3 size={16} /> : <PlusCircle size={17} />}
              </div>
              <h3 className={`text-sm font-black tracking-tight ${headingText}`}>
                {editingId ? 'Edit Task' : 'Create New Task'}
              </h3>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className={`px-3 py-1 rounded-full text-[11px] font-extrabold border transition cursor-pointer ${
                  isDark
                    ? 'bg-rose-500/15 border-rose-500/30 text-rose-300 hover:bg-rose-500/25'
                    : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                }`}
              >
                Cancel Edit
              </button>
            )}
          </div>

          {/* 5 Category Selector Pills */}
          <div>
            <label className={`block text-[11px] font-bold mb-2 ${labelText}`}>
              Task Category (ক্যাটাগরি নির্বাচন করুন)
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-3 gap-2">
              {TASK_TYPES.map((item) => {
                const Icon = item.Icon;
                const active = taskType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTaskType(item.id)}
                    className={`h-10 px-2.5 rounded-2xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-[#7C3AED] via-[#9333EA] to-[#D946EF] border-transparent text-white shadow-[0_8px_20px_-6px_rgba(147,51,234,0.5)]'
                        : (isDark
                            ? 'bg-[#0B0A18]/80 border-violet-500/15 text-slate-300 hover:border-violet-400/40 hover:text-white'
                            : 'bg-[#FAF9FF] border-violet-200/70 text-[#3B366B] hover:bg-violet-50 hover:border-violet-300')
                    }`}
                  >
                    <Icon size={14} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Task Title */}
          <div>
            <label className={`block text-[11px] font-bold mb-1.5 ${labelText}`}>
              Task Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                taskType === 'channel' ? 'e.g. Join Official Telegram Channel' :
                taskType === 'group' ? 'e.g. Join Community Chat Group' :
                taskType === 'bot' ? 'e.g. Start Partner Telegram Bot' :
                taskType === 'website' ? 'e.g. Visit Sponsor Website' :
                'e.g. Open Partner Mini App'
              }
              className={`w-full h-10.5 px-3.5 rounded-2xl text-xs font-semibold border outline-none transition ${inputBase}`}
            />
          </div>

          {/* Subtitle / Description */}
          <div>
            <label className={`block text-[11px] font-bold mb-1.5 ${labelText}`}>
              Short Subtitle (Optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. জয়েন করে Claim বাটনে চাপ দিন"
              className={`w-full h-10.5 px-3.5 rounded-2xl text-xs font-medium border outline-none transition ${inputBase}`}
            />
          </div>

          {/* Target URL */}
          <div>
            <label className={`block text-[11px] font-bold mb-1.5 ${labelText}`}>
              Target Link (URL) *
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => handleUrlChange(e.target.value)}
              placeholder={taskType === 'website' ? 'https://example.com' : 'https://t.me/username'}
              className={`w-full h-10.5 px-3.5 rounded-2xl text-xs font-mono font-semibold border outline-none transition ${inputBase}`}
            />
          </div>

          {/* Channel / Group Auto-Join Verification Chat ID */}
          {(taskType === 'channel' || taskType === 'group') && (
            <div className={`p-3.5 rounded-[22px] border space-y-2 tp-tab-in ${
              isDark ? 'bg-sky-950/25 border-sky-500/25' : 'bg-sky-50/80 border-sky-200/80'
            }`}>
              <div className={`flex items-center gap-1.5 text-[11px] font-extrabold ${isDark ? 'text-sky-300' : 'text-sky-700'}`}>
                <ShieldCheck size={14} />
                <span>Auto Join Verification Target (Channel/Group)</span>
              </div>
              <input
                type="text"
                value={chatId}
                onChange={(e) => setChatId(e.target.value)}
                placeholder="@channel_username or -1001234567890"
                className={`w-full h-9.5 px-3 rounded-xl text-xs font-mono font-bold border outline-none transition ${
                  isDark
                    ? 'bg-[#0B0A18]/90 border-sky-500/30 text-white focus:border-sky-400'
                    : 'bg-white border-sky-200 text-[#1E1B4B] focus:border-sky-500'
                }`}
              />
              <p className={`text-[10.5px] leading-snug ${isDark ? 'text-sky-300/80' : 'text-sky-800/85'}`}>
                ইউজার Claim বাটনে ক্লিক করলে বট রিয়েল-টাইম চেক করবে সে জয়েন করেছে কি না। অটো-চেক চালু রাখতে আপনার বটটিকে এই {taskType === 'channel' ? 'চ্যানেলে' : 'গ্রুপে'} <b>Admin</b> হিসেবে যুক্ত রাখুন।
              </p>
            </div>
          )}

          {/* Reward BDT */}
          <div>
            <label className={`block text-[11px] font-bold mb-1.5 ${labelText}`}>
              Reward Amount (BDT ৳) *
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="1000"
              value={rewardBdt}
              onChange={(e) => setRewardBdt(e.target.value)}
              className={`w-full h-11 px-4 rounded-2xl text-sm font-black tabular-nums border outline-none transition ${
                isDark
                  ? 'bg-[#0B0A18]/90 border-violet-500/20 text-emerald-400 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/20'
                  : 'bg-[#FAF9FF] border-violet-200/75 text-emerald-700 focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/15'
              }`}
            />
          </div>

          {formNotice && (
            <div className={`px-3.5 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 tp-tab-in border ${
              formNotice.type === 'success'
                ? (isDark ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25' : 'bg-emerald-50 text-emerald-700 border-emerald-200/80')
                : (isDark ? 'bg-rose-500/15 text-rose-300 border-rose-500/25' : 'bg-rose-50 text-rose-700 border-rose-200/80')
            }`}>
              {formNotice.type === 'success' ? <CheckCircle2 size={14} className="shrink-0" /> : <AlertTriangle size={14} className="shrink-0" />}
              <span>{formNotice.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 px-5 rounded-full bg-gradient-to-r from-[#059669] via-[#00A87E] to-[#00C896] hover:brightness-105 text-white text-xs font-black flex items-center justify-center gap-2.5 shadow-[0_12px_26px_-8px_rgba(5,150,105,0.5)] active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center shrink-0">
              {submitting
                ? <Loader2 size={13} className="animate-spin" />
                : (editingId ? <Check size={13} /> : <PlusCircle size={13} />)}
            </span>
            <span>{submitting ? 'Saving...' : (editingId ? 'Update Task' : 'Publish Task to MiniApp')}</span>
          </button>
        </form>

        {/* RIGHT COLUMN: Published Tasks List */}
        <div className={`lg:col-span-7 rounded-[28px] p-5 sm:p-6 border ${pearlPod}`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.65)]" />
              <h3 className={`text-sm font-black tracking-tight ${headingText}`}>
                Published Tasks ({visibleTasks.length})
              </h3>
            </div>
            <div className={`inline-flex items-center gap-1 flex-wrap p-1 rounded-full border ${insetPod}`}>
              {[{ id: 'all', label: 'All' }, ...TASK_TYPES].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterType(tab.id)}
                  className={`px-3 h-7 rounded-full text-[11px] font-extrabold transition-all cursor-pointer ${
                    filterType === tab.id
                      ? 'bg-gradient-to-r from-[#7C3AED] to-[#C026D3] text-white shadow-sm'
                      : (isDark ? 'text-slate-400 hover:text-white' : 'text-[#5B587E] hover:text-[#1E1B4B]')
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div key={filterType} className="tp-tab-in">
            {loading && tasks.length === 0 ? (
              <div className="py-14 text-center space-y-2">
                <Loader2 size={22} className="animate-spin mx-auto text-violet-500" />
                <p className={`text-xs font-bold ${mutedText}`}>Loading tasks...</p>
              </div>
            ) : visibleTasks.length === 0 ? (
              <div className={`py-14 px-4 text-center rounded-[22px] border border-dashed ${
                isDark ? 'border-violet-500/25 bg-[#0B0A18]/40 text-slate-400' : 'border-violet-200 bg-[#FAF9FF] text-[#5B587E]'
              }`}>
                <div className={`w-12 h-12 rounded-[18px] mx-auto mb-3 border flex items-center justify-center ${
                  isDark ? 'bg-violet-500/15 border-violet-500/25 text-violet-300' : 'bg-violet-50 border-violet-200/80 text-violet-600'
                }`}>
                  <Gift size={22} />
                </div>
                <p className={`text-xs font-black ${headingText}`}>এখনো কোনো টাস্ক যুক্ত করা হয়নি</p>
                <p className={`text-[11px] mt-1 ${mutedText}`}>বাম পাশের ফর্ম থেকে Channel, Group, Bot, Website বা App টাস্ক যোগ করুন</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[620px] overflow-y-auto pr-1 custom-scrollbar">
                {visibleTasks.map((task) => {
                  const tMeta = TASK_TYPES.find(x => x.id === task.type) || TASK_TYPES[0];
                  const Icon = tMeta.Icon;
                  return (
                    <div
                      key={task.id}
                      className={`p-4 rounded-[22px] border transition-all ${
                        !task.active
                          ? (isDark ? 'bg-[#0B0A18]/45 border-violet-500/10 opacity-65' : 'bg-[#FAF9FF]/70 border-violet-100 opacity-75')
                          : (isDark
                              ? 'bg-[#0B0A18]/80 border-violet-500/15 hover:border-violet-400/35'
                              : 'bg-[#FAF9FF]/90 border-violet-100/90 hover:border-violet-300/80 hover:bg-white hover:shadow-[0_8px_24px_-12px_rgba(109,40,217,0.16)]')
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div className={`w-11 h-11 rounded-[16px] flex items-center justify-center shrink-0 border ${badgeStyles[task.type] || badgeStyles.channel}`}>
                            <Icon size={18} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${badgeStyles[task.type] || badgeStyles.channel}`}>
                                {tMeta.label}
                              </span>
                              <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-black tabular-nums border ${
                                isDark
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                              }`}>
                                +৳{Number(task.rewardBdt || 0)}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                                task.active
                                  ? (isDark ? 'bg-emerald-500/10 text-emerald-400' : 'bg-emerald-50 text-emerald-700')
                                  : (isDark ? 'bg-slate-700/40 text-slate-400' : 'bg-slate-100 text-slate-500')
                              }`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${task.active ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                                {task.active ? 'Active' : 'Paused'}
                              </span>
                              <span className={`text-[10.5px] font-bold tabular-nums ${mutedText}`}>
                                • {task.completedCount || 0} claimed
                              </span>
                            </div>

                            <p className={`text-sm font-black mt-1.5 truncate ${headingText}`}>
                              {task.title}
                            </p>
                            {task.description && (
                              <p className={`text-[11px] truncate mt-0.5 ${mutedText}`}>
                                {task.description}
                              </p>
                            )}

                            <div className="flex items-center gap-2 mt-2 flex-wrap">
                              <a
                                href={/^https?:\/\//i.test(String(task.url || '').trim()) ? String(task.url).trim() : '#'}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`text-[11px] font-mono font-semibold hover:underline inline-flex items-center gap-1 truncate max-w-[260px] ${
                                  isDark ? 'text-violet-300' : 'text-[#7C3AED]'
                                }`}
                              >
                                <span className="truncate">{task.url}</span>
                                <ExternalLink size={11} className="shrink-0" />
                              </a>
                              {(task.type === 'channel' || task.type === 'group') && task.chatId && (
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold inline-flex items-center gap-1 border ${
                                  isDark ? 'bg-sky-500/15 border-sky-500/25 text-sky-300' : 'bg-sky-50 border-sky-200/80 text-sky-700'
                                }`}>
                                  <ShieldCheck size={11} />
                                  {task.chatId}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Controls */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleActive(task)}
                            className={`h-8.5 px-3 rounded-full text-[11px] font-extrabold border transition-all active:scale-[0.97] cursor-pointer ${
                              task.active
                                ? (isDark ? 'bg-amber-500/12 border-amber-500/30 text-amber-300 hover:bg-amber-500/20' : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100')
                                : (isDark ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20' : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100')
                            }`}
                          >
                            {task.active ? 'Pause' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditTask(task)}
                            className={`w-8.5 h-8.5 rounded-full border flex items-center justify-center transition-all active:scale-[0.97] cursor-pointer ${
                              isDark
                                ? 'bg-[#171530] border-violet-500/25 text-violet-200 hover:bg-violet-500/20 hover:text-white'
                                : 'bg-white border-violet-200/80 text-[#3B366B] hover:bg-violet-50 hover:text-[#7C3AED]'
                            }`}
                            title="Edit"
                          >
                            <Edit3 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTask(task)}
                            className={`w-8.5 h-8.5 rounded-full border flex items-center justify-center transition-all active:scale-[0.97] cursor-pointer ${
                              isDark ? 'bg-rose-500/12 border-rose-500/25 text-rose-400 hover:bg-rose-500/20' : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                            }`}
                            title="Delete"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
