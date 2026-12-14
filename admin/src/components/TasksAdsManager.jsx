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
  Check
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
    channel: isDark ? 'bg-sky-500/15 text-sky-300 border-sky-500/30' : 'bg-sky-50 text-sky-700 border-sky-200',
    group: isDark ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' : 'bg-indigo-50 text-indigo-700 border-indigo-200',
    bot: isDark ? 'bg-violet-500/15 text-violet-300 border-violet-500/30' : 'bg-violet-50 text-violet-700 border-violet-200',
    website: isDark ? 'bg-amber-500/15 text-amber-300 border-amber-500/30' : 'bg-amber-50 text-amber-700 border-amber-200',
    app: isDark ? 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30' : 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200'
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-violet-500/25">
            <Gift size={22} />
          </div>
          <div>
            <h1 className={`text-xl font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Tasks & AdsGram Studio
            </h1>
            <p className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Add Channel, Group, Bot, Website & App tasks + manage Daily AdsGram Block
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
            isDark ? 'bg-slate-900 border-slate-800 text-slate-300' : 'bg-white border-slate-200 text-slate-700'
          }`}>
            Active: <span className="text-emerald-500 font-black">{activeTasksCount}</span> • Claims: <span className="text-violet-500 font-black">{totalClaims}</span>
          </div>
          <button
            type="button"
            onClick={fetchAll}
            className={`h-9 px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              isDark
                ? 'bg-slate-900 border-slate-800 text-slate-200 hover:bg-slate-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* Top Compact Bar: AdsGram Daily Block Configuration */}
      <form
        onSubmit={handleSaveAdsgram}
        className={`rounded-3xl p-4 border ${
          isDark
            ? 'bg-gradient-to-r from-[#13102b] via-[#0f1328] to-[#0e1526] border-violet-500/25'
            : 'bg-gradient-to-r from-violet-50/70 via-white to-indigo-50/60 border-violet-200/80 shadow-xs'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <PlayCircle size={18} className="text-violet-500" />
            <h2 className={`text-sm font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
              AdsGram Daily Block Control (Tasks Page Top Card)
            </h2>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
              adsBlockId.trim()
                ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
            }`}>
              {adsBlockId.trim() ? 'LIVE ACTIVE' : 'BLOCK ID NEEDED'}
            </span>
          </div>
          <span className={`text-[11px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Total Global Ads Watched: <b className="text-violet-500">{totalAdsWatched}</b>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5">
            <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              AdsGram Block ID
            </label>
            <input
              type="text"
              value={adsBlockId}
              onChange={(e) => setAdsBlockId(e.target.value)}
              placeholder="e.g. 12345 (from AdsGram dashboard)"
              className={`w-full h-10 px-3.5 rounded-xl text-xs font-mono font-semibold border outline-none transition ${
                isDark
                  ? 'bg-slate-950/70 border-slate-700 text-white focus:border-violet-500'
                  : 'bg-white border-slate-200 text-slate-900 focus:border-violet-500'
              }`}
            />
          </div>
          <div className="md:col-span-2">
            <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              Reward / Ad (৳)
            </label>
            <input
              type="number"
              step="0.05"
              min="0"
              max="50"
              value={adsRewardBdt}
              onChange={(e) => setAdsRewardBdt(e.target.value)}
              className={`w-full h-10 px-3 rounded-xl text-xs font-bold border outline-none transition ${
                isDark
                  ? 'bg-slate-950/70 border-slate-700 text-white focus:border-violet-500'
                  : 'bg-white border-slate-200 text-slate-900 focus:border-violet-500'
              }`}
            />
          </div>
          <div className="md:col-span-2">
            <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              Daily Limit (Ads)
            </label>
            <input
              type="number"
              min="1"
              max="20"
              value={adsDailyLimit}
              onChange={(e) => setAdsDailyLimit(e.target.value)}
              className={`w-full h-10 px-3 rounded-xl text-xs font-bold border outline-none transition ${
                isDark
                  ? 'bg-slate-950/70 border-slate-700 text-white focus:border-violet-500'
                  : 'bg-white border-slate-200 text-slate-900 focus:border-violet-500'
              }`}
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={savingAds}
              className="w-full h-10 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-md shadow-violet-500/20 active:scale-[0.98] transition cursor-pointer disabled:opacity-50"
            >
              <Save size={14} />
              <span>{savingAds ? 'Saving...' : 'Save AdsGram Config'}</span>
            </button>
          </div>
        </div>

        {adsNotice && (
          <div className={`mt-3 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 ${
            adsNotice.type === 'success'
              ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/25'
              : 'bg-rose-500/15 text-rose-500 border border-rose-500/25'
          }`}>
            {adsNotice.type === 'success' ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
            <span>{adsNotice.text}</span>
          </div>
        )}
      </form>

      {/* Side-by-Side 2-Column Studio: Left = Create/Edit Task | Right = Active Tasks List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Add / Edit Task Form */}
        <form
          onSubmit={handleSubmitTask}
          className={`lg:col-span-5 rounded-3xl p-5 border space-y-4 ${
            isDark
              ? 'bg-slate-900/80 border-slate-800'
              : 'bg-white border-slate-200/90 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <h3 className={`text-sm font-black flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
              <PlusCircle size={17} className="text-violet-500" />
              {editingId ? 'Edit Task' : 'Create New Task'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-bold text-rose-500 hover:underline cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {/* 5 Category Selector Pills */}
          <div>
            <label className={`block text-[11px] font-bold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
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
                    className={`h-10 px-2.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      active
                        ? 'bg-violet-600 border-violet-600 text-white shadow-sm'
                        : (isDark
                            ? 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100')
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
            <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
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
              className={`w-full h-10 px-3.5 rounded-xl text-xs font-semibold border outline-none transition ${
                isDark
                  ? 'bg-slate-950/70 border-slate-700 text-white focus:border-violet-500'
                  : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-violet-500 focus:bg-white'
              }`}
            />
          </div>

          {/* Subtitle / Description */}
          <div>
            <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              Short Subtitle (Optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. জয়েন করে Claim বাটনে চাপ দিন"
              className={`w-full h-10 px-3.5 rounded-xl text-xs font-medium border outline-none transition ${
                isDark
                  ? 'bg-slate-950/70 border-slate-700 text-white focus:border-violet-500'
                  : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-violet-500 focus:bg-white'
              }`}
            />
          </div>

          {/* Target URL */}
          <div>
            <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              Target Link (URL) *
            </label>
            <input
              type="url"
              value={url}
              onChange={(e) => handleUrlChange(e.target.value)}
              placeholder={taskType === 'website' ? 'https://example.com' : 'https://t.me/username'}
              className={`w-full h-10 px-3.5 rounded-xl text-xs font-mono font-semibold border outline-none transition ${
                isDark
                  ? 'bg-slate-950/70 border-slate-700 text-white focus:border-violet-500'
                  : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-violet-500 focus:bg-white'
              }`}
            />
          </div>

          {/* Channel / Group Auto-Join Verification Chat ID */}
          {(taskType === 'channel' || taskType === 'group') && (
            <div className={`p-3 rounded-2xl border space-y-2 ${
              isDark ? 'bg-sky-950/20 border-sky-500/25' : 'bg-sky-50/70 border-sky-200/80'
            }`}>
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-sky-600 dark:text-sky-400">
                <ShieldCheck size={14} />
                <span>Auto Join Verification Target (Channel/Group)</span>
              </div>
              <input
                type="text"
                value={chatId}
                onChange={(e) => setChatId(e.target.value)}
                placeholder="@channel_username or -1001234567890"
                className={`w-full h-9 px-3 rounded-xl text-xs font-mono font-bold border outline-none ${
                  isDark
                    ? 'bg-slate-950/80 border-slate-700 text-white focus:border-sky-500'
                    : 'bg-white border-sky-200 text-slate-900 focus:border-sky-500'
                }`}
              />
              <p className={`text-[10.5px] leading-snug ${isDark ? 'text-sky-300/80' : 'text-sky-800/80'}`}>
                ইউজার Claim বাটনে ক্লিক করলে বট রিয়েল-টাইম চেক করবে সে জয়েন করেছে কি না। অটো-চেক চালু রাখতে আপনার বটটিকে এই {taskType === 'channel' ? 'চ্যানেলে' : 'গ্রুপে'} <b>Admin</b> হিসেবে যুক্ত রাখুন।
              </p>
            </div>
          )}

          {/* Reward BDT */}
          <div>
            <label className={`block text-[11px] font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              Reward Amount (BDT ৳) *
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="1000"
              value={rewardBdt}
              onChange={(e) => setRewardBdt(e.target.value)}
              className={`w-full h-10 px-3.5 rounded-xl text-sm font-black border outline-none transition ${
                isDark
                  ? 'bg-slate-950/70 border-slate-700 text-emerald-400 focus:border-emerald-500'
                  : 'bg-slate-50 border-slate-200 text-emerald-700 focus:border-emerald-500 focus:bg-white'
              }`}
            />
          </div>

          {formNotice && (
            <div className={`px-3 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 ${
              formNotice.type === 'success'
                ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/25'
                : 'bg-rose-500/15 text-rose-500 border border-rose-500/25'
            }`}>
              {formNotice.type === 'success' ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
              <span>{formNotice.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-600 hover:to-teal-700 text-white text-xs font-black flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-[0.98] transition cursor-pointer disabled:opacity-50"
          >
            {editingId ? <Check size={15} /> : <PlusCircle size={15} />}
            <span>{submitting ? 'Saving...' : (editingId ? 'Update Task' : 'Publish Task to MiniApp')}</span>
          </button>
        </form>

        {/* RIGHT COLUMN: Published Tasks List */}
        <div className={`lg:col-span-7 rounded-3xl p-5 border ${
          isDark
            ? 'bg-slate-900/80 border-slate-800'
            : 'bg-white border-slate-200/90 shadow-xs'
        }`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className={`text-sm font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
              Published Tasks ({visibleTasks.length})
            </h3>
            <div className="flex items-center gap-1 flex-wrap">
              {[{ id: 'all', label: 'All' }, ...TASK_TYPES].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterType(tab.id)}
                  className={`px-2.5 h-7 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    filterType === tab.id
                      ? 'bg-violet-600 text-white'
                      : (isDark ? 'bg-slate-800 text-slate-400 hover:text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {loading && tasks.length === 0 ? (
            <div className="py-12 text-center text-xs font-bold text-slate-400">
              Loading tasks...
            </div>
          ) : visibleTasks.length === 0 ? (
            <div className={`py-12 text-center rounded-2xl border border-dashed ${
              isDark ? 'border-slate-800 text-slate-500' : 'border-slate-200 text-slate-400'
            }`}>
              <Gift size={28} className="mx-auto mb-2 opacity-60" />
              <p className="text-xs font-bold">এখনো কোনো টাস্ক যুক্ত করা হয়নি</p>
              <p className="text-[11px] mt-0.5">বাম পাশের ফর্ম থেকে Channel, Group, Bot, Website বা App টাস্ক যোগ করুন</p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
              {visibleTasks.map((task) => {
                const tMeta = TASK_TYPES.find(x => x.id === task.type) || TASK_TYPES[0];
                const Icon = tMeta.Icon;
                return (
                  <div
                    key={task.id}
                    className={`p-3.5 rounded-2xl border transition ${
                      !task.active
                        ? (isDark ? 'bg-slate-950/40 border-slate-800/70 opacity-65' : 'bg-slate-50 border-slate-200/70 opacity-70')
                        : (isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50/70 border-slate-200/80')
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${badgeStyles[task.type] || badgeStyles.channel}`}>
                          <Icon size={17} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase border ${badgeStyles[task.type] || badgeStyles.channel}`}>
                              {tMeta.label}
                            </span>
                            <span className="px-2 py-0.5 rounded-md text-[10.5px] font-black bg-emerald-500/15 text-emerald-500">
                              +৳{Number(task.rewardBdt || 0)}
                            </span>
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              task.active
                                ? 'bg-emerald-500/10 text-emerald-500'
                                : 'bg-slate-500/15 text-slate-400'
                            }`}>
                              {task.active ? 'Active' : 'Paused'}
                            </span>
                            <span className={`text-[10.5px] font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                              • {task.completedCount || 0} claimed
                            </span>
                          </div>

                          <p className={`text-sm font-black mt-1 truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
                            {task.title}
                          </p>
                          {task.description && (
                            <p className={`text-[11px] truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                              {task.description}
                            </p>
                          )}

                          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                            <a
                              href={/^https?:\/\//i.test(String(task.url || '').trim()) ? String(task.url).trim() : '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] font-mono text-violet-500 hover:underline inline-flex items-center gap-1 truncate max-w-[260px]"
                            >
                              <span className="truncate">{task.url}</span>
                              <ExternalLink size={11} className="shrink-0" />
                            </a>
                            {(task.type === 'channel' || task.type === 'group') && task.chatId && (
                              <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold inline-flex items-center gap-1 ${
                                isDark ? 'bg-sky-500/15 text-sky-300' : 'bg-sky-50 text-sky-700'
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
                          className={`h-8 px-2.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                            task.active
                              ? (isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-400 hover:bg-amber-500/20' : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100')
                              : (isDark ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20' : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100')
                          }`}
                        >
                          {task.active ? 'Pause' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditTask(task)}
                          className={`w-8 h-8 rounded-xl border flex items-center justify-center transition cursor-pointer ${
                            isDark ? 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                          title="Edit"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTask(task)}
                          className={`w-8 h-8 rounded-xl border flex items-center justify-center transition cursor-pointer ${
                            isDark ? 'bg-rose-500/10 border-rose-500/25 text-rose-400 hover:bg-rose-500/20' : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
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
  );
}
