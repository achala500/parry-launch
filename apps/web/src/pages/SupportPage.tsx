import type React from 'react';
import { useEffect, useState } from 'react';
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
  IconCopy,
  IconFileText,
  IconHelpCircle,
  IconLogIn,
  IconRefresh,
  IconSparkles,
  addDoc,
  collection,
  getDocs,
  getFirebaseDb,
  mapFirebaseError,
  orderBy,
  query,
  where,
  type FeedbackCategory,
  type FeedbackPlatform,
  type FeedbackPriority,
  type FeedbackTicket,
  type Locale,
  type TranslateFn,
  type User,
} from '@parry/shared';

const SUPPORT_DRAFT_KEY = 'parry_web_support_draft_v1';

interface SupportDraft {
  email: string;
  platform: FeedbackPlatform;
  category: FeedbackCategory;
  priority: FeedbackPriority;
  appVersion: string;
  subject: string;
  message: string;
}

const SUPPORT_COPY: Record<
  Locale,
  {
    feature: string;
    bug: string;
    billing: string;
    support: string;
    statusOpen: string;
    statusReview: string;
    statusResolved: string;
    signInHint: string;
    noMessages: string;
    teamReply: string;
    retrySend: string;
  }
> = {
  en: {
    feature: 'Feature idea',
    bug: 'Bug report',
    billing: 'Billing question',
    support: 'General help',
    statusOpen: 'Open',
    statusReview: 'In review',
    statusResolved: 'Resolved',
    signInHint: 'Sign in to view live updates and replies for your submitted notes.',
    noMessages: 'No messages submitted from this account yet.',
    teamReply: 'Team reply',
    retrySend: 'Try sending again',
  },
  es: {
    feature: 'Idea de función',
    bug: 'Informe de error',
    billing: 'Consulta de pago',
    support: 'Ayuda general',
    statusOpen: 'Abierto',
    statusReview: 'En revisión',
    statusResolved: 'Resuelto',
    signInHint: 'Inicia sesión para ver actualizaciones y respuestas a tus mensajes.',
    noMessages: 'Aún no hay mensajes enviados desde esta cuenta.',
    teamReply: 'Respuesta del equipo',
    retrySend: 'Intentar de nuevo',
  },
  fr: {
    feature: 'Idée de fonctionnalité',
    bug: 'Signalement de bug',
    billing: 'Question de facturation',
    support: 'Aide générale',
    statusOpen: 'Ouvert',
    statusReview: 'En cours',
    statusResolved: 'Résolu',
    signInHint: 'Connectez-vous pour suivre l’avancement et les réponses de l’équipe.',
    noMessages: 'Aucun message envoyé depuis ce compte pour le moment.',
    teamReply: 'Réponse de l’équipe',
    retrySend: 'Réessayer l’envoi',
  },
  de: {
    feature: 'Funktionsidee',
    bug: 'Fehlerbericht',
    billing: 'Frage zur Abrechnung',
    support: 'Allgemeine Hilfe',
    statusOpen: 'Offen',
    statusReview: 'In Prüfung',
    statusResolved: 'Gelöst',
    signInHint: 'Melde dich an, um den Status und Antworten zu deinen Nachrichten zu sehen.',
    noMessages: 'Von diesem Konto wurden noch keine Nachrichten gesendet.',
    teamReply: 'Antwort des Teams',
    retrySend: 'Erneut senden',
  },
  ja: {
    feature: '機能の提案',
    bug: '不具合の報告',
    billing: 'お支払いについて',
    support: '一般的なご質問',
    statusOpen: '受付中',
    statusReview: '確認中',
    statusResolved: '解決済み',
    signInHint: 'サインインすると、送信したメッセージの状況や返信を確認できます。',
    noMessages: 'このアカウントから送信されたメッセージはまだありません。',
    teamReply: 'チームからの返信',
    retrySend: 'もう一度送信する',
  },
  ko: {
    feature: '기능 제안',
    bug: '오류 제보',
    billing: '결제 문의',
    support: '일반 도움말',
    statusOpen: '접수됨',
    statusReview: '검토 중',
    statusResolved: '해결됨',
    signInHint: '로그인하면 보낸 문의의 진행 상황과 답변을 확인할 수 있습니다.',
    noMessages: '이 계정에서 보낸 메시지가 아직 없습니다.',
    teamReply: '팀 답변',
    retrySend: '다시 보내기',
  },
  zh: {
    feature: '功能建议',
    bug: '问题反馈',
    billing: '账单咨询',
    support: '常规帮助',
    statusOpen: '待处理',
    statusReview: '审核中',
    statusResolved: '已解决',
    signInHint: '登录后即可查看已提交消息的处理进度与回复。',
    noMessages: '此账号尚未提交任何消息。',
    teamReply: '团队回复',
    retrySend: '重试发送',
  },
  pt: {
    feature: 'Ideia de recurso',
    bug: 'Relato de erro',
    billing: 'Dúvida de cobrança',
    support: 'Ajuda geral',
    statusOpen: 'Aberto',
    statusReview: 'Em análise',
    statusResolved: 'Resolvido',
    signInHint: 'Entre para acompanhar o andamento e as respostas às suas mensagens.',
    noMessages: 'Nenhuma mensagem enviada por esta conta ainda.',
    teamReply: 'Resposta da equipe',
    retrySend: 'Tentar enviar novamente',
  },
};

