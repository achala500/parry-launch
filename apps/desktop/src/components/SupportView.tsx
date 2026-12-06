import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  SPRING_DEFAULT,
  SPRING_FAST,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
  TAP_PRESS,
  IconAlertCircle,
  IconBug,
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconHelpCircle,
  IconMessageSquare,
  IconRefresh,
  addDoc,
  collection,
  formatLocaleDate,
  formatLocaleNumber,
  getDocs,
  getFirebaseDb,
  limit,
  mapFirebaseError,
  orderBy,
  query,
  where,
  type AccentPreset,
  type EnforcementPolicy,
  type FeedbackCategory,
  type FeedbackDiagnostics,
  type FeedbackPlatform,
  type FeedbackPriority,
  type FeedbackTicket,
  type FocusSchedule,
  type FocusSession,
  type Locale,
  type PlanTier,
  type SyncQueueState,
  type ThemeMode,
  type TranslateFn,
  type User,
} from '@parry/shared';
import { DESKTOP_APP_VERSION } from '../bridge';
import { createDesktopExtraTranslator } from '../desktopI18n';
import {
  buildDesktopDiagnostics,
  computeDesktopUserStats,
  recordDesktopError,
} from '../stats';

const SUPPORT_DRAFT_KEY = 'parry_desktop_support_draft_v1';

interface SupportDraft {
  email: string;
  category: FeedbackCategory;
  platform: FeedbackPlatform;
  priority: FeedbackPriority;
  subject: string;
  message: string;
  includeDiagnostics: boolean;
  savedAt: string;
}

interface SupportViewProps {
  user: User | null;
  sessions: FocusSession[];
  policies: EnforcementPolicy[];
  schedules: FocusSchedule[];
  plan: PlanTier;
  locale: Locale;
  theme: ThemeMode;
  accent: AccentPreset;
  syncEnabled: boolean;
  syncState: SyncQueueState;
  t: TranslateFn;
}

function loadSavedDraft(): SupportDraft | null {
  try {
    const raw = localStorage.getItem(SUPPORT_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SupportDraft>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      email: typeof parsed.email === 'string' ? parsed.email : '',
      category:
        parsed.category === 'feature' ||
        parsed.category === 'bug' ||
        parsed.category === 'billing' ||
        parsed.category === 'support'
          ? parsed.category
          : 'support',
      platform: parsed.platform === 'windows_10' ? 'windows_10' : 'windows_11',
      priority:
        parsed.priority === 'low' || parsed.priority === 'high' ? parsed.priority : 'normal',
      subject: typeof parsed.subject === 'string' ? parsed.subject : '',
      message: typeof parsed.message === 'string' ? parsed.message : '',
      includeDiagnostics: Boolean(parsed.includeDiagnostics),
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
    };
  } catch {
    return null;
  }
}

