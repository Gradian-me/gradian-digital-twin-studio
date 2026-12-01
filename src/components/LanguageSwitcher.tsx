import React, { useEffect, useRef, useState } from 'react';
import { Check, Globe } from 'lucide-react';
import { useI18n } from '../store/useI18nStore';

interface LanguageSwitcherProps {
  /** Compact icon+code pill for mobile/dense toolbars; segmented for desktop/headers */
  variant?: 'compact' | 'pill' | 'menu';
  className?: string;
}

/**
 * Extensible Language Switcher (`EN` / `فا` and any registered future locale).
 * - When 2 languages are registered, `compact` toggles instantly on click while `menu`
 *   opens a clean dropdown listing all registered locales.
 * - When 3+ languages are registered, all variants automatically open the dropdown selector.
 */
export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  variant = 'compact',
  className = '',
}) => {
  const { language, descriptor, languages, setLanguage, toggleLanguage, t } = useI18n();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onDocDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDocDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const useDirectToggle = variant !== 'menu' && languages.length === 2;

  if (variant === 'pill' && languages.length === 2) {
    return (
      <div
        className={`inline-flex items-center p-0.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-[#18181F] shrink-0 ${className}`}
        role="group"
        aria-label={t.common.switchLanguage}
      >
        {languages.map((lang) => {
          const active = lang.code === language;
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => setLanguage(lang.code)}
              title={`${lang.name} (${lang.nativeName})`}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                lang.fontClass
              } ${
                active
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {lang.shortLabel}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div ref={wrapRef} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        onClick={() => {
          if (useDirectToggle) {
            toggleLanguage();
          } else {
            setOpen((v) => !v);
          }
        }}
        title={`${t.common.switchLanguage} (${descriptor.nativeName})`}
        aria-label={t.common.switchLanguage}
        className={`flex items-center justify-center gap-1 h-9 px-2 rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
          language === 'fa'
            ? 'border-violet-500/70 bg-violet-500/15 text-violet-700 dark:text-violet-200'
            : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#18181F] text-zinc-700 dark:text-zinc-200 hover:border-violet-500'
        }`}
      >
        <Globe className="w-3.5 h-3.5 text-violet-500 shrink-0" />
        <span className={`text-[11px] font-bold leading-none ${descriptor.fontClass}`}>
          {descriptor.shortLabel}
        </span>
      </button>

      {open && (
        <div
          className="absolute top-11 end-0 z-50 w-44 max-w-[calc(100vw-24px)] p-1.5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#13131A] shadow-2xl"
          role="menu"
        >
          <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            {t.common.language}
          </div>
          {languages.map((lang) => {
            const active = lang.code === language;
            return (
              <button
                key={lang.code}
                type="button"
                role="menuitem"
                onClick={() => {
                  setLanguage(lang.code);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                  active
                    ? 'bg-violet-600/15 text-violet-700 dark:text-violet-200 font-semibold'
                    : 'text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                <span className={`flex items-center gap-2 ${lang.fontClass}`}>
                  <span className="inline-flex items-center justify-center w-6 h-5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-[10px] font-bold">
                    {lang.shortLabel}
                  </span>
                  <span>{lang.nativeName}</span>
                </span>
                {active && <Check className="w-3.5 h-3.5 text-violet-500 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