function readDraft(): Partial<SupportDraft> | null {
  try {
    const raw = localStorage.getItem(SUPPORT_DRAFT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<SupportDraft>;
  } catch {
    return null;
  }
}

interface SupportPageProps {
  user: User | null;
  t: TranslateFn;
  locale?: Locale;
  onOpenAuth?: () => void;
}

export function SupportPage({ user, t, locale = 'en', onOpenAuth }: SupportPageProps) {
  const initialDraft = readDraft();
  const copy = SUPPORT_COPY[locale] ?? SUPPORT_COPY.en;

  const [email, setEmail] = useState(initialDraft?.email || user?.email || '');
  const [platform, setPlatform] = useState<FeedbackPlatform>(
    initialDraft?.platform || 'windows_11',
  );
  const [category, setCategory] = useState<FeedbackCategory>(
    initialDraft?.category || 'feature',
  );
  const [priority, setPriority] = useState<FeedbackPriority>(
    initialDraft?.priority || 'normal',
  );
  const [appVersion, setAppVersion] = useState(initialDraft?.appVersion || '0.4.0');
  const [subject, setSubject] = useState(initialDraft?.subject || '');
  const [message, setMessage] = useState(initialDraft?.message || '');

  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftFallbackActive, setDraftFallbackActive] = useState(false);
  const [copied, setCopied] = useState(false);
  const [myTickets, setMyTickets] = useState<FeedbackTicket[]>([]);

  useEffect(() => {
    if (user?.email && !email) {
      setEmail(user.email);
    }
  }, [user, email]);

  // Persist form draft continuously so nothing is ever lost
  useEffect(() => {
    try {
      const draft: SupportDraft = {
        email,
        platform,
        category,
        priority,
        appVersion,
        subject,
        message,
      };
      localStorage.setItem(SUPPORT_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // ignore storage errors
    }
  }, [email, platform, category, priority, appVersion, subject, message]);

  const loadMine = async () => {
    if (!user) {
      setMyTickets([]);
      return;
    }
    try {
      const snap = await getDocs(
        query(
          collection(getFirebaseDb(), 'feedback'),
          where('uid', '==', user.uid),
          orderBy('createdAt', 'desc'),
        ),
      );
      setMyTickets(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FeedbackTicket, 'id'>) })),
      );
    } catch {
      // keep silent if index is still building or user offline
    }
  };

  useEffect(() => {
    void loadMine();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const submitTicket = async () => {
    setBusy(true);
    setError(null);
    setSubmitted(false);
    try {
      const ticket: FeedbackTicket = {
        uid: user?.uid ?? null,
        email: email.trim(),
        category,
        platform,
        priority,
        appVersion: appVersion.trim() || '0.4.0',
        subject: subject.trim(),
        message: message.trim().slice(0, 4000),
        source: 'web',
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      await addDoc(collection(getFirebaseDb(), 'feedback'), ticket);
      setSubmitted(true);
      setDraftFallbackActive(false);
      setSubject('');
      setMessage('');
      try {
        localStorage.removeItem(SUPPORT_DRAFT_KEY);
      } catch {
        // ignore
      }
      void loadMine();
    } catch (err) {
      const mapped = mapFirebaseError(err, t);
      setError(mapped.message);
      setDraftFallbackActive(true);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    await submitTicket();
  };

  const handleCopyReport = async () => {
    const reportText = [
      `PARRY Support Note (v${appVersion || '0.4.0'})`,
      `Email: ${email.trim()}`,
      `Platform: ${platform}`,
      `Topic: ${category}`,
      `Priority: ${priority}`,
      `Subject: ${subject.trim()}`,
      `Message:\n${message.trim()}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(reportText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const platforms: Array<{ id: FeedbackPlatform; label: string }> = [
    { id: 'windows_11', label: 'Windows 11' },
    { id: 'windows_10', label: 'Windows 10' },
    { id: 'browser_extension', label: t('extensionDownload') },
    { id: 'web_portal', label: t('navPortal') },
  ];

  const categories: Array<{ id: FeedbackCategory; label: string; icon: React.ReactNode }> = [
    { id: 'feature', label: copy.feature, icon: <IconSparkles size={14} /> },
    { id: 'bug', label: copy.bug, icon: <IconBug size={14} /> },
    { id: 'billing', label: copy.billing, icon: <IconFileText size={14} /> },
    { id: 'support', label: copy.support, icon: <IconHelpCircle size={14} /> },
  ];

  const priorities: Array<{ id: FeedbackPriority; label: string }> = [
    { id: 'low', label: t('supportPriorityLow') },
    { id: 'normal', label: t('supportPriorityNormal') },
    { id: 'high', label: t('supportPriorityHigh') },
  ];

  const statusLabel = (s: FeedbackTicket['status']) => {
    if (s === 'resolved') return copy.statusResolved;
    if (s === 'in_review') return copy.statusReview;
    return copy.statusOpen;
  };

  return (
    <div className="parry-grid-12 parry-enter" style={{ alignItems: 'start' }}>
      {/* Left 7 cols: Support Form */}
      <section
        className="parry-surface col-span-7"
        style={{
          padding: 'clamp(22px, 3vw, 32px)',
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
        }}
      >
        <div>
          <h1 className="display-tight" style={{ margin: 0, fontSize: 30, fontWeight: 700 }}>
            {t('supportTitle')}
          </h1>
          <p style={{ margin: '6px 0 0', color: 'var(--ink-2)', fontSize: 14.5, lineHeight: 1.55 }}>
            {t('supportSubtitle')}
          </p>
        </div>

        {submitted && (
          <div
            role="status"
            className="parry-surface-low"
            style={{
              padding: 14,
              borderRadius: 12,
              borderColor: 'var(--status-active)',
              backgroundColor: 'var(--status-active-tonal)',
              color: 'var(--status-active)',
              fontSize: 13.5,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <IconCheck size={16} />
            <span>{t('ticketSubmitted')}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="parry-surface-low"
            style={{
              padding: 16,
              borderRadius: 14,
              borderColor: 'var(--status-danger)',
              backgroundColor: 'var(--status-danger-tonal)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                fontSize: 13.5,
                color: 'var(--status-danger)',
                fontWeight: 500,
              }}
            >
              <span style={{ marginTop: 2, display: 'flex', flexShrink: 0 }}>
                <IconAlertCircle size={16} />
              </span>
              <span>{error}</span>
            </div>

            {draftFallbackActive && (
              <>
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink)', lineHeight: 1.5 }}>
                  {t('supportDraftSaved')}
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    type="button"
                    className="parry-btn"
                    style={{ height: 34, fontSize: 12.5 }}
                    data-track-id="support-copy-report"
                    onClick={() => void handleCopyReport()}
                  >
                    <IconCopy size={14} />
                    <span>{copied ? t('supportCopied') : t('supportCopyReport')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    className="parry-btn parry-btn-primary"
                    style={{ height: 34, fontSize: 12.5 }}
                    data-track-id="support-retry-submit"
                    onClick={() => void submitTicket()}
                  >
                    <IconRefresh size={14} />
                    <span>{copy.retrySend}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <div style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--ink-2)', marginBottom: 8 }}>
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
                    aria-pressed={active}
                    className="parry-btn"
                    style={{
                      position: 'relative',
                      height: 36,
                      padding: '0 14px',
                      fontSize: 13,
                      color: active ? '#fff' : 'var(--ink)',
                      borderColor: active ? 'transparent' : 'var(--hairline-strong)',
                      backgroundColor: active ? 'transparent' : 'var(--s-low)',
                    }}
                    onClick={() => setPlatform(p.id)}
                  >
                    {active && (
                      <motion.span
                        layoutId="web-support-platform-pill"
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
            <div style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--ink-2)', marginBottom: 8 }}>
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
                    aria-pressed={active}
                    className="parry-btn"
                    style={{
                      position: 'relative',
                      height: 36,
                      padding: '0 14px',
                      fontSize: 13,
                      color: active ? '#fff' : 'var(--ink)',
                      borderColor: active ? 'transparent' : 'var(--hairline-strong)',
                      backgroundColor: active ? 'transparent' : 'var(--s-low)',
                    }}
                    onClick={() => setCategory(c.id)}
                  >
                    {active && (
                      <motion.span
                        layoutId="web-support-category-pill"
                        transition={SPRING_FAST}
                        style={{
                          position: 'absolute',
                          inset: 0,
                          borderRadius: 'inherit',
                          backgroundColor: 'var(--accent)',
                        }}
                      />
                    )}
                    <span style={{ position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      {c.icon}
                      <span>{c.label}</span>
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label htmlFor="support-email" style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                {t('emailLabel')}
              </label>
              <input
                id="support-email"
                type="email"
                required
                data-no-track="true"
                className="parry-input"
                placeholder={t('emailLabel')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label htmlFor="support-version" style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                {t('versionLabel')}
              </label>
              <input
                id="support-version"
                type="text"
                data-no-track="true"
                className="parry-input tabular"
                placeholder="0.4.0"
                value={appVersion}
                onChange={(e) => setAppVersion(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label htmlFor="support-priority" style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                {t('supportPriorityLabel')}
              </label>
              <select
                id="support-priority"
                data-no-track="true"
                className="parry-select"
                value={priority}
                onChange={(e) => setPriority(e.target.value as FeedbackPriority)}
              >
                {priorities.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="support-subject" style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
              {t('supportSubjectLabel')}
            </label>
            <input
              id="support-subject"
              type="text"
              required
              data-no-track="true"
              className="parry-input"
              placeholder={t('supportSubjectLabel')}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="support-message" style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
              {t('supportMessageLabel')}
            </label>
            <textarea
              id="support-message"
              required
              maxLength={4000}
              data-no-track="true"
              className="parry-textarea"
              placeholder={t('supportMessageLabel')}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              style={{ minHeight: 132 }}
            />
          </div>

          <motion.button
            whileHover={{ y: -1, scale: 1.01 }}
            whileTap={TAP_PRESS}
            transition={SPRING_FAST}
            type="submit"
            disabled={busy}
            className="parry-btn parry-btn-primary parry-btn-lg"
            data-track-id="support-submit"
          >
            {t('submitTicket')}
          </motion.button>
        </form>
      </section>

      {/* Right 5 cols: Concise Helpful Guide & Recent Messages (alignSelf: 'start') */}
      <aside
        className="col-span-5"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          alignSelf: 'start',
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING_DEFAULT}
          className="parry-surface-low"
          style={{
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ fontWeight: 600, fontSize: 15, color: 'var(--ink)' }}>
            {t('supportGuideTitle')}
          </div>
          <ul
            style={{
              margin: 0,
              paddingLeft: 18,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              fontSize: 13.5,
              color: 'var(--ink-2)',
              lineHeight: 1.55,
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
          style={{
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div style={{ fontWeight: 600, fontSize: 15, color: 'var(--ink)' }}>
            {t('supportHistoryTitle')}
          </div>

          {!user ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.6 }}>
                {copy.signInHint}
              </p>
              {onOpenAuth && (
                <motion.button
                  whileTap={TAP_PRESS}
                  transition={SPRING_FAST}
                  type="button"
                  className="parry-btn parry-btn-tonal"
                  onClick={onOpenAuth}
                  data-track-id="support-signin-btn"
                >
                  <IconLogIn size={14} />
                  <span>{t('signIn')}</span>
                </motion.button>
              )}
            </div>
          ) : myTickets.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)' }}>
              {copy.noMessages}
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
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <strong style={{ fontSize: 13.5 }}>{tk.subject}</strong>
                      <span
                        className={`parry-badge ${
                          tk.status === 'resolved' ? 'parry-badge-active' : 'parry-badge-accent'
                        }`}
                      >
                        {statusLabel(tk.status)}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>
                      {tk.platform} · {tk.category} · v{tk.appVersion || '0.4.0'}
                    </div>
                    {tk.adminNote && (
                      <div
                        style={{
                          fontSize: 12.5,
                          padding: '8px 10px',
                          borderRadius: 8,
                          backgroundColor: 'var(--s-low)',
                          color: 'var(--ink)',
                        }}
                      >
                        {copy.teamReply}: {tk.adminNote}
                      </div>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </motion.div>
      </aside>
    </div>
  );
}