function saveSupportDraft(draft: SupportDraft): void {
  try {
    localStorage.setItem(SUPPORT_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // ignore storage errors
  }
}

function clearSupportDraft(): void {
  try {
    localStorage.removeItem(SUPPORT_DRAFT_KEY);
  } catch {
    // ignore
  }
}

function planLabel(plan: PlanTier, t: TranslateFn): string {
  switch (plan) {
    case 'pro_monthly':
      return t('planProMonthly');
    case 'pro_yearly':
      return t('planProYearly');
    case 'lifetime_vip':
      return t('planLifetime');
    default:
      return t('planFree');
  }
}

export function SupportView({
  user,
  sessions,
  policies,
  schedules,
  plan,
  locale,
  theme,
  accent,
  syncEnabled,
  syncState,
  t,
}: SupportViewProps) {
  const dx = useMemo(() => createDesktopExtraTranslator(locale), [locale]);
  const initialDraft = useMemo(() => loadSavedDraft(), []);

  const [email, setEmail] = useState(initialDraft?.email || user?.email || '');
  const [category, setCategory] = useState<FeedbackCategory>(initialDraft?.category || 'support');
  const [platform, setPlatform] = useState<FeedbackPlatform>(initialDraft?.platform || 'windows_11');
  const [priority, setPriority] = useState<FeedbackPriority>(initialDraft?.priority || 'normal');
  const [subject, setSubject] = useState(initialDraft?.subject || '');
  const [message, setMessage] = useState(initialDraft?.message || '');
  const [includeDiagnostics, setIncludeDiagnostics] = useState<boolean>(
    initialDraft?.includeDiagnostics ?? false,
  );
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [diagnostics, setDiagnostics] = useState<FeedbackDiagnostics | null>(null);

  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [draftSavedNotice, setDraftSavedNotice] = useState(Boolean(initialDraft?.message || initialDraft?.subject));
  const [copiedNotice, setCopiedNotice] = useState(false);

  const [myTickets, setMyTickets] = useState<FeedbackTicket[]>([]);
  const [ticketsError, setTicketsError] = useState<string | null>(null);
  const [loadingTickets, setLoadingTickets] = useState(false);

  const userStats = useMemo(
    () => computeDesktopUserStats({ sessions, policies, schedules, plan }),
    [sessions, policies, schedules, plan],
  );

  useEffect(() => {
    if (user?.email && !email) {
      setEmail(user.email);
    }
  }, [user?.email, email]);

  const refreshDiagnostics = useCallback(async () => {
    const built = await buildDesktopDiagnostics({
      locale,
      theme,
      accent,
      syncEnabled,
      syncState,
    });
    setDiagnostics(built);
    return built;
  }, [locale, theme, accent, syncEnabled, syncState]);

  useEffect(() => {
    if (includeDiagnostics || previewExpanded) {
      void refreshDiagnostics();
    }
  }, [includeDiagnostics, previewExpanded, refreshDiagnostics]);

  const loadMyTickets = useCallback(async () => {
    if (!user) {
      setMyTickets([]);
      setTicketsError(null);
      return;
    }
    setLoadingTickets(true);
    setTicketsError(null);
    const db = getFirebaseDb();
    try {
      const snap = await getDocs(
        query(
          collection(db, 'feedback'),
          where('uid', '==', user.uid),
          orderBy('createdAt', 'desc'),
          limit(15),
        ),
      );
      setMyTickets(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FeedbackTicket, 'id'>) })),
      );
    } catch (err) {
      const mapped = mapFirebaseError(err, t);
      if (mapped.isPermissionDenied) {
        setTicketsError(mapped.message);
      } else {
        // Fallback query without composite index, sorted client-side
        try {
          const fallbackSnap = await getDocs(
            query(collection(db, 'feedback'), where('uid', '==', user.uid), limit(25)),
          );
          const list = fallbackSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FeedbackTicket, 'id'>),
          }));
          list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
          setMyTickets(list.slice(0, 15));
        } catch (fallbackErr) {
          setTicketsError(mapFirebaseError(fallbackErr, t).message);
        }
      }
    } finally {
      setLoadingTickets(false);
    }
  }, [user, t]);

  useEffect(() => {
    void loadMyTickets();
  }, [loadMyTickets]);

  const persistCurrentDraft = () => {
    saveSupportDraft({
      email: email.trim(),
      category,
      platform,
      priority,
      subject: subject.trim(),
      message: message.trim().slice(0, 4000),
      includeDiagnostics,
      savedAt: new Date().toISOString(),
    });
    setDraftSavedNotice(true);
  };

  const submitTicketNow = async () => {
    setBusy(true);
    setSubmitted(false);
    setErrorMsg(null);

    let freshDiag: FeedbackDiagnostics | null = null;
    if (includeDiagnostics) {
      freshDiag = await refreshDiagnostics();
    }

    const cleanMessage = message.trim().slice(0, 4000);
    const ticket: FeedbackTicket = {
      uid: user?.uid ?? null,
      email: email.trim(),
      category,
      platform,
      priority,
      appVersion: freshDiag?.appVersion || DESKTOP_APP_VERSION,
      subject: subject.trim(),
      message: cleanMessage,
      source: 'desktop',
      diagnosticsIncluded: includeDiagnostics,
      userStats,
      status: 'open',
      createdAt: new Date().toISOString(),
      ...(includeDiagnostics && freshDiag ? { diagnostics: freshDiag } : {}),
    };

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      persistCurrentDraft();
      recordDesktopError('support', 'offline-draft-saved');
      setErrorMsg(t('errNetwork'));
      setBusy(false);
      return;
    }

    try {
      await addDoc(collection(getFirebaseDb(), 'feedback'), ticket);
      clearSupportDraft();
      setDraftSavedNotice(false);
      setSubmitted(true);
      setSubject('');
      setMessage('');
      await loadMyTickets();
    } catch (err) {
      persistCurrentDraft();
      const mapped = mapFirebaseError(err, t);
      recordDesktopError('support', mapped.code);
      setErrorMsg(mapped.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitTicketNow();
  };

  const handleCopyReport = async () => {
    const diagPayload = includeDiagnostics ? diagnostics || (await refreshDiagnostics()) : undefined;
    const reportObj = {
      source: 'desktop',
      email: email.trim(),
      category,
      platform,
      priority,
      subject: subject.trim(),
      message: message.trim().slice(0, 4000),
      userStats,
      ...(diagPayload ? { diagnostics: diagPayload } : {}),
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(reportObj, null, 2));
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2400);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const categories: Array<{ id: FeedbackCategory; label: string }> = [
    { id: 'support', label: dx('catSupport') },
    { id: 'bug', label: dx('catBug') },
    { id: 'feature', label: dx('catFeature') },
    { id: 'billing', label: dx('catBilling') },
  ];

  const platforms: Array<{ id: FeedbackPlatform; label: string }> = [
    { id: 'windows_11', label: dx('platWin11') },
    { id: 'windows_10', label: dx('platWin10') },
  ];

  const statusLabel = (st: FeedbackTicket['status']) => {
    if (st === 'resolved') return dx('statusResolved');
    if (st === 'in_review') return dx('statusInReview');
    return dx('statusOpen');
  };

  const statusBadgeClass = (st: FeedbackTicket['status']) => {
    if (st === 'resolved') return 'parry-badge-active';
    if (st === 'in_review') return 'parry-badge-warn';
    return 'parry-badge-accent';
  };

  return (
    <motion.div
      className="parry-grid-12"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING_DEFAULT}
    >
      {/* Left 7 cols: Support Form + Focus Summary + Opt-in Diagnostics */}
      <section
        className="parry-surface col-span-7"
        style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 18 }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <IconMessageSquare size={20} />
            <h2 className="display-tight" style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>
              {t('supportTitle')}
            </h2>
          </div>
          <p style={{ margin: '6px 0 0', fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.5 }}>
            {t('supportSubtitle')}
          </p>
        </div>

        <AnimatePresence>
          {submitted && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6 }}
              transition={SPRING_FAST}
              className="parry-surface-low"
              style={{
                padding: 14,
                borderRadius: 12,
                borderColor: 'var(--status-active)',
                color: 'var(--status-active)',
                fontSize: 13.5,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <IconCheck size={16} />
              <span>{t('ticketSubmitted')}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {(errorMsg || draftSavedNotice) && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING_FAST}
            className="parry-surface-low"
            style={{
              padding: 14,
              borderRadius: 12,
              borderColor: errorMsg ? 'var(--status-danger)' : 'var(--accent-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            {errorMsg && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  color: 'var(--status-danger)',
                  fontSize: 13,
                  lineHeight: 1.45,
                }}
              >
                <IconAlertCircle size={16} />
                <span>{errorMsg}</span>
              </div>
            )}
            {draftSavedNotice && (
              <div style={{ fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.45 }}>
                {t('supportDraftSaved')}
              </div>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <motion.button
                whileTap={TAP_PRESS}
                transition={SPRING_FAST}
                type="button"
                className="parry-btn"
                data-track-id="support-copy-report"
                onClick={() => void handleCopyReport()}
                style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
              >
                <IconCopy size={14} />
                <span>{copiedNotice ? t('supportCopied') : t('supportCopyReport')}</span>
              </motion.button>
              {errorMsg && (
                <motion.button
                  whileTap={TAP_PRESS}
                  transition={SPRING_FAST}
                  type="button"
                  disabled={busy || !email.trim() || !subject.trim() || !message.trim()}
                  className="parry-btn parry-btn-tonal"
                  data-track-id="support-retry-submit"
                  onClick={() => void submitTicketNow()}
                  style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                >
                  <IconRefresh size={14} />
                  <span>{dx('retrySend')}</span>
                </motion.button>
              )}
            </div>
          </motion.div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Platform & Category */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
            <div>
              <div style={{ fontSize: 12, color: 'var(--ink-2)', marginBottom: 8 }}>
                {t('supportPlatformLabel')}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {platforms.map((p) => {
                  const active = platform === p.id;
                  return (
                    <motion.button
                      key={p.id}
                      whileTap={TAP_PRESS}
                      transition={SPRING_FAST}
                      type="button"
                      className="parry-btn"
                      style={{
                        position: 'relative',
                        height: 34,
                        padding: '0 12px',
                        fontSize: 12.5,
                        color: active ? '#fff' : 'var(--ink)',
                        borderColor: active ? 'transparent' : 'var(--hairline-strong)',
                        backgroundColor: active ? 'transparent' : 'var(--s-low)',
                      }}
                      onClick={() => setPlatform(p.id)}
                    >
                      {active && (
                        <motion.span
                          layoutId="desktop-support-platform-pill"
                          transition={SPRING_FAST}
                          style={{
                            position: 'absolute',
                            inset: 0,
                            borderRadius: 'inherit',
                            backgroundColor: 'var(--accent)',
                          }}
                        />
                      )}
                      <span style={{ position: 'relative', zIndex: 1 }}>{p.label}</span>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12, color: 'var(--ink-2)', marginBottom: 8 }}>
                {t('supportCategoryLabel')}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {categories.map((c) => {
                  const active = category === c.id;
                  return (
                    <motion.button
                      key={c.id}
                      whileTap={TAP_PRESS}
                      transition={SPRING_FAST}
                      type="button"
                      className="parry-btn"
                      style={{
                        position: 'relative',
                        height: 34,
                        padding: '0 12px',
                        fontSize: 12.5,
                        color: active ? '#fff' : 'var(--ink)',
                        borderColor: active ? 'transparent' : 'var(--hairline-strong)',
                        backgroundColor: active ? 'transparent' : 'var(--s-low)',
                      }}
                      onClick={() => setCategory(c.id)}
                    >
                      {active && (
                        <motion.span
                          layoutId="desktop-support-cat-pill"
                          transition={SPRING_FAST}
                          style={{
                            position: 'absolute',
                            inset: 0,
                            borderRadius: 'inherit',
                            backgroundColor: 'var(--accent)',
                          }}
                        />
                      )}
                      <span style={{ position: 'relative', zIndex: 1 }}>{c.label}</span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Email + Priority */}
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(180px, 1fr) minmax(150px, 190px)', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
                {t('emailLabel')}
              </label>
              <input
                type="email"
                required
                data-no-track="true"
                className="parry-input"
                placeholder={t('emailLabel')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
                {t('supportPriorityLabel')}
              </label>
              <select
                data-no-track="true"
                className="parry-select"
                value={priority}
                onChange={(e) => setPriority(e.target.value as FeedbackPriority)}
              >
                <option value="low">{t('supportPriorityLow')}</option>
                <option value="normal">{t('supportPriorityNormal')}</option>
                <option value="high">{t('supportPriorityHigh')}</option>
              </select>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
              {t('supportSubjectLabel')}
            </label>
            <input
              type="text"
              required
              maxLength={140}
              data-no-track="true"
              className="parry-input"
              placeholder={t('supportSubjectLabel')}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label style={{ fontSize: 12, color: 'var(--ink-2)' }}>
                {t('supportMessageLabel')}
              </label>
              <span className="tabular" style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>
                {message.length} / 4000 {dx('charLimitLabel')}
              </span>
            </div>
            <textarea
              required
              maxLength={4000}
              data-no-track="true"
              className="parry-textarea"
              placeholder={t('supportMessageLabel')}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              style={{ minHeight: 112 }}
            />
          </div>

          {/* Always-Attached User Statistics Summary Card */}
          <div
            className="parry-surface-low"
            style={{
              padding: 14,
              borderRadius: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>
                  {t('statsSummaryTitle')}
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--ink-2)', marginTop: 2 }}>
                  {t('supportAttachStats')} · {dx('statsIncludedHint')}
                </div>
              </div>
              <span className="parry-badge parry-badge-active" style={{ height: 22, fontSize: 11 }}>
                <IconCheck size={12} />
                <span>{planLabel(userStats.planTier, t)}</span>
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                gap: 8,
              }}
            >
              <div style={{ padding: '8px 10px', borderRadius: 10, backgroundColor: 'var(--s)', border: '1px solid var(--hairline)' }}>
                <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{t('sessionsCompletedLabel')}</div>
                <div className="tabular" style={{ fontSize: 14, fontWeight: 700, marginTop: 2 }}>
                  {formatLocaleNumber(locale, userStats.completedSessions, 0)} / {formatLocaleNumber(locale, userStats.totalSessions, 0)}
                </div>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: 10, backgroundColor: 'var(--s)', border: '1px solid var(--hairline)' }}>
                <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{t('deepWorkHours')}</div>
                <div className="tabular" style={{ fontSize: 14, fontWeight: 700, marginTop: 2 }}>
                  {formatLocaleNumber(locale, userStats.deepWorkHours, 1)}{dx('hourUnit')}
                </div>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: 10, backgroundColor: 'var(--s)', border: '1px solid var(--hairline)' }}>
                <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{t('completionRate')}</div>
                <div className="tabular" style={{ fontSize: 14, fontWeight: 700, marginTop: 2 }}>
                  {formatLocaleNumber(locale, userStats.completionRate, 0)}%
                </div>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: 10, backgroundColor: 'var(--s)', border: '1px solid var(--hairline)' }}>
                <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{t('interceptionsBlocked')}</div>
                <div className="tabular" style={{ fontSize: 14, fontWeight: 700, marginTop: 2 }}>
                  {formatLocaleNumber(locale, userStats.interceptionsBlocked, 0)}
                </div>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: 10, backgroundColor: 'var(--s)', border: '1px solid var(--hairline)' }}>
                <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{t('streakCurrent')}</div>
                <div className="tabular" style={{ fontSize: 14, fontWeight: 700, marginTop: 2 }}>
                  {formatLocaleNumber(locale, userStats.currentStreakDays, 0)}{dx('dayUnit')}
                </div>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: 10, backgroundColor: 'var(--s)', border: '1px solid var(--hairline)' }}>
                <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{t('streakLongest')}</div>
                <div className="tabular" style={{ fontSize: 14, fontWeight: 700, marginTop: 2 }}>
                  {formatLocaleNumber(locale, userStats.longestStreakDays, 0)}{dx('dayUnit')}
                </div>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: 10, backgroundColor: 'var(--s)', border: '1px solid var(--hairline)' }}>
                <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{dx('activeRulesCountLabel')}</div>
                <div className="tabular" style={{ fontSize: 14, fontWeight: 700, marginTop: 2 }}>
                  {formatLocaleNumber(locale, userStats.activePoliciesCount, 0)}
                </div>
              </div>
              <div style={{ padding: '8px 10px', borderRadius: 10, backgroundColor: 'var(--s)', border: '1px solid var(--hairline)' }}>
                <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{dx('schedulesCountLabel')}</div>
                <div className="tabular" style={{ fontSize: 14, fontWeight: 700, marginTop: 2 }}>
                  {formatLocaleNumber(locale, userStats.schedulesCount, 0)}
                </div>
              </div>
            </div>
          </div>

          {/* Opt-In Diagnostic Report Toggle + Expandable Live Preview */}
          <div
            className="parry-surface-low"
            style={{
              padding: 14,
              borderRadius: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, minWidth: 0 }}>
                <span style={{ color: 'var(--accent-text)', marginTop: 2, flexShrink: 0 }}>
                  <IconBug size={16} />
                </span>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>
                    {t('supportAttachDiag')}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-2)', marginTop: 2 }}>
                    {dx('diagToggleHint')}
                  </div>
                </div>
              </div>
              <motion.button
                whileTap={{ scale: 0.94 }}
                type="button"
                role="switch"
                aria-checked={includeDiagnostics}
                aria-label={t('supportAttachDiag')}
                data-checked={includeDiagnostics}
                data-track-id="support-diagnostics-toggle"
                className="parry-switch"
                onClick={() => setIncludeDiagnostics((prev) => !prev)}
              >
                <span className="parry-switch-thumb" />
              </motion.button>
            </div>

            <div>
              <button
                type="button"
                className="parry-btn parry-btn-ghost"
                data-track-id="support-preview-diag"
                onClick={() => setPreviewExpanded((prev) => !prev)}
                style={{ height: 30, padding: '0 8px', fontSize: 12 }}
              >
                <span>{t('supportPreviewDiag')}</span>
                <motion.span
                  animate={{ rotate: previewExpanded ? 180 : 0 }}
                  transition={SPRING_FAST}
                  style={{ display: 'inline-flex' }}
                >
                  <IconChevronDown size={14} />
                </motion.span>
              </button>
            </div>

            <AnimatePresence>
              {previewExpanded && diagnostics && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={SPRING_FAST}
                  style={{ overflow: 'hidden' }}
                >
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      backgroundColor: 'var(--s)',
                      border: '1px solid var(--hairline)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                        gap: 8,
                        fontSize: 12,
                      }}
                    >
                      <div>
                        <span style={{ color: 'var(--ink-2)' }}>{dx('diagAppVersion')}: </span>
                        <span className="tabular" style={{ fontWeight: 600 }}>v{diagnostics.appVersion}</span>
                      </div>
                      <div>
                        <span style={{ color: 'var(--ink-2)' }}>{dx('diagDevice')}: </span>
                        <span className="tabular" style={{ fontWeight: 600 }}>
                          {diagnostics.osVersion || diagnostics.os} ({diagnostics.arch})
                        </span>
                      </div>
                      <div>
                        <span style={{ color: 'var(--ink-2)' }}>{dx('diagMemory')}: </span>
                        <span className="tabular" style={{ fontWeight: 600 }}>
                          {diagnostics.totalMemoryMb ? `${diagnostics.totalMemoryMb} MB` : '—'}
                        </span>
                      </div>
                      <div>
                        <span style={{ color: 'var(--ink-2)' }}>{dx('diagCpu')}: </span>
                        <span className="tabular" style={{ fontWeight: 600 }}>
                          {diagnostics.cpuCount ?? '—'}
                        </span>
                      </div>
                      <div>
                        <span style={{ color: 'var(--ink-2)' }}>{dx('diagSync')}: </span>
                        <span className="tabular" style={{ fontWeight: 600 }}>
                          {diagnostics.syncStatus} ({diagnostics.pendingSyncCount})
                        </span>
                      </div>
                      <div>
                        <span style={{ color: 'var(--ink-2)' }}>{dx('diagErrors')}: </span>
                        <span className="tabular" style={{ fontWeight: 600 }}>
                          {diagnostics.recentErrors.length === 0
                            ? dx('diagNoErrors')
                            : diagnostics.recentErrors.length}
                        </span>
                      </div>
                    </div>

                    <pre
                      className="tabular"
                      style={{
                        margin: 0,
                        padding: 10,
                        borderRadius: 8,
                        backgroundColor: 'var(--s-low)',
                        border: '1px solid var(--hairline)',
                        fontSize: 11,
                        lineHeight: 1.45,
                        color: 'var(--ink-2)',
                        maxHeight: 170,
                        overflow: 'auto',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                      }}
                    >
                      {JSON.stringify(diagnostics, null, 2)}
                    </pre>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <motion.button
            whileHover={{ y: -1, scale: 1.01 }}
            whileTap={TAP_PRESS}
            transition={SPRING_FAST}
            type="submit"
            disabled={busy}
            className="parry-btn parry-btn-primary parry-btn-lg"
            data-track-id="desktop-support-submit"
          >
            {t('submitTicket')}
          </motion.button>
        </form>
      </section>

      {/* Right 5 cols: Helpful Guide + Recent Tickets History */}
      <aside
        className="col-span-5"
        style={{ display: 'flex', flexDirection: 'column', gap: 16, alignSelf: 'start' }}
      >
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING_DEFAULT}
          className="parry-surface-low"
          style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 14.5 }}>
            <IconHelpCircle size={17} />
            <span>{t('supportGuideTitle')}</span>
          </div>
          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              fontSize: 13,
              color: 'var(--ink-2)',
              lineHeight: 1.5,
            }}
          >
            <li>{t('supportGuide1')}</li>
            <li>{t('supportGuide2')}</li>
            <li>{t('supportGuide3')}</li>
          </ul>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...SPRING_DEFAULT, delay: 0.05 }}
          className="parry-surface-low"
          style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontWeight: 600, fontSize: 14.5 }}>{t('supportHistoryTitle')}</span>
            {user && (
              <motion.button
                whileTap={TAP_PRESS}
                transition={SPRING_FAST}
                type="button"
                disabled={loadingTickets}
                className="parry-btn parry-btn-ghost"
                onClick={() => void loadMyTickets()}
                aria-label={t('supportHistoryTitle')}
                style={{ width: 30, height: 30, padding: 0 }}
              >
                <IconRefresh size={14} />
              </motion.button>
            )}
          </div>

          {!user ? (
            <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.55 }}>
              {dx('signInHistoryHint')}
            </p>
          ) : ticketsError ? (
            <div style={{ fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.5 }}>
              {ticketsError}
            </div>
          ) : myTickets.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>
              {dx('noTicketsYet')}
            </p>
          ) : (
            <motion.div
              variants={STAGGER_CONTAINER}
              initial="initial"
              animate="animate"
              style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <AnimatePresence mode="popLayout">
                {myTickets.map((tk) => (
                  <motion.div
                    key={tk.id}
                    layout
                    variants={STAGGER_ITEM}
                    whileHover={{ y: -2 }}
                    transition={SPRING_FAST}
                    className="parry-surface"
                    style={{
                      padding: 14,
                      borderRadius: 14,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <strong style={{ fontSize: 13, color: 'var(--ink)' }}>{tk.subject}</strong>
                      <span className={`parry-badge ${statusBadgeClass(tk.status)}`} style={{ height: 22, fontSize: 11 }}>
                        {statusLabel(tk.status)}
                      </span>
                    </div>
                    <div className="tabular" style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>
                      {formatLocaleDate(locale, tk.createdAt)} · v{tk.appVersion || DESKTOP_APP_VERSION}
                    </div>
                    {tk.adminNote && (
                      <div
                        style={{
                          marginTop: 4,
                          padding: '8px 10px',
                          borderRadius: 10,
                          backgroundColor: 'var(--s-low)',
                          border: '1px solid var(--hairline)',
                          fontSize: 12.5,
                          color: 'var(--ink)',
                          lineHeight: 1.45,
                        }}
                      >
                        <strong>{dx('teamReplyLabel')}: </strong>
                        {tk.adminNote}
                      </div>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </motion.div>
      </aside>
    </motion.div>
  );
}
