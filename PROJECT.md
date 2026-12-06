# Project: Parry Focus — Product Launch Overhaul

## Architecture
Parry Focus is an npm workspaces monorepo (`packages/shared`, `apps/web`, `apps/desktop` Tauri v2 + Rust) deployed on Firebase Hosting (`parry-focus` -> `https://parry-focus.web.app`, GCP/Firebase project `studysync-al-2026`) with Windows `.msi` and `-setup.exe` installers published via GitHub Actions (`achala500/parry-launch`) to GitHub Releases (`v0.2.0`).

```
packages/shared (@parry/shared)
 ├── src/tokens.css        (Editorial launch dark/light design tokens, high-contrast buttons/badges, responsive header, smooth hold-fill primitives)
 ├── src/icons.tsx         (Cohesive lucide-react icon wrappers + custom geometric deflection ParryMark)
 ├── src/types.ts          (UserProfile + ToS/cookies, FeedbackTicket + userStats/diagnostics, CookiePreferences, runtime types)
 ├── src/firebase.ts       (Persistent Auth: indexedDBLocalPersistence + browserLocalPersistence fallback, no forced select_account)
 ├── src/analytics.ts      (CookiePreferences persistence + ParryAnalyticsEngine + purgeUserTelemetry)
 ├── src/ConsentBanner.tsx (Bottom-left banner + CookiePreferencesModal)
 ├── src/legal.ts          (TOS_VERSION + structured plain-language Terms of Service metadata/keys)
 ├── src/LanguageSwitcher.tsx (Accessible 8-language switcher with dark/light high contrast)
 └── src/i18n/             (100% key parity across en, es, fr, de, ja, ko, zh, pt — strict Record<Locale, TranslationDict>, zero technical jargon)
       ▲                                    ▲
       │                                    │
apps/web (@parry/web)                 apps/desktop (@parry/desktop + src-tauri)
 ├── Editorial launch photography      ├── Frameless titlebar (visible Sign in + LanguageSwitcher)
 │   from root media/ + favicon.svg    ├── Blocking versioned In-App Terms of Service gate + Settings viewer
 ├── Full-bleed editorial HomePage     ├── Built-in Support & Feedback tab -> Firestore /feedback
 │   + isolated <CalmCheckInStudio />  │   with auto-attached User Statistics + opt-in Diagnostics bundle
 ├── Responsive 390px header + Login   ├── Refined InterventionScreen hold-to-pause animation
 ├── CookiePreferencesModal + footer   ├── 100% 8-language i18n, zero jargon
 ├── Fixed Support/Changelog/Pricing/  └── Rust backend: enhanced native_health_check() + PNA CORS header
 │   Portal/DesktopAuth/Legal/Admin        + cargo test unit tests
 └── Firebase Hosting (SPA rewrite)
```

## Feature Inventory
Every Survey feature and user requirement from `ORIGINAL_REQUEST.md` is assigned to a milestone (zero unassigned):

| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| F1 | Shared Design Tokens & Cohesive Icons | Upgrade `tokens.css` (editorial typography scale, cinema dark & alabaster light surfaces, glass header, dark contrast fixes on `.parry-btn-tonal`/`.parry-badge-accent`/`LanguageSwitcher`, responsive header classes, GPU hold-fill primitives); install `lucide-react` in `@parry/shared` and replace broken/jagged SVGs + replace `ParryMark` with crisp deflection logo from root `favicon.svg` | M1 | ORIGINAL_REQUEST, Survey 1 & 2 |
| F2 | Persistent Auth & Zero Repeated-Login Friction | Configure explicit `[indexedDBLocalPersistence, browserLocalPersistence]` + `browserPopupRedirectResolver` in `packages/shared/src/firebase.ts`; remove forced `prompt: 'select_account'` from default `googleProvider`; add `authLoading` guard and visible Sign In button + user avatar/menu in web header (`M2`) and desktop titlebar (`M3`); add `Access-Control-Allow-Private-Network: true` to Rust loopback `OPTIONS` (`M3`) | M1, M2, M3 | ORIGINAL_REQUEST, Survey 1, 2, 3 |
| F3 | 100% 8-Language Translation & Zero Jargon | Purge ALL technical jargon (`Monotonic session clock`, `Win32 Shield`, `hosts file`, `DNS tampering`, `kernel drivers`, `PPP`, `nonce`, `local callback`, `Telemetry`, `Blocked executables`, `click heatmaps`, etc.) across all 8 locales (`en`, `es`, `fr`, `de`, `ja`, `ko`, `zh`, `pt`); enforce strict `Record<Locale, TranslationDict>` compile-time 100% key parity; wire `t()` across 100% of web (`M2`) and desktop (`M3`) UI | M1, M2, M3 | ORIGINAL_REQUEST, Survey 1, 2, 3 |
| F4 | Website Cookie Preferences Banner & Modal | Add `CookiePreferences` (`essential: true`, `preferences`, `analytics`, `version`, `updatedAt`) & storage helpers in `@parry/shared`; upgrade bottom-left `ConsentBanner` with "Cookie Preferences" action; build `<CookiePreferencesModal />`; add "Cookie Preferences" footer trigger in `apps/web` (`M2`) | M1, M2 | ORIGINAL_REQUEST, Survey 1 & 2 |
| F5 | Shared Feedback Stats/Diagnostics & ToS Contracts | Extend `FeedbackTicket` with optional `source`, `diagnosticsIncluded`, `userStats`, `diagnostics`; extend `UserProfile` with `tosAcceptedVersion`, `tosAcceptedAt`, `cookiePreferences`; export `TOS_VERSION` and structured plain-language Terms of Service sections/keys in `@parry/shared`; verify `firestore.rules` compatibility | M1 | ORIGINAL_REQUEST, Survey 1 & 3 |
| F6 | Cinematic Editorial Product-Launch Web Overhaul | Curate & copy editorial product photography from root `media/` into `apps/web/public/media/` + copy `favicon.svg` into `apps/web/public/` (retiring generic sci-fi `public/visuals/*.jpg`); load editorial webfonts in `apps/web/index.html`; allow full-bleed bands on `/`; build Apple/cinema-grade `HomePage` with adaptive dark/light photography; isolate silky GPU-driven `<CalmCheckInStudio />` (single crisp breathing halo + liquid-fill hold pill, zero competing 6 rings or 60fps root re-renders); fix 390px mobile header (zero horizontal overflow) | M2 | ORIGINAL_REQUEST, Survey 2 |
| F7 | Web Pages QA Fixes & Admin Inbox Upgrade | Fix SupportPage (`Priority: Normal` width/responsive grid, unified active pill contrast, `alignSelf: 'start'` + helpful right sidebar, fallback v0.2.0); fix ChangelogPage (high-contrast `.msi` button, `beta` empty state with reset CTA, unified pill borders, plain human release notes); localize Pricing, Portal, DesktopAuth, Legal, Footer; render attached desktop `userStats` & `diagnostics` in AdminPage Support Inbox | M2 | ORIGINAL_REQUEST, Survey 2 & 3 |
| F8 | Desktop Built-in Support & Feedback + Stats & Opt-In Diagnostics | Enhance Rust `native_health_check()` with `appVersion`, `osVersion`, `totalMemoryMb`, `cpuCount` via `sysinfo` + add Rust `cargo test` unit tests; extract `computeDesktopUserStats()` (sessions, hours, completion rate, interceptions, current/longest streaks, active policies/schedules) + privacy-safe runtime error ring-buffer; build built-in `SupportView.tsx` tab submitting directly to Firestore `/feedback` with auto-attached user stats + opt-in previewable diagnostic bundle + signed-in ticket history | M3 | ORIGINAL_REQUEST, Survey 3 |
| F9 | Desktop In-App Terms of Service & UI/Animation Polish | Build blocking first-launch / version-mismatch `TermsModal.tsx` gate (with built-in `LanguageSwitcher`, persisted to `localStorage` + synced to Firestore `users/{uid}` when signed in); add Legal & Terms section in `SettingsView.tsx` to re-read anytime; visible Sign In CTA + `LanguageSwitcher` in titlebar; fix `onAuthStateChanged` deps & `authLoading` guard; upgrade `InterventionScreen.tsx` tactile liquid-fill hold animation; replace inline window SVGs with `@parry/shared` icons; replace ~45 hardcoded English strings with `t()` | M3 | ORIGINAL_REQUEST, Survey 3 |
| F10 | CI/CD, GitHub Release `v0.2.0`, Checksums & Live Deployment | Immediate bootstrap (`M0`): commit & push fixed `.github/workflows/build-desktop-windows.yml` + `firebase.json` (`** -> /index.html`) and re-tag `v0.2.0` so live SPA 404s and `.msi`/`.exe` 404s resolve immediately while M1–M3 run. Final release (`M4`): clean plain-human `latest.json` notes, parameterize `*${tag}.zip`, fix `deploy-firebase.yml` SHA256SUMS overwrite race, update `downloads/manifest.json` & `apps/web/public/downloads/manifest.json` to `v0.2.0` + `achala500/parry-launch`, push final code + re-tag `v0.2.0`, deploy Firebase Hosting, and verify live HTTP 200 on all routes & downloads | M0, M4 | ORIGINAL_REQUEST, Survey 1, 2, 3 |
| F11 | Opaque-Box E2E Test Suite & Tier-5 Adversarial Hardening | Build requirement-driven 4-tier E2E test suite (`tests/e2e/`) using Python Playwright (`/usr/bin/google-chrome`) + Node i18n/contract verifiers covering web (desktop + 390px mobile), desktop UI (`localhost:1420`), `/admin` Founder Studio, 8-language parity, jargon checks, cookies, ToS, Support/Feedback + draft fallback, hold animation, and live deployment/downloads; publish `TEST_READY.md`; pass 100% Tiers 1-4 sequentially and harden via Tier 5 white-box Challenger loop | E2E Track & M4 | Project Pattern, Survey 3 |
| F12 | Firebase Auth/Firestore Resilience, Error Humanization & Setup Guide | Add `mapFirebaseError(err, t)` and `ensureUserProfile(db, user, defaults?)` in `packages/shared/src/firebase.ts` so sign-in/sign-up auto-initializes `/users/{uid}` (`setDoc(..., { merge: true })`) and maps `auth/operation-not-allowed`, `auth/unauthorized-domain`, `auth/popup-blocked`, `auth/invalid-credential`, `permission-denied` to polite localized human messages (never raw `Firebase: Error (...)`); verify `firestore.rules` validity; create `docs/FIREBASE-CONSOLE-SETUP.md` with exact 3 Firebase Console actions; preserve Support/Feedback drafts (`localStorage` + Copy/Retry) on `permission-denied` in web (`M2`) and desktop (`M3`) | M1, M2, M3 | Urgent Follow-up (2026-12-06T05:21Z) |
| F13 | Founder Studio (`/admin`) Simultaneous Overhaul | Overhaul `apps/web/src/pages/AdminPage.tsx`, `MemberDrawer.tsx`, `DatabaseManager.tsx`, `CommandPalette.tsx`, and `screening.ts`: ultra-clean calm responsive layout (zero mobile/tablet clipping, plain everyday human language, zero jargon/slop, localized via `t()`); real-time member screening + clickable Member Profile Drawer; Behavior & Heatmaps; Releases/Changelog Publisher + live OTA monitor; Support Inbox with desktop `userStats` & `diagnostics` bundle viewer; Live Site Controls (`/system_config/runtime`); 8-collection safe Database Manager; clear Firebase/Firestore rules & `/admins/{uid}` setup status indicator | M2 | Urgent Follow-up (2026-12-06T05:21Z) |

