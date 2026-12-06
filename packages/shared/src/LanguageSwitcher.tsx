import { useEffect, useRef, useState } from 'react';
import { IconCheck, IconGlobe } from './icons';
import { SUPPORTED_LOCALES } from './i18n';
import type { Locale } from './types';

interface LanguageSwitcherProps {
  locale: Locale;
  onChange: (next: Locale) => void;
  compact?: boolean;
}

export function LanguageSwitcher({ locale, onChange, compact }: LanguageSwitcherProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const current = SUPPORTED_LOCALES.find((l) => l.code === locale) ?? SUPPORTED_LOCALES[0];

  useEffect(() => {
    const handleOutside = (ev: MouseEvent) => {
      if (ref.current && !ref.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block' }}>
      <button
        type="button"
        className="parry-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        data-track-id="language-switcher-toggle"
        onClick={() => setOpen((v) => !v)}
        style={{ height: compact ? 32 : 36, padding: '0 10px', gap: 6 }}
      >
        <IconGlobe size={15} />
        <span
          className="tabular"
          style={{
            fontSize: 11,
            fontWeight: 600,
            padding: '1px 5px',
            borderRadius: 6,
            backgroundColor: 'var(--s-low)',
            border: '1px solid var(--hairline)',
          }}
        >
          {current.iso}
        </span>
        {!compact && <span style={{ fontSize: 12.5 }}>{current.nativeName}</span>}
      </button>

      {open && (
        <div
          role="listbox"
          className="parry-surface parry-enter"
          style={{
            position: 'absolute',
            right: 0,
            top: 'calc(100% + 6px)',
            zIndex: 95,
            minWidth: 192,
            padding: 6,
            borderRadius: 14,
            boxShadow: '0 16px 36px rgba(0, 0, 0, 0.36)',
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
                  border: 'none',
                  backgroundColor: active ? 'var(--accent-tonal)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--ink)',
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
                      fontWeight: 600,
                      width: 24,
                      textAlign: 'center',
                      padding: '1px 0',
                      borderRadius: 5,
                      backgroundColor: 'var(--s-low)',
                      color: active ? 'var(--accent)' : 'var(--ink-2)',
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
