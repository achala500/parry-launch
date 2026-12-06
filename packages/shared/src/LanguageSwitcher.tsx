import { useEffect, useRef, useState } from 'react';
import { IconCheck, IconChevronDown, IconGlobe } from './icons';
import { SUPPORTED_LOCALES } from './i18n';
import type { Locale } from './types';

export interface LanguageSwitcherProps {
  locale: Locale;
  onChange: (next: Locale) => void;
  compact?: boolean;
  ariaLabel?: string;
}

export function LanguageSwitcher({
  locale,
  onChange,
  compact,
  ariaLabel = 'Language',
}: LanguageSwitcherProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const current = SUPPORTED_LOCALES.find((l) => l.code === locale) ?? SUPPORTED_LOCALES[0];

  useEffect(() => {
    const handleOutside = (ev: MouseEvent) => {
      if (ref.current && !ref.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
      <button
        type="button"
        className="parry-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${ariaLabel}: ${current.nativeName}`}
        data-track-id="language-switcher-toggle"
        onClick={() => setOpen((v) => !v)}
        style={{
          height: compact ? 32 : 36,
          padding: compact ? '0 8px' : '0 10px',
          gap: 6,
          backgroundColor: 'var(--s)',
          borderColor: 'var(--hairline-strong)',
          color: 'var(--ink)',
        }}
      >
        <IconGlobe size={15} />
        <span
          className="tabular"
          style={{
            fontSize: 11,
            fontWeight: 700,
            padding: '1px 5px',
            borderRadius: 6,
            backgroundColor: 'var(--s-low)',
            color: 'var(--ink)',
            border: '1px solid var(--hairline)',
          }}
        >
          {current.iso}
        </span>
        {!compact && <span style={{ fontSize: 12.5 }}>{current.nativeName}</span>}
        <span
          style={{
            display: 'inline-flex',
            color: 'var(--ink-2)',
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 160ms var(--ease-effect)',
          }}
        >
          <IconChevronDown size={13} />
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="parry-surface parry-enter"
          style={{
            position: 'absolute',
            right: 0,
            top: 'calc(100% + 6px)',
            zIndex: 95,
            minWidth: 196,
            padding: 6,
            borderRadius: 14,
            backgroundColor: 'var(--s)',
            border: '1px solid var(--hairline-strong)',
            boxShadow: '0 20px 44px rgba(0, 0, 0, 0.34)',
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
          }}
        >
          {SUPPORTED_LOCALES.map((opt) => {
            const active = opt.code === locale;
            return (
              <button
                key={opt.code}
                type="button"
                role="option"
                aria-selected={active}
                data-track-id={`language-select-${opt.code}`}
                onClick={() => {
                  onChange(opt.code);
                  setOpen(false);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  width: '100%',
                  height: 36,
                  padding: '0 10px',
                  borderRadius: 10,
                  border: active ? '1px solid var(--accent-border)' : '1px solid transparent',
                  backgroundColor: active ? 'var(--accent-tonal)' : 'transparent',
                  color: active ? 'var(--accent-text)' : 'var(--ink)',
                  fontWeight: active ? 600 : 500,
                  cursor: 'pointer',
                  fontSize: 13,
                  fontFamily: 'var(--font-sans)',
                  textAlign: 'left',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <span
                    className="tabular"
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      width: 26,
                      textAlign: 'center',
                      padding: '1px 0',
                      borderRadius: 5,
                      backgroundColor: 'var(--s-low)',
                      border: '1px solid var(--hairline)',
                      color: active ? 'var(--accent-text)' : 'var(--ink-2)',
                    }}
                  >
                    {opt.iso}
                  </span>
                  <span>{opt.nativeName}</span>
                </span>
                {active && <IconCheck size={14} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