## Milestones

| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M0 | `ci-release-bootstrap` | Immediate targeted commit & push of `.github/workflows/build-desktop-windows.yml` and `firebase.json` ONLY + force re-tag `v0.2.0` to trigger Windows installer Release `v0.2.0` and Firebase SPA rewrite deployment immediately in parallel with M1–M3 | none | IN_PROGRESS |
| M1 | `shared-foundation` | `packages/shared/**`, `firestore.rules`, `docs/FIREBASE-CONSOLE-SETUP.md`, root `package.json`/`package-lock.json` (`lucide-react`): F1, F2 (shared auth), F3 (complete 8-lang i18n + zero jargon), F4 (cookies/modal), F5 (types + ToS), F12 (shared `mapFirebaseError`, `ensureUserProfile`, `firestore.rules` check, setup guide) | none | IN_PROGRESS |
| E2E | `e2e-testing-track` | `tests/e2e/**`, `TEST_INFRA.md`, `TEST_READY.md`: Opaque-box 4-tier E2E test suite covering F1–F13 | none (runs in parallel with M0–M3) | IN_PROGRESS |
| M2 | `web-launch` | `apps/web/**`: F6 (editorial photography, webfonts, cinematic HomePage, isolated `<CalmCheckInStudio />`, responsive 390px header, visible Login CTA + Quick Sign-In modal), F7 (Support/Changelog/Pricing/Portal/DesktopAuth/Legal fixes, 100% 8-lang `t()` coverage, Cookie Preferences footer trigger, draft preservation), F12 (auto-init `/users/{uid}` + humanized errors), F13 (`/admin` Founder Studio full overhaul + diagnostic bundle viewer + Firestore/admin status banner) | M1 | PLANNED |
| M3 | `desktop-overhaul` | `apps/desktop/**` (React/TS + `src-tauri` Rust): F8 (built-in `SupportView.tsx` + stats + opt-in diagnostics + draft preservation + enhanced `native_health_check` + Rust tests), F9 (blocking versioned `TermsModal.tsx` + Settings re-read, visible titlebar Sign In + `LanguageSwitcher` + PNA CORS header, refined `InterventionScreen` hold animation, 100% 8-lang `t()` coverage), F12 (auto-init `/users/{uid}` + humanized errors) | M1 (runs in parallel with M2) | PLANNED |
| M4 | `release-deploy-final` | `.github/workflows/**`, `firebase.json`, `downloads/**`, git commit/push/re-tag `v0.2.0`, live Firebase deploy & download verification + Final Milestone Phase 1 (100% E2E Tiers 1–4) & Phase 2 (Tier 5 Adversarial Hardening) | M0, M2, M3, E2E (`TEST_READY.md`) | PLANNED |

