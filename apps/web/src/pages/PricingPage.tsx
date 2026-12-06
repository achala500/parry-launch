import { useEffect, useState } from 'react';
import {
  IconCheck,
  IconGlobe,
  formatLocaleCurrency,
  type Locale,
  type PlanTier,
  type TranslationKey,
} from '@parry/shared';
import { BASE_USD_PRICES, resolveGeoPricing, type RegionalPricingResult } from '../pricing';

interface PricingPageProps {
  locale: Locale;
  t: (key: TranslationKey) => string;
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

  const plans: Array<{
    id: PlanTier;
    title: string;
    amount: string;
    cadence: string;
    highlight?: boolean;
    features: string[];
  }> = [
    {
      id: 'free',
      title: t('planFree'),
      amount: price(BASE_USD_PRICES.free),
      cadence: '',
      features: [
        'Local Windows focus sessions',
        'Standard and Timeout difficulty modes',
        'Floating focus capsule',
        'Local history export',
      ],
    },
    {
      id: 'pro_monthly',
      title: t('planProMonthly'),
      amount: price(BASE_USD_PRICES.pro_monthly),
      cadence: t('perMonth'),
      features: [
        'Everything in Free',
        'Deep Focus lock with System Tray protection',
        'Cloud sync across Windows devices',
        'Full 90-day consistency and policy charts',
      ],
    },
    {
      id: 'pro_yearly',
      title: t('planProYearly'),
      amount: price(BASE_USD_PRICES.pro_yearly),
      cadence: t('perYear'),
      highlight: true,
      features: [
        'Everything in Pro Monthly',
        'Save 33% with annual billing',
        'Priority support responses',
        'Early access to desktop updates',
      ],
    },
    {
      id: 'lifetime_vip',
      title: t('planLifetime'),
      amount: price(BASE_USD_PRICES.lifetime_vip),
      cadence: t('oneTime'),
      features: [
        'Pay once, keep all Pro features permanently',
        'All future Windows desktop releases included',
        'VIP profile badge in Account Portal',
        'Direct support channel',
      ],
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }} className="parry-enter">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 14 }}>
        <div>
          <h1 className="display-tight" style={{ margin: 0, fontSize: 34, fontWeight: 700 }}>
            {t('pricingTitle')}
          </h1>
          <p style={{ margin: '6px 0 0', fontSize: 15, color: 'var(--ink-2)' }}>
            {t('pricingSubtitle')}
          </p>
        </div>

        <span className={`parry-badge ${geo.regionalApplied ? 'parry-badge-active' : ''}`}>
          <IconGlobe size={13} />
          {t(geo.noticeKey)} · {geo.currency}
        </span>
      </div>

      {/* Asymmetric 2x2 paired layout (avoids generic 3-card grid) */}
      <div className="parry-grid-12">
        {plans.map((p, idx) => (
          <div
            key={p.id}
            className={`${idx % 2 === 0 ? 'col-span-5' : 'col-span-7'} ${p.highlight ? 'parry-surface' : 'parry-surface-low'}`}
            style={{
              padding: 26,
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              borderColor: p.highlight ? 'var(--accent)' : undefined,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 600, fontSize: 16 }}>{p.title}</span>
              {p.highlight && <span className="parry-badge parry-badge-accent">Recommended</span>}
            </div>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
              <span className="tabular display-tight" style={{ fontSize: 34, fontWeight: 700 }}>
                {p.amount}
              </span>
              {p.cadence && <span style={{ fontSize: 13, color: 'var(--ink-2)' }}>{p.cadence}</span>}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
              {p.features.map((f) => (
                <div key={f} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, color: 'var(--ink-2)' }}>
                  <span style={{ color: 'var(--status-active)', display: 'flex' }}>
                    <IconCheck size={14} />
                  </span>
                  <span>{f}</span>
                </div>
              ))}
            </div>

            <button
              type="button"
              className={`parry-btn parry-btn-lg ${p.highlight ? 'parry-btn-primary' : ''}`}
              data-track-id={`pricing-select-${p.id}`}
              onClick={() => onSelectPlan(p.id)}
            >
              {t('selectPlan')}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
