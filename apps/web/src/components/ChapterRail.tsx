import { useEffect, useState } from 'react';

export interface ChapterItem {
  id: string;
  label: string;
}

interface ChapterRailProps {
  chapters: ChapterItem[];
}

export function ChapterRail({ chapters }: ChapterRailProps) {
  const [activeId, setActiveId] = useState<string>(chapters[0]?.id ?? 'hero');

  useEffect(() => {
    const updateActive = () => {
      let best = chapters[0]?.id ?? 'hero';
      for (const ch of chapters) {
        const el = document.getElementById(ch.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= window.innerHeight * 0.42) {
          best = ch.id;
        }
      }
      setActiveId(best);
    };

    updateActive();
    window.addEventListener('scroll', updateActive, { passive: true });
    return () => window.removeEventListener('scroll', updateActive);
  }, [chapters]);

  return (
    <aside
      className="parry-chapter-rail"
      aria-label="Page sections"
      style={{
        position: 'fixed',
        right: 22,
        top: '50%',
        transform: 'translateY(-50%)',
        zIndex: 35,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: 10,
      }}
    >
      <style>{`
        @media (max-width: 1280px) {
          .parry-chapter-rail { display: none !important; }
        }
      `}</style>
      {chapters.map((ch) => {
        const active = activeId === ch.id;
        return (
          <a
            key={ch.id}
            href={`#${ch.id}`}
            onClick={(e) => {
              e.preventDefault();
              const target = document.getElementById(ch.id);
              target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              textDecoration: 'none',
              color: active ? 'var(--ink)' : 'var(--ink-2)',
              fontSize: 11.5,
              fontWeight: active ? 600 : 500,
              opacity: active ? 1 : 0.6,
              transition: 'opacity 180ms ease, color 180ms ease',
            }}
          >
            <span>{ch.label}</span>
            <span
              style={{
                width: active ? 18 : 8,
                height: 2,
                borderRadius: 9999,
                backgroundColor: active ? 'var(--accent)' : 'var(--hairline-strong)',
                transition: 'width 200ms ease, background-color 200ms ease',
              }}
            />
          </a>
        );
      })}
    </aside>
  );
}
