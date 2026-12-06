export interface RegionalPricingResult {
  currency: string;
  multiplier: number;
  regionalApplied: boolean;
  countryCode: string;
  noticeKey: 'regionalAppliedNotice' | 'standardGlobalNotice';
}

interface RegionRule {
  currency: string;
  multiplier: number;
  tzPrefixes: string[];
}

const PPP_REGIONS: Record<string, RegionRule> = {
  IN: { currency: 'INR', multiplier: 35, tzPrefixes: ['Asia/Kolkata', 'Asia/Calcutta'] },
  LK: { currency: 'LKR', multiplier: 130, tzPrefixes: ['Asia/Colombo'] },
  BR: { currency: 'BRL', multiplier: 2.6, tzPrefixes: ['America/Sao_Paulo', 'America/Fortaleza', 'America/Recife', 'America/Manaus'] },
  MX: { currency: 'MXN', multiplier: 10, tzPrefixes: ['America/Mexico_City', 'America/Monterrey', 'America/Tijuana'] },
  PH: { currency: 'PHP', multiplier: 28, tzPrefixes: ['Asia/Manila'] },
  ID: { currency: 'IDR', multiplier: 7500, tzPrefixes: ['Asia/Jakarta', 'Asia/Makassar'] },
  PL: { currency: 'PLN', multiplier: 2.8, tzPrefixes: ['Europe/Warsaw'] },
  TR: { currency: 'TRY', multiplier: 16, tzPrefixes: ['Europe/Istanbul'] },
};

export const BASE_USD_PRICES = {
  free: 0,
  pro_monthly: 9,
  pro_yearly: 72,
  lifetime_vip: 149,
};

export async function resolveGeoPricing(): Promise<RegionalPricingResult> {
  const fallback: RegionalPricingResult = {
    currency: 'USD',
    multiplier: 1,
    regionalApplied: false,
    countryCode: 'US',
    noticeKey: 'standardGlobalNotice',
  };

  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const lang = (navigator.language || '').toLowerCase();

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    const res = await fetch('https://ipapi.co/json/', { signal: controller.signal });
    window.clearTimeout(timer);

    if (!res.ok) return fallback;
    const data = (await res.json()) as {
      country_code?: string;
      timezone?: string;
      org?: string;
    };

    const cc = (data.country_code || '').toUpperCase();
    const rule = PPP_REGIONS[cc];
    if (!rule) return fallback;

    // Cross-check IP timezone/country against browser Intl timezone + locale
    const tzMatches = rule.tzPrefixes.some((p) => tz.startsWith(p));
    const ipTzMatches = Boolean(data.timezone && tz && data.timezone === tz);
    const orgLower = (data.org || '').toLowerCase();
    const looksLikeProxy = /\b(vpn|proxy|hosting|cloud|datacenter|digitalocean|linode|hetzner|ovh|mullvad|nord|expressvpn)\b/.test(
      orgLower,
    );

    if (looksLikeProxy || (!tzMatches && !ipTzMatches)) {
      return fallback;
    }

    // Secondary sanity check for extreme mismatch
    if (!lang) return fallback;

    return {
      currency: rule.currency,
      multiplier: rule.multiplier,
      regionalApplied: true,
      countryCode: cc,
      noticeKey: 'regionalAppliedNotice',
    };
  } catch {
    return fallback;
  }
}
