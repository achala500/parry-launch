import { IconCheck, ParryMark, type TranslationKey } from '@parry/shared';

export interface BootStep {
  id: 'engine' | 'monitor' | 'session' | 'updater';
  labelKey: TranslationKey;
  status: 'pending' | 'running' | 'done';
}

interface BootSplashProps {
  steps: BootStep[];
  fading: boolean;
  t: (key: TranslationKey) => string;
}

export function BootSplash({ steps, fading, t }: BootSplashProps) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        backgroundColor: 'var(--canvas)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: fading ? 0 : 1,
        transform: fading ? 'scale(0.985)' : 'scale(1)',
        transition: 'opacity 260ms var(--ease-effect), transform 260ms var(--spring-fluid)',
        pointerEvents: fading ? 'none' : 'auto',
      }}
    >
      <div style={{ width: 340, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}>
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: 18,
            backgroundColor: 'var(--s)',
            border: '1px solid var(--hairline-strong)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--accent)',
          }}
        >
          <ParryMark size={34} />
        </div>

        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: '0.12em', color: 'var(--ink)' }}>
            {t('brand')}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 4 }}>
            {t('tagline')}
          </div>
        </div>

        <div
          className="parry-surface-low"
          style={{ width: '100%', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          {steps.map((step) => (
            <div
              key={step.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 13,
                color: step.status === 'pending' ? 'var(--ink-2)' : 'var(--ink)',
              }}
            >
              <span>{t(step.labelKey)}</span>
              <span
                className="tabular"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12,
                  color:
                    step.status === 'done'
                      ? 'var(--status-active)'
                      : step.status === 'running'
                        ? 'var(--accent)'
                        : 'var(--ink-2)',
                }}
              >
                {step.status === 'done' ? (
                  <>
                    <IconCheck size={14} />
                    {t('bootReady')}
                  </>
                ) : step.status === 'running' ? (
                  '...'
                ) : (
                  '—'
                )}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
