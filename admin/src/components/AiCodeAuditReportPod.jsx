import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  FileCode2,
  Users,
  Clock,
  ChevronDown,
  ChevronUp,
  Bug
} from 'lucide-react';

function formatTimeAgo(ts) {
  if (!ts) return '—';
  const diffMin = Math.max(0, Math.floor((Date.now() - Number(ts)) / 60000));
  if (diffMin < 1) return 'এইমাত্র';
  if (diffMin < 60) return `${diffMin} মিনিট আগে`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 24) return `${hrs} ঘণ্টা আগে`;
  return `${Math.floor(hrs / 24)} দিন আগে`;
}

function formatNextDue(nextTs) {
  if (!nextTs) return 'প্রতি ২ দিনে ১ বার';
  const remMs = Number(nextTs) - Date.now();
  if (remMs <= 0) return 'শীঘ্রই অটো চেক হবে';
  const hrs = Math.floor(remMs / 3600000);
  const mins = Math.floor((remMs % 3600000) / 60000);
  return `${hrs}ঘ ${mins}মি পর অটো চেক`;
}

export default function AiCodeAuditReportPod({ isDark = false, apiBase = '' }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [showTasks, setShowTasks] = useState(false);

  const loadReport = useCallback(async () => {
    try {
      const r = await fetch(`${apiBase}/api/admin/ai-code-audit/report`);
      const j = await r.json().catch(() => ({}));
      if (j.success && j.report) {
        setReport(j.report);
      }
    } catch (_) {
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleRunNow = async () => {
    if (running) return;
    setRunning(true);
    try {
      const r = await fetch(`${apiBase}/api/admin/ai-code-audit/run`, { method: 'POST' });
      const j = await r.json().catch(() => ({}));
      if (j.success && j.report) {
        setReport(j.report);
        window.dispatchEvent(new CustomEvent('tp-audit-read-updated', { detail: { unread: true } }));
      }
    } catch (_) {
    } finally {
      setRunning(false);
    }
  };

  const handleMarkRead = async () => {
    try {
      await fetch(`${apiBase}/api/admin/ai-code-audit/mark-read`, { method: 'POST' });
      setReport((prev) => (prev ? { ...prev, unread: false } : prev));
      window.dispatchEvent(new CustomEvent('tp-audit-read-updated', { detail: { unread: false } }));
    } catch (_) {}
  };

  const podCls = isDark
    ? 'bg-[#121026]/92 border border-violet-500/25 text-white shadow-[0_14px_34px_-12px_rgba(0,0,0,0.65)]'
    : 'bg-white/95 border border-violet-200/80 text-[#1E1B4B] shadow-[0_14px_34px_-14px_rgba(109,40,217,0.16)]';

  const findings = Array.isArray(report?.findings) ? report.findings : [];
  const assignments = Array.isArray(report?.aiAssignments) ? report.aiAssignments : [];

  return (
    <div className={`rounded-[28px] p-5 sm:p-6 space-y-4 transition-colors ${podCls}`}>
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-black bg-violet-600/15 text-violet-600 dark:text-violet-300 border border-violet-400/30">
              <Clock size={12} /> 15-AI · প্রতি ২ দিনে ১ বার অটো লাইন-বাই-লাইন অডিট
            </span>
            {report?.unread && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-rose-500 text-white shadow-sm animate-pulse">
                <span className="w-2 h-2 rounded-full bg-white" /> NEW REPORT
              </span>
            )}
          </div>
          <h2 className={`text-base sm:text-lg font-black flex items-center gap-2 ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}>
            <Bug size={18} className="text-rose-500" /> 15-AI Line-by-Line Code Audit &amp; Bug Report
          </h2>
          <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            সর্বশেষ চেক: <b>{formatTimeAgo(report?.runAt)}</b> · পরবর্তী চেক: <b>{formatNextDue(report?.nextRunAt)}</b>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {report?.unread && (
            <button
              type="button"
              onClick={handleMarkRead}
              className="px-3.5 py-2 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <CheckCircle2 size={14} /> Mark Reviewed
            </button>
          )}
          <button
            type="button"
            onClick={handleRunNow}
            disabled={running}
            className="px-4 py-2 rounded-full bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#D946EF] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-md"
          >
            <RefreshCw size={13} className={running ? 'animate-spin' : ''} />
            {running ? '15 AIs Scanning...' : 'Run 15-AI Audit Now'}
          </button>
        </div>
      </div>

      {/* Compact Metric Strip (Single-Line Clean!) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className={`p-3 rounded-2xl border ${isDark ? 'bg-white/[0.04] border-white/10' : 'bg-[#F8F6FF] border-violet-100'}`}>
          <div className="text-[10px] font-bold opacity-65">FILES SCANNED</div>
          <div className="text-lg font-black mt-0.5">{report?.totalFilesScanned ?? 0}</div>
        </div>
        <div className={`p-3 rounded-2xl border ${isDark ? 'bg-white/[0.04] border-white/10' : 'bg-[#F8F6FF] border-violet-100'}`}>
          <div className="text-[10px] font-bold opacity-65">TOTAL LINES CHECKED</div>
          <div className="text-lg font-black mt-0.5">{Number(report?.totalLinesScanned || 0).toLocaleString()}</div>
        </div>
        <div className={`p-3 rounded-2xl border ${isDark ? 'bg-white/[0.04] border-white/10' : 'bg-[#F8F6FF] border-violet-100'}`}>
          <div className="text-[10px] font-bold opacity-65">CRITICAL / HIGH</div>
          <div className={`text-lg font-black mt-0.5 ${(report?.criticalCount || 0) + (report?.highCount || 0) > 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
            {(report?.criticalCount || 0)} / {(report?.highCount || 0)}
          </div>
        </div>
        <div className={`p-3 rounded-2xl border ${isDark ? 'bg-white/[0.04] border-white/10' : 'bg-[#F8F6FF] border-violet-100'}`}>
          <div className="text-[10px] font-bold opacity-65">TOTAL NOTES</div>
          <div className="text-lg font-black mt-0.5">{report?.totalFindings ?? 0}</div>
        </div>
      </div>

      {/* Caught Bugs / Errors / Attack Vectors with EXACT LINE NUMBERS */}
      {loading ? (
        <div className="py-6 text-center text-xs opacity-60">15-AI অডিট রিপোর্ট লোড হচ্ছে...</div>
      ) : findings.length === 0 ? (
        <div className={`p-4 rounded-2xl border flex items-center gap-3 ${isDark ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
          <ShieldCheck size={20} className="text-emerald-500 shrink-0" />
          <div className="text-xs font-bold">
            ১৫ জন AI মিলে মোট {Number(report?.totalLinesScanned || 0).toLocaleString()} লাইন চেক করেছে — কোনো ক্রিটিক্যাল বাগ, সিকিউরিটি হোল বা অ্যাটাক ঝুঁকি পাওয়া যায়নি!
          </div>
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
          {findings.map((f) => {
            const sevCls =
              f.severity === 'CRITICAL'
                ? 'bg-rose-500 text-white'
                : f.severity === 'HIGH'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-sky-500/20 text-sky-600 dark:text-sky-300 border border-sky-400/30';
            return (
              <div
                key={f.id}
                className={`p-3.5 rounded-2xl border space-y-2 ${isDark ? 'bg-white/[0.04] border-white/10' : 'bg-[#FAFAFF] border-violet-100'}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-black ${sevCls}`}>{f.severity}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-black bg-violet-500/15 text-violet-600 dark:text-violet-300 inline-flex items-center gap-1">
                      <FileCode2 size={11} /> {f.file} : Line {f.line}
                    </span>
                  </div>
                  <span className="text-[10.5px] font-bold opacity-70">Caught by {f.aiName} ({f.sector})</span>
                </div>
                <p className="text-xs font-bold">{f.detailBn}</p>
                {f.codeSnippet && (
                  <pre className={`p-2 rounded-xl text-[10.5px] font-mono overflow-x-auto ${isDark ? 'bg-black/40 text-violet-200' : 'bg-slate-900 text-emerald-300'}`}>
                    L{f.line}: {f.codeSnippet}
                  </pre>
                )}
                <p className="text-[11px] opacity-80">
                  <b>রিপেয়ার নোট:</b> {f.fixHintBn}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Expandable 15-AI Permanent 48-Hour Task List */}
      <div className={`pt-2 border-t ${isDark ? 'border-white/10' : 'border-violet-100'}`}>
        <button
          type="button"
          onClick={() => setShowTasks((v) => !v)}
          className="w-full flex items-center justify-between text-xs font-black py-1 cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Users size={14} className="text-violet-500" /> 15-AI Permanent 48h Code Audit Task Roster ({assignments.length}/15)
          </span>
          {showTasks ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>

        {showTasks && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 mt-3">
            {assignments.map((a) => (
              <div
                key={a.id}
                className={`p-3 rounded-2xl border text-[11px] space-y-1 ${isDark ? 'bg-white/[0.03] border-white/10' : 'bg-white border-violet-100'}`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-black truncate">{a.name}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-black shrink-0 ${
                      a.findingsCount > 0 ? 'bg-rose-500/20 text-rose-500' : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                    }`}
                  >
                    {a.findingsCount > 0 ? `${a.findingsCount} Caught` : 'CLEAN ✓'}
                  </span>
                </div>
                <div className="font-mono text-[10px] text-violet-500 truncate">
                  {a.file} {a.lineRange ? `(L${a.lineRange})` : ''} · {Number(a.linesScanned || 0).toLocaleString()} lines
                </div>
                <div className="opacity-70 text-[10.5px] leading-snug">{a.taskBn}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
