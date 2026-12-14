import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Share2,
  Sparkles,
  Palette,
  ChevronLeft,
  Upload,
  Image as ImageIcon,
  RotateCcw,
  Loader2,
  X,
  Check,
  ExternalLink,
  AlertCircle
} from 'lucide-react';

const PRESET_BANNERS = [
  {
    id: 'giveaway',
    labelEn: 'Mystery Box',
    labelBn: 'মিস্ট্রি বক্স',
    url: '/app/trustpay-gift-giveaway-banner.jpg?v=1'
  },
  {
    id: 'redeem',
    labelEn: 'Gold Drop',
    labelBn: 'গোল্ড ড্রপ',
    url: '/app/trustpay-redeem-drop-banner.jpg?v=1'
  }
];

function compressImageToBannerDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        try {
          const targetW = 1280;
          const targetH = 720;
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#090D1D';
          ctx.fillRect(0, 0, targetW, targetH);

          // Center-crop cover fit into crisp 16:9 Telegram card banner
          const scale = Math.max(targetW / img.width, targetH / img.height);
          const drawW = img.width * scale;
          const drawH = img.height * scale;
          const dx = (targetW - drawW) / 2;
          const dy = (targetH - drawH) / 2;
          ctx.drawImage(img, dx, dy, drawW, drawH);

          let dataUrl = canvas.toDataURL('image/jpeg', 0.84);
          // Re-encode at slightly lower quality if over ~480KB so Telegram fetches fast
          if (dataUrl.length > 620000) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.70);
          }
          resolve(dataUrl);
        } catch (err) {
          reject(err);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function buildDefaults(gift, lang) {
  const noteLine = gift?.note ? `💬 “${gift.note}”\n\n` : '';
  return {
    presetBanner: 'giveaway',
    customImageDataUrl: '',
    title: '🎁 Trust Pay — Mystery Giveaway!',
    body: lang === 'bn'
      ? `✨ সবার জন্য স্পেশাল সারপ্রাইজ গিভঅ্যাওয়ে গিফট বক্স!\n\n${noteLine}👇 নিচের Claim Bonus বাটনে ক্লিক করে এখনই আপনার বোনাস ক্লেইম করুন!`
      : `✨ A special surprise giveaway gift box is waiting for you!\n\n${noteLine}👇 Tap the Claim Bonus button below to open & claim instantly!`,
    buttonText: '🎁 Claim Bonus',
    showSpots: true,
    showPasswordBadge: Boolean(gift?.hasPassword)
  };
}

/**
 * 2-Option Share Choice Modal (Default Quick Share vs Custom Card Studio)
 * + Full-Screen Live-Preview Custom Share Card Designer
 */
export default function GiftShareStudio({
  gift,
  darkMode = false,
  lang = 'en',
  sharing = false,
  onClose,
  onShareDefault,
  onShareCustom
}) {
  const [mode, setMode] = useState('choose'); // 'choose' | 'studio'
  const [form, setForm] = useState(() => buildDefaults(gift, lang));
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef(null);
  const studioScrollRef = useRef(null);

  // Lock underlying page scroll while Share Picker or Custom Card Studio is open (zero scroll bleed / rubber-band flicker)
  useEffect(() => {
    if (!gift) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [Boolean(gift)]);

  // One-time smooth auto-scroll to the editor section at the bottom when user opens Custom Card Studio
  useEffect(() => {
    if (mode !== 'studio') return;
    const timer = setTimeout(() => {
      const el = studioScrollRef.current;
      if (el) {
        el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [mode]);

  if (!gift) return null;

  const brandGrad = 'linear-gradient(100deg, #6D28D9 0%, #8B5CF6 48%, #D946EF 100%)';
  const activeBannerSrc = form.customImageDataUrl
    || PRESET_BANNERS.find((p) => p.id === form.presetBanner)?.url
    || PRESET_BANNERS[0].url;

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError(lang === 'bn' ? 'শুধুমাত্র ছবি (JPG/PNG/WebP) সিলেক্ট করুন।' : 'Please select a valid image file (JPG/PNG/WebP).');
      return;
    }
    setUploadError('');
    setUploading(true);
    try {
      const compressed = await compressImageToBannerDataUrl(file);
      setForm((prev) => ({ ...prev, customImageDataUrl: compressed, presetBanner: 'custom' }));
    } catch (err) {
      setUploadError(err.message || (lang === 'bn' ? 'ছবি প্রসেস করা যায়নি।' : 'Could not process image.'));
    } finally {
      setUploading(false);
    }
  };

  const handleTriggerCustomShare = () => {
    if (sharing) return;
    onShareCustom(gift, {
      title: form.title.trim() || '🎁 Trust Pay — Mystery Giveaway!',
      body: form.body.trim(),
      buttonText: form.buttonText.trim() || '🎁 Claim Bonus',
      showSpots: form.showSpots,
      showPasswordBadge: form.showPasswordBadge,
      presetBanner: form.presetBanner,
      customImageDataUrl: form.customImageDataUrl || ''
    });
  };

  const nowTimeStr = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  // ==================== VIEW 1: 2-OPTION SHARE MODE PICKER ====================
  if (mode === 'choose') {
    return createPortal(
      <div
        role="dialog"
        aria-modal="true"
        data-tp-no-roller="1"
        className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center p-3.5"
        style={{ WebkitTapHighlightColor: 'transparent' }}
      >
        <style>{`
          @keyframes tpSheetPopIn {
            0% { opacity: 0; transform: translate3d(0, 14px, 0) scale(0.985); }
            100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
          }
          .tp-sheet-pop {
            animation: tpSheetPopIn 180ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
            will-change: transform, opacity;
            backface-visibility: hidden;
          }
        `}</style>
        {/* Solid translucent scrim without backdrop-filter (eliminates Android WebView strobe/lighting glitch over animated snowfall!) */}
        <div
          className="fixed inset-0 bg-slate-950/65"
          onClick={() => !sharing && onClose()}
        />
        <div
          className={`tp-sheet-pop relative z-10 w-full max-w-sm rounded-[28px] border p-5 space-y-3.5 ${
            darkMode
              ? 'bg-[#0E1528] border-violet-400/25 text-white shadow-[0_24px_60px_rgba(0,0,0,0.78)]'
              : 'bg-white border-violet-200 text-[#1E1B4B] shadow-[0_24px_60px_rgba(109,40,217,0.22)]'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span
                className="w-9 h-9 rounded-2xl flex items-center justify-center text-white shadow-md"
                style={{ background: brandGrad }}
              >
                <Share2 size={16} strokeWidth={2.4} />
              </span>
              <div>
                <h3 className="text-[15px] font-black leading-tight">
                  {lang === 'bn' ? 'গিফট কার্ড শেয়ার করুন' : 'Share Gift Card'}
                </h3>
                <p className={`text-[11px] font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {lang === 'bn' ? 'কিভাবে শেয়ার করতে চান বেছে নিন' : 'Choose how you want to share'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => !sharing && onClose()}
              className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer active:scale-90 ${
                darkMode ? 'bg-white/10 text-slate-300' : 'bg-slate-100 text-slate-600'
              }`}
            >
              <X size={15} />
            </button>
          </div>

          <div className="space-y-2.5">
            {/* Option 1: Default Instant Share */}
            <button
              type="button"
              disabled={sharing}
              onClick={() => onShareDefault(gift)}
              className={`w-full p-3.5 rounded-2xl border text-left flex items-center gap-3 cursor-pointer active:scale-[0.98] transition disabled:opacity-60 ${
                darkMode
                  ? 'bg-violet-500/12 border-violet-400/30 hover:bg-violet-500/18'
                  : 'bg-violet-50/75 border-violet-200 hover:bg-violet-50'
              }`}
            >
              <span
                className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
                style={{ background: brandGrad }}
              >
                {sharing ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-nowrap">
                  <p className="text-[13px] font-black leading-tight whitespace-nowrap truncate">
                    {lang === 'bn' ? 'ডিফল্ট কার্ড শেয়ার' : 'Default Quick Share'}
                  </p>
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/15 text-emerald-500 whitespace-nowrap shrink-0">
                    {lang === 'bn' ? '১ ট্যাপ' : '1-Tap'}
                  </span>
                </div>
                <p className={`text-[11px] font-medium mt-0.5 leading-snug ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  {lang === 'bn'
                    ? 'TrustPay-এর রেডিমেড প্রিমিয়াম গিভঅ্যাওয়ে কার্ড সরাসরি শেয়ার করুন।'
                    : 'Instantly share the ready-made TrustPay Mystery Giveaway card.'}
                </p>
              </div>
            </button>

            {/* Option 2: Open Custom Card Designer Page */}
            <button
              type="button"
              disabled={sharing}
              onClick={() => setMode('studio')}
              className={`w-full p-3.5 rounded-2xl border text-left flex items-center gap-3 cursor-pointer active:scale-[0.98] transition disabled:opacity-60 ${
                darkMode
                  ? 'bg-white/[0.04] border-white/[0.12] hover:bg-white/[0.08]'
                  : 'bg-white border-slate-200 hover:border-violet-300 shadow-xs'
              }`}
            >
              <span className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm bg-gradient-to-br from-amber-500 via-orange-500 to-fuchsia-600">
                <Palette size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-nowrap">
                  <p className="text-[13px] font-black leading-tight whitespace-nowrap truncate">
                    {lang === 'bn' ? 'কাস্টম কার্ড ডিজাইন' : 'Customize Card'}
                  </p>
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-500/15 text-amber-500 whitespace-nowrap shrink-0">
                    {lang === 'bn' ? 'স্টুডিও' : 'Studio'}
                  </span>
                </div>
                <p className={`text-[11px] font-medium mt-0.5 leading-snug ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                  {lang === 'bn'
                    ? 'নিজের ছবি, টাইটেল, লেখা ও বাটন এডিট করে লাইভ প্রিভিউ দেখে শেয়ার করুন।'
                    : 'Upload your own banner photo, edit text & button with live preview.'}
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  // ==================== VIEW 2: FULL-SCREEN CUSTOM CARD DESIGNER PAGE ====================
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      data-tp-no-roller="1"
      style={{ WebkitTapHighlightColor: 'transparent' }}
      className={`fixed inset-0 z-[140] flex flex-col overflow-hidden ${
        darkMode ? 'bg-[#070B16] text-white' : 'bg-[#F6F5FF] text-[#1E1B4B]'
      }`}
    >
      {/* Top Studio Header */}
      <div
        className={`shrink-0 flex items-center justify-between px-4 py-3 border-b ${
          darkMode ? 'bg-[#0C1222]/95 border-white/[0.08]' : 'bg-white/95 border-violet-200/70'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => !sharing && onClose()}
            className={`w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer active:scale-90 ${
              darkMode ? 'bg-white/[0.06] border-white/10 text-white' : 'bg-violet-50 border-violet-200 text-[#6D28D9]'
            }`}
            aria-label="Back"
          >
            <ChevronLeft size={18} />
          </button>
          <div>
            <h2 className="text-[14.5px] font-black leading-tight">
              {lang === 'bn' ? 'কাস্টম কার্ড স্টুডিও' : 'Custom Card Studio'}
            </h2>
            <p className={`text-[10.5px] font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {lang === 'bn' ? 'লাইভ প্রিভিউ • হুবহু এই কার্ডটিই শেয়ার হবে' : 'Live Preview • Exact card will be shared'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setForm(buildDefaults(gift, lang));
            setUploadError('');
          }}
          className={`h-8 px-2.5 rounded-full text-[11px] font-extrabold border flex items-center gap-1 cursor-pointer active:scale-95 ${
            darkMode ? 'bg-white/[0.05] border-white/10 text-slate-300' : 'bg-white border-violet-200 text-slate-600'
          }`}
        >
          <RotateCcw size={12} />
          <span>{lang === 'bn' ? 'রিসেট' : 'Reset'}</span>
        </button>
      </div>

      {/* Scrollable Studio Body */}
      <div ref={studioScrollRef} className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4 max-w-md w-full mx-auto">
        {/* LIVE TELEGRAM MESSAGE PREVIEW */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10.5px] font-black uppercase tracking-[0.14em] text-violet-400">
              {lang === 'bn' ? 'লাইভ টেলিগ্রাম প্রিভিউ' : 'Live Telegram Preview'}
            </span>
            <span className="text-[10px] font-mono font-bold text-slate-400">{gift.code}</span>
          </div>

          <div className="rounded-[22px] p-3 bg-[#0E1621] border border-white/[0.08] shadow-xl space-y-1.5">
            {/* Telegram Bubble */}
            <div className="rounded-[16px] overflow-hidden bg-[#182533] border border-white/[0.06] text-white">
              <div className="px-3 pt-2 pb-1.5 text-[11.5px] font-bold text-[#64B5F6]">
                via @TrustPay_app
              </div>

              {/* 16:9 Live Banner Preview */}
              <div className="relative w-full aspect-[16/9] bg-[#0B1020] overflow-hidden">
                <img
                  src={activeBannerSrc}
                  alt="Share Card Banner"
                  className="w-full h-full object-cover"
                />
                {uploading && (
                  <div className="absolute inset-0 bg-slate-950/70 flex items-center justify-center gap-2 text-xs font-bold text-white">
                    <Loader2 size={16} className="animate-spin" />
                    <span>{lang === 'bn' ? 'ছবি অপ্টিমাইজ হচ্ছে...' : 'Optimizing photo...'}</span>
                  </div>
                )}
              </div>

              {/* Live Formatted Caption */}
              <div className="p-3 text-[12.5px] leading-relaxed space-y-1.5 break-words">
                <p className="font-bold text-white">
                  {form.title || '🎁 Trust Pay — Mystery Giveaway!'}
                </p>
                {form.body && (
                  <p className="text-slate-200 whitespace-pre-wrap text-[12px]">
                    {form.body}
                  </p>
                )}
                {(form.showSpots || (form.showPasswordBadge && gift.hasPassword)) && (
                  <div className="pt-1 space-y-0.5 text-[12px]">
                    {form.showSpots && (
                      <p>
                        👥 <span className="font-bold">Total Spots:</span>{' '}
                        <code className="px-1 py-0.5 rounded bg-black/30 text-sky-300 font-mono text-[11px]">
                          {gift.maxUsers} Users
                        </code>
                      </p>
                    )}
                    {form.showPasswordBadge && gift.hasPassword && (
                      <p className="font-bold text-amber-300">🔐 Password Protected</p>
                    )}
                  </div>
                )}
                <div className="text-right text-[10px] text-slate-400/80 pt-0.5">{nowTimeStr}</div>
              </div>
            </div>

            {/* Live Native Telegram URL Button Preview */}
            <div className="relative h-10 rounded-[12px] bg-[#2B3B4E]/95 border border-white/[0.08] flex items-center justify-center text-[13px] font-bold text-white">
              <span className="truncate px-7">{form.buttonText || '🎁 Claim Bonus'}</span>
              <ExternalLink size={11} className="absolute right-2.5 top-2 text-slate-300/70" />
            </div>
          </div>
        </div>

        {/* BANNER IMAGE SELECTOR + GALLERY UPLOAD */}
        <div
          className={`rounded-[22px] border p-3.5 space-y-2.5 ${
            darkMode ? 'bg-[#0F1629] border-white/[0.09]' : 'bg-white border-violet-200/80 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-black flex items-center gap-1.5">
              <ImageIcon size={14} className="text-violet-500" />
              <span>{lang === 'bn' ? 'কার্ডের ব্যানার ছবি' : 'Card Banner Image'}</span>
            </span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={{ background: brandGrad }}
              className="h-8 px-3 rounded-full text-white text-[11px] font-black flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-sm"
            >
              <Upload size={12.5} />
              <span>{lang === 'bn' ? 'নিজের ছবি দিন' : 'Upload Photo'}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            {PRESET_BANNERS.map((preset) => {
              const selected = !form.customImageDataUrl && form.presetBanner === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setForm((prev) => ({ ...prev, presetBanner: preset.id, customImageDataUrl: '' }));
                    setUploadError('');
                  }}
                  className={`relative rounded-xl overflow-hidden border-2 transition cursor-pointer active:scale-95 ${
                    selected
                      ? 'border-violet-500 shadow-md'
                      : (darkMode ? 'border-white/10 opacity-75' : 'border-slate-200 opacity-85')
                  }`}
                >
                  <img src={preset.url} alt={preset.labelEn} className="w-full aspect-[16/9] object-cover" />
                  <span className="block py-1 text-[10px] font-extrabold text-center truncate px-1">
                    {lang === 'bn' ? preset.labelBn : preset.labelEn}
                  </span>
                  {selected && (
                    <span className="absolute top-1 right-1 w-4.5 h-4.5 rounded-full bg-violet-600 text-white flex items-center justify-center">
                      <Check size={10} strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`relative rounded-xl overflow-hidden border-2 border-dashed flex flex-col items-center justify-center min-h-[70px] cursor-pointer active:scale-95 transition ${
                form.customImageDataUrl
                  ? 'border-emerald-500'
                  : (darkMode ? 'border-white/20 bg-white/[0.03] text-slate-300' : 'border-violet-300 bg-violet-50/50 text-violet-600')
              }`}
            >
              {form.customImageDataUrl ? (
                <>
                  <img src={form.customImageDataUrl} alt="Custom" className="w-full aspect-[16/9] object-cover" />
                  <span className="block py-1 text-[10px] font-extrabold text-emerald-500">
                    {lang === 'bn' ? 'কাস্টম ছবি' : 'Custom'}
                  </span>
                  <span className="absolute top-1 right-1 w-4.5 h-4.5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                    <Check size={10} strokeWidth={3} />
                  </span>
                </>
              ) : (
                <>
                  <Upload size={16} className="mb-1" />
                  <span className="text-[10px] font-extrabold">
                    {lang === 'bn' ? 'গ্যালারি' : 'Gallery'}
                  </span>
                </>
              )}
            </button>
          </div>

          {uploadError && (
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-500">
              <AlertCircle size={13} className="shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}
        </div>

        {/* TEXT & BUTTON FIELDS */}
        <div
          className={`rounded-[22px] border p-3.5 space-y-3 ${
            darkMode ? 'bg-[#0F1629] border-white/[0.09]' : 'bg-white border-violet-200/80 shadow-xs'
          }`}
        >
          <div className="space-y-1">
            <label className={`text-[10.5px] font-extrabold uppercase tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {lang === 'bn' ? 'কার্ড টাইটেল' : 'Card Title'}
            </label>
            <input
              type="text"
              maxLength={90}
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="🎁 Trust Pay — Mystery Giveaway!"
              className={`w-full h-10 px-3 rounded-xl border text-[13px] font-bold outline-none transition ${
                darkMode
                  ? 'bg-[#141D35] border-white/10 text-white focus:border-violet-400'
                  : 'bg-violet-50/40 border-violet-200 text-[#1E1B4B] focus:border-violet-500 focus:bg-white'
              }`}
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className={`text-[10.5px] font-extrabold uppercase tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {lang === 'bn' ? 'মেসেজ / ক্যাপশন' : 'Message Caption'}
              </label>
              <span className="text-[10px] font-mono text-slate-400">{form.body.length}/520</span>
            </div>
            <textarea
              rows={3}
              maxLength={520}
              value={form.body}
              onChange={(e) => setForm((prev) => ({ ...prev, body: e.target.value }))}
              placeholder={lang === 'bn' ? 'আপনার গিভঅ্যাওয়ে মেসেজ লিখুন...' : 'Write your giveaway caption...'}
              className={`w-full p-3 rounded-xl border text-[12.5px] font-semibold outline-none resize-none transition ${
                darkMode
                  ? 'bg-[#141D35] border-white/10 text-white focus:border-violet-400'
                  : 'bg-violet-50/40 border-violet-200 text-[#1E1B4B] focus:border-violet-500 focus:bg-white'
              }`}
            />
          </div>

          <div className="space-y-1">
            <label className={`text-[10.5px] font-extrabold uppercase tracking-wider ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              {lang === 'bn' ? 'বাটনের লেখা (লিংক অটো যুক্ত থাকবে)' : 'Button Label (Gift link auto-attached)'}
            </label>
            <input
              type="text"
              maxLength={36}
              value={form.buttonText}
              onChange={(e) => setForm((prev) => ({ ...prev, buttonText: e.target.value }))}
              placeholder="🎁 Claim Bonus"
              className={`w-full h-10 px-3 rounded-xl border text-[13px] font-bold outline-none transition ${
                darkMode
                  ? 'bg-[#141D35] border-white/10 text-white focus:border-violet-400'
                  : 'bg-violet-50/40 border-violet-200 text-[#1E1B4B] focus:border-violet-500 focus:bg-white'
              }`}
            />
          </div>

          {/* Toggle Pills */}
          <div className="flex items-center gap-2 flex-wrap pt-0.5">
            <button
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, showSpots: !prev.showSpots }))}
              className={`h-8 px-3 rounded-full text-[11px] font-extrabold border flex items-center gap-1.5 cursor-pointer transition ${
                form.showSpots
                  ? 'bg-violet-600 border-violet-500 text-white'
                  : (darkMode ? 'bg-white/[0.05] border-white/10 text-slate-400' : 'bg-slate-100 border-slate-200 text-slate-500')
              }`}
            >
              {form.showSpots && <Check size={12} />}
              <span>{lang === 'bn' ? 'মোট স্পট দেখাও' : 'Show Total Spots'}</span>
            </button>

            {gift.hasPassword && (
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, showPasswordBadge: !prev.showPasswordBadge }))}
                className={`h-8 px-3 rounded-full text-[11px] font-extrabold border flex items-center gap-1.5 cursor-pointer transition ${
                  form.showPasswordBadge
                    ? 'bg-amber-500 border-amber-400 text-white'
                    : (darkMode ? 'bg-white/[0.05] border-white/10 text-slate-400' : 'bg-slate-100 border-slate-200 text-slate-500')
                }`}
              >
                {form.showPasswordBadge && <Check size={12} />}
                <span>{lang === 'bn' ? 'পাসওয়ার্ড ব্যাজ' : 'Password Badge'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Sticky Bottom Share Action Bar */}
      <div
        className={`shrink-0 px-4 py-3 border-t max-w-md w-full mx-auto ${
          darkMode ? 'bg-[#0C1222]/98 border-white/[0.08]' : 'bg-white/98 border-violet-200/70'
        }`}
      >
        <button
          type="button"
          disabled={sharing || uploading}
          onClick={handleTriggerCustomShare}
          style={{
            background: brandGrad,
            boxShadow: '0 12px 26px -8px rgba(139,92,246,0.65)'
          }}
          className="w-full h-12 rounded-full text-white text-[14px] font-black flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition disabled:opacity-65"
        >
          {sharing ? <Loader2 size={17} className="animate-spin" /> : <Share2 size={16} />}
          <span>{lang === 'bn' ? 'এই কাস্টম কার্ডটি শেয়ার করুন' : 'Share This Custom Card'}</span>
        </button>
      </div>
    </div>,
    document.body
  );
}
