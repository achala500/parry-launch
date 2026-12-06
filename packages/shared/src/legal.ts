import type { TranslateFn, TranslationKey } from './i18n';
import { TOS_VERSION } from './types';

export { TOS_VERSION };

export interface TermsSection {
  id: string;
  title: string;
  body: string;
}

function pickTranslation(
  t: TranslateFn | undefined,
  key: TranslationKey,
  fallback: string,
): string {
  if (!t) return fallback;
  try {
    const val = t(key);
    if (typeof val === 'string' && val.trim().length > 0 && val !== key) {
      return val;
    }
  } catch {
    // ignore missing translation key
  }
  return fallback;
}

export function getTermsSections(t: TranslateFn): TermsSection[] {
  return [
    {
      id: 'purpose',
      title: pickTranslation(t, 'tosSec1Title', '1. Using PARRY peacefully and fairly'),
      body: pickTranslation(
        t,
        'tosSec1Body',
        'PARRY is built for personal and professional focus on Windows. Please use the app responsibly and do not tamper with, resell, or redistribute the software without permission.',
      ),
    },
    {
      id: 'privacy',
      title: pickTranslation(t, 'tosSec2Title', '2. Your focus data stays yours'),
      body: pickTranslation(
        t,
        'tosSec2Body',
        'Window checks happen strictly on your own computer so PARRY knows when to pause a distracting app. We never read, store, or upload your window titles or what you type.',
      ),
    },
    {
      id: 'account-plans',
      title: pickTranslation(t, 'tosSec3Title', '3. Accounts, sync, and plans'),
      body: pickTranslation(
        t,
        'tosSec3Body',
        'You can use PARRY locally without an account or sign in to sync your rules and history. Paid plans and 14-day refund requests are handled politely through our support team.',
      ),
    },
    {
      id: 'insights',
      title: pickTranslation(t, 'tosSec4Title', '4. Optional usage insights'),
      body: pickTranslation(
        t,
        'tosSec4Body',
        'You choose whether to share anonymous error reports and usage patterns. Essential storage is only used for sign-in, language, and theme preferences.',
      ),
    },
    {
      id: 'updates',
      title: pickTranslation(t, 'tosSec5Title', '5. Updates and changes'),
      body: pickTranslation(
        t,
        'tosSec5Body',
        'We may update PARRY and these terms as the app grows. Whenever terms change meaningfully, we will ask you to review them right here.',
      ),
    },
  ];
}
