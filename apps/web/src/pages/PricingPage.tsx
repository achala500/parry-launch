import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  HOVER_LIFT,
  SPRING_DEFAULT,
  SPRING_FAST,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
  TAP_PRESS,
  IconCheck,
  IconGlobe,
  formatLocaleCurrency,
  type Locale,
  type PlanTier,
  type TranslateFn,
} from '@parry/shared';
import { BASE_USD_PRICES, resolveGeoPricing, type RegionalPricingResult } from '../pricing';

const PRICING_COPY: Record<
  Locale,
  {
    popularBadge: string;
    freeFeatures: string[];
    proMonthlyFeatures: string[];
    proYearlyFeatures: string[];
    lifetimeFeatures: string[];
  }
> = {
  en: {
    popularBadge: 'Popular · -33%',
    freeFeatures: [
      'Focus sessions on your Windows PC',
      'Standard and calm Timeout modes',
      'Floating focus timer window',
      'Export your local history anytime',
    ],
    proMonthlyFeatures: [
      'Everything included in Free',
      'Deep Focus mode with system tray protection',
      'Sync focus rules and progress across devices',
      'Full 90-day calendar and progress charts',
    ],
    proYearlyFeatures: [
      'Everything included in Pro Monthly',
      'Save 33% with annual billing',
      'Priority responses from our support team',
      'Early access to upcoming Windows updates',
    ],
    lifetimeFeatures: [
      'Pay once and keep all Pro features permanently',
      'Every future Windows release included',
      'Lifetime VIP badge in your account',
      'Direct priority support channel',
    ],
  },
  es: {
    popularBadge: 'Popular · -33%',
    freeFeatures: [
      'Sesiones de enfoque en tu PC Windows',
      'Modos Estándar y Pausa consciente',
      'Temporizador flotante siempre visible',
      'Exporta tu historial local cuando quieras',
    ],
    proMonthlyFeatures: [
      'Todo lo incluido en el plan gratuito',
      'Enfoque profundo con protección en la bandeja',
      'Sincroniza reglas y progreso entre dispositivos',
      'Calendario completo de 90 días y gráficos',
    ],
    proYearlyFeatures: [
      'Todo lo incluido en Pro Mensual',
      'Ahorra un 33% con facturación anual',
      'Respuestas prioritarias de nuestro equipo',
      'Acceso anticipado a nuevas funciones',
    ],
    lifetimeFeatures: [
      'Paga una vez y conserva todas las funciones Pro',
      'Todas las futuras versiones de Windows incluidas',
      'Insignia VIP permanente en tu cuenta',
      'Canal de soporte prioritario directo',
    ],
  },
  fr: {
    popularBadge: 'Populaire · -33%',
    freeFeatures: [
      'Sessions de concentration sur votre PC Windows',
      'Modes Standard et Pause consciente',
      'Minuteur flottant compact',
      'Exportez votre historique local à tout moment',
    ],
    proMonthlyFeatures: [
      'Tout ce qui est inclus dans Gratuit',
      'Concentration profonde avec protection discrète',
      'Synchronisation des règles et du suivi entre appareils',
      'Calendrier de 90 jours et graphiques complets',
    ],
    proYearlyFeatures: [
      'Tout ce qui est inclus dans Pro Mensuel',
      'Économisez 33% avec la facturation annuelle',
      'Réponses prioritaires de notre équipe support',
      'Accès anticipé aux prochaines mises à jour',
    ],
    lifetimeFeatures: [
      'Payez une fois, gardez toutes les fonctions Pro à vie',
      'Toutes les futures versions Windows incluses',
      'Badge VIP permanent sur votre compte',
      'Accès direct au support prioritaire',
    ],
  },
  de: {
    popularBadge: 'Beliebt · -33%',
    freeFeatures: [
      'Fokussitzungen lokal auf deinem Windows-PC',
      'Modi Standard und ruhige Auszeit',
      'Schwebender Fokus-Timer',
      'Lokalen Verlauf jederzeit exportieren',
    ],
    proMonthlyFeatures: [
      'Alles aus dem kostenlosen Tarif',
      'Tiefer Fokus mit Schutz in der Taskleiste',
      'Regeln und Fortschritt geräteübergreifend synchronisieren',
      'Vollständiger 90-Tage-Kalender und Diagramme',
    ],
    proYearlyFeatures: [
      'Alles aus Pro Monatlich',
      '33% sparen bei jährlicher Abrechnung',
      'Bevorzugte Antworten vom Support-Team',
      'Früher Zugriff auf neue Windows-Updates',
    ],
    lifetimeFeatures: [
      'Einmal zahlen und alle Pro-Funktionen dauerhaft behalten',
      'Alle künftigen Windows-Versionen inklusive',
      'VIP-Abzeichen direkt in deinem Konto',
      'Direkter, bevorzugter Support-Kanal',
    ],
  },
  ja: {
    popularBadge: '人気 · -33%',
    freeFeatures: [
      'Windows PCでのローカル集中セッション',
      'スタンダードおよびタイムアウトモード',
      'フローティング集中タイマー',
      'ローカル履歴をいつでもエクスポート可能',
    ],
    proMonthlyFeatures: [
      '無料プランのすべての機能',
      'システムトレイ保護付きディープフォーカス',
      'ルールと集中履歴のデバイス間同期',
      '90日間カレンダーと詳細な進捗グラフ',
    ],
    proYearlyFeatures: [
      'Pro 月額プランのすべての機能',
      '年額払いで33%お得',
      'サポートチームからの優先返信',
      '今後のWindowsアップデートへの先行アクセス',
    ],
    lifetimeFeatures: [
      '一度のお支払いでPro機能をずっと利用可能',
      '将来のすべてのWindows版リリースを含む',
      'アカウント内のVIPバッジ表示',
      '優先サポート窓口を直接利用可能',
    ],
  },
  ko: {
    popularBadge: '인기 · -33%',
    freeFeatures: [
      'Windows PC에서의 로컬 집중 세션',
      '기본 및 타임아웃 휴식 모드',
      '플로팅 집중 타이머',
      '로컬 기록 언제든 내보내기',
    ],
    proMonthlyFeatures: [
      '무료 플랜의 모든 기능 포함',
      '시스템 트레이 보호가 포함된 딥 포커스',
      '기기 간 집중 규칙과 기록 동기화',
      '90일 꾸준함 달력과 전체 차트',
    ],
    proYearlyFeatures: [
      'Pro 월간 플랜의 모든 기능 포함',
      '연간 결제로 33% 절약',
      '지원팀의 우선 답변 제공',
      '새로운 Windows 업데이트 사전 체험',
    ],
    lifetimeFeatures: [
      '한 번 결제로 모든 Pro 기능 영구 사용',
      '향후 모든 Windows 데스크톱 버전 포함',
      '계정 내 VIP 배지 제공',
      '전담 우선 지원 채널',
    ],
  },
  zh: {
    popularBadge: '推荐 · 省33%',
    freeFeatures: [
      '在您的 Windows 电脑上本地专注计时',
      '标准模式与冷静暂停模式',
      '悬浮专注计时器小窗',
      '随时导出您的本地专注记录',
    ],
    proMonthlyFeatures: [
      '包含免费版的全部功能',
      '带系统托盘保护的深度专注模式',
      '跨设备云端同步专注规则与进度',
      '完整的 90 天专注日历与图表',
    ],
    proYearlyFeatures: [
      '包含 Pro 月付版的全部功能',
      '按年订阅立省 33%',
      '支持团队优先回复',
      '抢先体验 Windows 新版本更新',
    ],
    lifetimeFeatures: [
      '一次买断，永久享有全部 Pro 功能',
      '包含未来所有 Windows 桌面更新',
      '账户内永久 VIP 徽章标识',
      '专属优先支持通道',
    ],
  },
  pt: {
    popularBadge: 'Popular · -33%',
    freeFeatures: [
      'Sessões de foco no seu PC Windows',
      'Modos Padrão e Pausa consciente',
      'Temporizador flutuante sempre visível',
      'Exporte seu histórico local quando quiser',
    ],
    proMonthlyFeatures: [
      'Tudo o que está incluído no Gratuito',
      'Foco profundo com proteção na bandeja',
      'Sincronize regras e progresso entre dispositivos',
      'Calendário completo de 90 dias e gráficos',
    ],
    proYearlyFeatures: [
      'Tudo o que está incluído no Pro Mensal',
      'Economize 33% na cobrança anual',
      'Respostas prioritárias da nossa equipe',
      'Acesso antecipado às novidades para Windows',
    ],
    lifetimeFeatures: [
      'Pague uma vez e mantenha todos os recursos Pro',
      'Todas as futuras versões para Windows incluídas',
      'Selo VIP permanente na sua conta',
      'Canal direto de suporte prioritário',
    ],
  },
};