## Interface Contracts

### `@parry/shared` ↔ `apps/web` & `apps/desktop`

1. **Icons (`packages/shared/src/icons.tsx`)**:
   - Preserve ALL 27 existing export names (`ParryMark`, `IconShield`, `IconClock`, `IconZap`, `IconSettings`, `IconBarChart`, `IconCalendar`, `IconLayers`, `IconUser`, `IconCheck`, `IconX`, `IconPlus`, `IconPlay`, `IconPause`, `IconStop`, `IconDownload`, `IconGlobe`, `IconSun`, `IconMoon`, `IconTrash`, `IconRefresh`, `IconLock`, `IconUnlock`, `IconCpu`, `IconSliders`, `IconActivity`, `IconExternalLink` — verify exact list from existing `icons.tsx`).
   - Replace hand-coded wireframe glyphs with `lucide-react` wrappers (`strokeWidth={1.75}`, uniform `size` prop) while replacing `ParryMark` with the clean geometric deflection SVG from repo root `favicon.svg`.
   - Export new icons: `IconLogIn`, `IconLogOut`, `IconCookie`, `IconFileText`, `IconMessageSquare`, `IconChevronDown`, `IconSparkles`, `IconBug`, `IconMinimize`, `IconMaximize`, `IconHelpCircle`, `IconHeart`, `IconArrowRight`, `IconCopy`, `IconAlertCircle`.

