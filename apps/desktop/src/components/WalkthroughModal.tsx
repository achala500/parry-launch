import { useEffect, useMemo, useState } from 'react';
import {
  IconCheck,
  IconCpu,
  IconShield,
  ParryMark,
  formatLocaleNumber,
  type EnforcementPolicy,
  type Locale,
  type ProcessEntry,
  type TranslateFn,
} from '@parry/shared';
import { createDesktopExtraTranslator } from '../desktopI18n';

interface WalkthroughModalProps {
  open: boolean;
  isSignedIn: boolean;
  processes: ProcessEntry[];
  baselinePolicy: EnforcementPolicy;
  locale: Locale;
  t: TranslateFn;
  onScanProcesses: () => void;
  onUpdateBaseline: (blocked: string[]) => void;
  onOpenAuth: () => void;
  onStepChange: (step: number) => void;
  onFinish: () => void;
}

export function WalkthroughModal({
  open,
  isSignedIn,
  processes,
  baselinePolicy,
  locale,
  t,
  onScanProcesses,
  onUpdateBaseline,
  onOpenAuth,
  onStepChange,
  onFinish,
}: WalkthroughModalProps) {
  const dx = useMemo(() => createDesktopExtraTranslator(locale), [locale]);
  const [step, setStep] = useState(1);
  const [procText, setProcText] = useState(baselinePolicy.blockedProcesses.join(', '));

  useEffect(() => {
    setProcText(baselinePolicy.blockedProcesses.join(', '));
  }, [baselinePolicy.id, baselinePolicy.blockedProcesses]);

  if (!open) return null;

  const go = (next: number) => {
    setStep(next);
    onStepChange(next);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        backgroundColor: 'rgba(9, 10, 13, 0.78)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        className="parry-surface parry-enter"
        style={{ width: '100%', maxWidth: 540, padding: 28, display: 'flex', flexDirection: 'column', gap: 20 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ParryMark size={22} />
            <span className="tabular" style={{ fontSize: 12, color: 'var(--ink-2)' }}>
              {formatLocaleNumber(locale, step, 0)} / {formatLocaleNumber(locale, 4, 0)}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {[1, 2, 3, 4].map((idx) => (
              <span
                key={idx}
                style={{
                  width: idx === step ? 24 : 8,
                  height: 6,
                  borderRadius: 9999,
                  backgroundColor: idx <= step ? 'var(--accent)' : 'var(--s-high)',
                  transition: 'width 200ms var(--spring-fluid)',
                }}
              />
            ))}
          </div>
        </div>

        {step === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>{t('walkthroughStep1Title')}</h2>
            <p style={{ margin: 0, color: 'var(--ink-2)', fontSize: 13.5 }}>{t('walkthroughStep1Desc')}</p>
            <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
              <button type="button" className="parry-btn parry-btn-primary" onClick={onOpenAuth}>
                {isSignedIn ? t('verified') : t('signIn')}
              </button>
              <button type="button" className="parry-btn" onClick={() => go(2)}>
                {t('continueLocally')}
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>{t('walkthroughStep2Title')}</h2>
            <p style={{ margin: 0, color: 'var(--ink-2)', fontSize: 13.5 }}>{t('walkthroughStep2Desc')}</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <button type="button" className="parry-btn parry-btn-primary" onClick={onScanProcesses}>
                <IconCpu size={15} />
                {t('scanProcesses')}
              </button>
              <span className="tabular" style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                {formatLocaleNumber(locale, processes.length, 0)} {dx('appsDetected')}
              </span>
            </div>
          </div>
        )}

        {step === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>{t('walkthroughStep3Title')}</h2>
            <p style={{ margin: 0, color: 'var(--ink-2)', fontSize: 13.5 }}>{t('walkthroughStep3Desc')}</p>
            <textarea
              data-no-track="true"
              className="parry-textarea tabular"
              value={procText}
              onChange={(e) => setProcText(e.target.value)}
            />
          </div>
        )}

        {step === 4 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>{t('walkthroughStep4Title')}</h2>
            <p style={{ margin: 0, color: 'var(--ink-2)', fontSize: 13.5 }}>{t('walkthroughStep4Desc')}</p>
            <div
              className="parry-surface-low"
              style={{ padding: 14, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <IconShield size={15} />
                <span>
                  {t('navFocus')} · {t('navPolicies')} · {t('navTelemetry')}
                </span>
              </div>
            </div>
          </div>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            paddingTop: 8,
            borderTop: '1px solid var(--hairline)',
          }}
        >
          <button
            type="button"
            className="parry-btn parry-btn-ghost"
            disabled={step === 1}
            onClick={() => go(step - 1)}
          >
            {t('previousStep')}
          </button>

          {step < 4 ? (
            <button
              type="button"
              className="parry-btn parry-btn-primary"
              onClick={() => {
                if (step === 3) {
                  onUpdateBaseline(
                    procText
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  );
                }
                go(step + 1);
              }}
            >
              {t('nextStep')}
            </button>
          ) : (
            <button type="button" className="parry-btn parry-btn-primary" onClick={onFinish}>
              <IconCheck size={15} />
              {t('finishWalkthrough')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