interface PricingPageProps {
  locale: Locale;
  t: TranslateFn;
  regionalPricingEnabled?: boolean;
  onSelectPlan: (tier: PlanTier) => void;
}

export function PricingPage({
  locale,
  t,
  regionalPricingEnabled = true,
  onSelectPlan,
}: PricingPageProps) {
  const [geo, setGeo] = useState<RegionalPricingResult>({
    currency: 'USD',
    multiplier: 1,
    regionalApplied: false,
    countryCode: 'US',
    noticeKey: 'standardGlobalNotice',
  });

  useEffect(() => {
    if (!regionalPricingEnabled) {
      setGeo({
        currency: 'USD',
        multiplier: 1,
        regionalApplied: false,
        countryCode: 'US',
        noticeKey: 'standardGlobalNotice',
      });
      return;
    }
    let active = true;
    void resolveGeoPricing().then((res) => {
      if (active) setGeo(res);
    });
    return () => {
      active = false;
    };
  }, [regionalPricingEnabled]);

  const price = (usd: number) => {
    if (usd === 0) return formatLocaleCurrency(locale, 0, geo.currency);
    const raw = usd * geo.multiplier;
    const rounded = geo.currency === 'USD' ? raw : Math.round(raw);
    return formatLocaleCurrency(locale, rounded, geo.currency);
  };

  const copy = PRICING_COPY[locale] ?? PRICING_COPY.en;

  const plans: Array<{
    id: PlanTier;
    title: string;
    amount: string;
    cadence: string;
    highlight?: boolean;
    badge?: string;
    features: string[];
  }> = [
    {
      id: 'free',
      title: t('planFree'),
      amount: price(BASE_USD_PRICES.free),
      cadence: '',
      features: copy.freeFeatures,
    },
    {
      id: 'pro_monthly',
      title: t('planProMonthly'),
      amount: price(BASE_USD_PRICES.pro_monthly),
      cadence: t('perMonth'),
      features: copy.proMonthlyFeatures,
    },
    {
      id: 'pro_yearly',
      title: t('planProYearly'),
      amount: price(BASE_USD_PRICES.pro_yearly),
      cadence: t('perYear'),
      highlight: true,
      badge: copy.popularBadge,
      features: copy.proYearlyFeatures,
    },
    {
      id: 'lifetime_vip',
      title: t('planLifetime'),
      amount: price(BASE_USD_PRICES.lifetime_vip),
      cadence: t('oneTime'),
      features: copy.lifetimeFeatures,
    },
  ];

  return (
    <motion.div
      style={{ display: 'flex', flexDirection: 'column', gap: 24 }}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING_DEFAULT}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 14,
        }}
      >
        <div>
          <h1 className="display-tight" style={{ margin: 0, fontSize: 34, fontWeight: 700 }}>
            {t('pricingTitle')}
          </h1>
          <p style={{ margin: '6px 0 0', fontSize: 15, color: 'var(--ink-2)' }}>
            {t('pricingSubtitle')}
          </p>
        </div>

        <motion.span
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={SPRING_FAST}
          className={`parry-badge ${geo.regionalApplied ? 'parry-badge-active' : ''}`}
        >
          <IconGlobe size={13} />
          <span>
            {t(geo.noticeKey)} · {geo.currency}
          </span>
        </motion.span>
      </div>

      {/* Paired 2x2 Animated Plan Grid */}
      <motion.div
        className="parry-grid-12"
        variants={STAGGER_CONTAINER}
        initial="initial"
        animate="animate"
      >
        {plans.map((p, idx) => (
          <motion.div
            key={p.id}
            variants={STAGGER_ITEM}
            whileHover={HOVER_LIFT}
            transition={SPRING_DEFAULT}
            className={`${idx % 2 === 0 ? 'col-span-5' : 'col-span-7'} ${
              p.highlight ? 'parry-surface' : 'parry-surface-low'
            }`}
            style={{
              padding: 26,
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              borderColor: p.highlight ? 'var(--accent)' : undefined,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontWeight: 600, fontSize: 16 }}>{p.title}</span>
              {p.badge && (
                <motion.span
                  animate={{ scale: [1, 1.05, 1] }}
                  transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }}
                  className="parry-badge parry-badge-accent"
                >
                  {p.badge}
                </motion.span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
              <span className="tabular display-tight" style={{ fontSize: 34, fontWeight: 700 }}>
                {p.amount}
              </span>
              {p.cadence && <span style={{ fontSize: 13, color: 'var(--ink-2)' }}>{p.cadence}</span>}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
              {p.features.map((f) => (
                <div
                  key={f}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 13.5,
                    color: 'var(--ink-2)',
                  }}
                >
                  <span style={{ color: 'var(--status-active)', display: 'flex', flexShrink: 0 }}>
                    <IconCheck size={14} />
                  </span>
                  <span>{f}</span>
                </div>
              ))}
            </div>

            <motion.button
              whileHover={{ y: -1, scale: 1.012 }}
              whileTap={TAP_PRESS}
              transition={SPRING_FAST}
              type="button"
              className={`parry-btn parry-btn-lg ${p.highlight ? 'parry-btn-primary' : ''}`}
              style={{
                borderColor: p.highlight ? 'transparent' : 'var(--hairline-strong)',
              }}
              data-track-id={`pricing-select-${p.id}`}
              onClick={() => onSelectPlan(p.id)}
            >
              {t('selectPlan')}
            </motion.button>
          </motion.div>
        ))}
      </motion.div>
    </motion.div>
  );
}
