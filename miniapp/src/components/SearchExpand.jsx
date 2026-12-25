import React, { useRef, useEffect } from 'react';
import { Search, X } from 'lucide-react';

/**
 * SearchExpand — Premium 60 FPS "08 / 20 Layout Reflow — Search Expand" component.
 * Circular search icon smoothly unrolls into a glowing full pill input while
 * shifting neighboring header elements aside cleanly (works in Dark & Light mode).
 */
export default function SearchExpand({
  open,
  onOpenChange,
  value,
  onChange,
  placeholder = 'Search...',
  darkMode = false,
  lang = 'en',
  onTapSound,
  expandedHeight = 'h-9',
  collapsedSize = 'w-9 h-9',
  className = '',
  inputClassName = '',
}) {
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => {
        try { inputRef.current?.focus(); } catch (_) {}
      }, 160);
      return () => clearTimeout(t);
    }
  }, [open]);

  const handleToggleOpen = () => {
    if (typeof onTapSound === 'function') onTapSound();
    if (!open) {
      onOpenChange(true);
    }
  };

  const handleCloseOrClear = (e) => {
    e.stopPropagation();
    if (typeof onTapSound === 'function') onTapSound();
    if (value && value.length > 0) {
      onChange('');
      try { inputRef.current?.focus(); } catch (_) {}
    } else {
      onOpenChange(false);
    }
  };

  return (
    <div
      className={`relative flex items-center overflow-hidden rounded-full border transition-[flex-grow,width,background-color,border-color,box-shadow] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        open
          ? `flex-1 min-w-0 ${expandedHeight} ${
              darkMode
                ? 'bg-[#090F1D] border-violet-400/50 shadow-[0_0_0_1px_rgba(139,92,246,0.28),0_10px_28px_-10px_rgba(124,58,237,0.55)]'
                : 'bg-white border-violet-400/80 shadow-[0_0_0_1px_rgba(124,58,237,0.16),0_10px_24px_-12px_rgba(109,40,217,0.28)]'
            }`
          : `shrink-0 ${collapsedSize} ${
              darkMode
                ? 'bg-white/[0.04] border-white/[0.09] text-slate-300 hover:bg-white/[0.09]'
                : 'bg-violet-50/80 border-violet-200/80 text-[#6D28D9] hover:bg-violet-100/75 shadow-2xs'
            }`
      } ${className}`}
      style={{ willChange: 'flex-grow, width' }}
    >
      {/* Search Icon Button (always pinned cleanly at left) */}
      <button
        type="button"
        onClick={handleToggleOpen}
        aria-label={lang === 'bn' ? 'খুঁজুন' : 'Search'}
        title={lang === 'bn' ? 'খুঁজুন' : 'Search'}
        className={`flex items-center justify-center shrink-0 transition-all duration-300 cursor-pointer touch-manipulation ${
          open
            ? `w-9 ${expandedHeight} ${darkMode ? 'text-violet-300' : 'text-violet-600'}`
            : `w-full h-full active:scale-90`
        }`}
      >
        <Search size={15} strokeWidth={2.3} />
      </button>

      {/* Expanding Input Field */}
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        tabIndex={open ? 0 : -1}
        aria-hidden={!open}
        style={{ color: darkMode ? '#f8fafc' : '#0f172a' }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            onChange('');
            onOpenChange(false);
          }
        }}
        className={`bg-transparent outline-none text-[12.5px] font-semibold min-w-0 transition-[opacity,width,padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          darkMode ? 'placeholder:text-slate-500' : 'placeholder:text-slate-400'
        } ${
          open
            ? 'flex-1 w-full opacity-100 pr-1'
            : 'w-0 opacity-0 p-0 pointer-events-none'
        } ${inputClassName}`}
      />

      {/* Smoothly Unrolled Inline Close / Clear Button */}
      <button
        type="button"
        onClick={handleCloseOrClear}
        tabIndex={open ? 0 : -1}
        aria-hidden={!open}
        aria-label={value ? (lang === 'bn' ? 'মুছুন' : 'Clear search') : (lang === 'bn' ? 'বন্ধ করুন' : 'Close search')}
        className={`mr-1 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          open
            ? `w-6.5 h-6.5 opacity-100 scale-100 active:scale-90 ${
                darkMode
                  ? 'bg-white/[0.1] text-slate-200 hover:bg-white/[0.18]'
                  : 'bg-violet-100/90 text-violet-700 hover:bg-violet-200/80'
              }`
            : 'w-0 h-0 opacity-0 scale-50 pointer-events-none mr-0'
        }`}
      >
        <X size={12.5} strokeWidth={2.6} />
      </button>
    </div>
  );
}