2. **Auth & Error Helpers (`packages/shared/src/firebase.ts`)**:
   - `getFirebaseAuth(): Auth` — initializes via `initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver })` with safe fallback to `getAuth(app)` + `setPersistence(auth, browserLocalPersistence)` if already initialized.
   - `googleProvider: GoogleAuthProvider` — does NOT force `prompt: 'select_account'`.
   - `googleSwitchAccountProvider: GoogleAuthProvider` — sets `prompt: 'select_account'` for explicit "Switch account" action only.
   - `ensureUserProfile(db: Firestore, user: User, extra?: Partial<UserProfile>): Promise<{ ok: boolean; permissionDenied?: boolean; error?: unknown }>` — safely writes/merges `/users/{uid}` on sign-in/sign-up (`setDoc(doc(db, 'users', user.uid), { uid, email, displayName, photoURL, updatedAt, ...extra }, { merge: true })`), returning structured status without throwing raw errors on `permission-denied`.
   - `mapFirebaseError(err: unknown, t: TranslateFn): { code: string; message: string; isPermissionDenied: boolean; isAuthConfigIssue: boolean }` — maps `auth/operation-not-allowed`, `auth/unauthorized-domain`, `auth/popup-blocked`, `auth/popup-closed-by-user`, `auth/invalid-credential`, `auth/wrong-password`, `auth/user-not-found`, `auth/email-already-in-use`, `auth/weak-password`, `auth/network-request-failed`, `permission-denied` into polite localized human messages.
   - Re-exports: `setPersistence`, `browserLocalPersistence`, `indexedDBLocalPersistence`, `signInWithRedirect`, `getRedirectResult`, plus all existing auth/firestore exports.

3. **i18n (`packages/shared/src/i18n/*`)**:
   - `SUPPORTED_LOCALES`: `en`, `es`, `fr`, `de`, `ja`, `ko`, `zh`, `pt`.
   - `DICTIONARIES: Record<Locale, TranslationDict>` (STRICT — NO `Partial<TranslationDict>`!). Every key in `en.ts` MUST exist in all 7 other locales with natural, polite, everyday human translations (zero technical jargon).
   - Keep `createTranslator(locale)`, `detectBrowserLocale()`, `getBcp47()`, `formatLocaleNumber()`, `formatLocaleCurrency()`, `formatLocaleDate()` signatures backward-compatible.

4. **Cookies & Consent (`packages/shared/src/types.ts`, `analytics.ts`, `ConsentBanner.tsx`)**:
   - `CookiePreferences`: `{ essential: true; preferences: boolean; analytics: boolean; version: string; updatedAt: string }`.
   - `COOKIE_POLICY_VERSION = '2026-12-06'`.
   - Helpers in `analytics.ts`: `loadCookiePreferences(): CookiePreferences | null`, `saveCookiePreferences(prefs: Omit<CookiePreferences, 'essential' | 'version' | 'updatedAt'>): CookiePreferences`, `hasCookieDecision(): boolean`. Saving preferences synchronizes `ParryAnalyticsEngine.setConsent(prefs.analytics)`.
   - `ConsentBanner` props: `{ visible: boolean; t: TranslateFn; onAllow: () => void; onEssential: () => void; onCustomize?: () => void }`.
   - `CookiePreferencesModal` props: `{ open: boolean; preferences: CookiePreferences; t: TranslateFn; onSave: (next: { preferences: boolean; analytics: boolean }) => void; onClose: () => void }`.

5. **Terms of Service (`packages/shared/src/legal.ts` & `types.ts`)**:
   - `TOS_VERSION = '2026-12-06'`.
   - `UserProfile` optional fields: `tosAcceptedVersion?: string`, `tosAcceptedAt?: string`, `cookiePreferences?: CookiePreferences`.
   - `getTermsSections(t: TranslateFn): Array<{ id: string; title: string; body: string }>` returning localized plain-language ToS sections for all 8 languages.

6. **Support, User Stats & Diagnostics (`packages/shared/src/types.ts` ↔ `apps/desktop` ↔ `apps/web/src/pages/AdminPage.tsx` ↔ Firestore `/feedback`)**:
   - `FeedbackUserStats`: `{ totalSessions: number; completedSessions: number; totalFocusMinutes: number; deepWorkHours: number; completionRate: number; interceptionsBlocked: number; currentStreakDays: number; longestStreakDays: number; activePoliciesCount: number; schedulesCount: number; planTier: PlanTier }`.
   - `FeedbackDiagnostics`: `{ appVersion: string; os: string; osVersion?: string; arch: string; engine: string; nativeReady: boolean; totalMemoryMb?: number; cpuCount?: number; locale: Locale; theme: ThemeMode; accent: AccentPreset; syncEnabled: boolean; syncStatus: string; pendingSyncCount: number; lastSyncedAt: string | null; recentErrors: Array<{ timestamp: string; source: string; message: string }>; collectedAt: string }`.
   - `FeedbackTicket` optional fields: `source?: 'web' | 'desktop'`, `diagnosticsIncluded?: boolean`, `userStats?: FeedbackUserStats`, `diagnostics?: FeedbackDiagnostics`.
   - Firestore `/feedback` documents ALWAYS include required fields `['email', 'category', 'platform', 'subject', 'message', 'status', 'createdAt']` (`message.size() <= 4000`).

7. **Desktop Rust ↔ Frontend (`apps/desktop/src-tauri/src/lib.rs` ↔ `apps/desktop/src/bridge.ts`)**:
   - `native_health_check()` returns `{ engine, os, arch, ready, appVersion, osVersion, totalMemoryMb, cpuCount }`.
   - Loopback auth `OPTIONS` response includes `Access-Control-Allow-Private-Network: true`.

## Code Layout

- `packages/shared/src/` — Shared TypeScript library (`@parry/shared`): `tokens.css`, `icons.tsx`, `types.ts`, `firebase.ts`, `analytics.ts`, `theme.ts`, `legal.ts`, `ConsentBanner.tsx`, `LanguageSwitcher.tsx`, `i18n/en.ts`, `i18n/translations.ts`, `i18n/index.ts`, `index.ts`.
- `apps/web/` — Marketing launch site + Web Account Portal + Support + Changelog + Founder Studio (`@parry/web`):
  - `apps/web/index.html`
  - `apps/web/public/favicon.svg`, `apps/web/public/media/*` (curated editorial photos copied from repo root `media/`), `apps/web/public/downloads/*`
  - `apps/web/src/App.tsx`, `src/components/CalmCheckInStudio.tsx`, `src/components/QuickAuthModal.tsx`, `src/components/Reveal.tsx`, `src/pages/*`, `src/admin/*`
- `apps/desktop/` — Tauri v2 Windows Desktop App (`@parry/desktop`):
  - `apps/desktop/src/App.tsx`, `src/bridge.ts`, `src/store.ts`, `src/stats.ts`, `src/diagnostics.ts`, `src/syncQueue.ts`
  - `apps/desktop/src/components/SupportView.tsx`, `TermsModal.tsx`, `InterventionScreen.tsx`, `FocusWorkspace.tsx`, `AccountPanel.tsx`, `SettingsView.tsx`, `PoliciesView.tsx`, `SchedulesView.tsx`, `TelemetryView.tsx`, `WalkthroughModal.tsx`, `UpdaterToast.tsx`, `BootSplash.tsx`, `CapsuleView.tsx`
  - `apps/desktop/src-tauri/src/lib.rs` (plus Rust unit tests)
- `tests/e2e/` — Opaque-box E2E test suite (Python Playwright + Node verifiers), indexed by `TEST_INFRA.md` and signaled via `TEST_READY.md`.
- `.github/workflows/` — `build-desktop-windows.yml`, `deploy-firebase.yml`.
- `firebase.json`, `firestore.rules`, `firestore.indexes.json`, `downloads/`.
- `.agents/teamwork/` — Agent coordination metadata ONLY (never source code, tests, or assets).

## Canonical Build & Verification Commands
Run from `/home/antigravity/achala500/parry-launch`:
- Typecheck all workspaces: `npm run typecheck`
- Build web: `npm run build:web`
- Build desktop frontend: `npm run build:desktop`
- Full frontend build: `npm run build`
- Desktop Rust check: `cargo check --manifest-path apps/desktop/src-tauri/Cargo.toml --locked`
- Desktop Rust tests: `cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml --locked`
- Local Web preview (Playwright QA): `npx vite --port 4173 --strictPort` (or `npm run dev:web`)
- Local Desktop preview (Playwright QA): `npm run dev:desktop` (`http://localhost:1420`)
- Browser automation: Python 3.12 Playwright (`playwright 1.65.2`) driving `/usr/bin/google-chrome`
