import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  HOVER_LIFT,
  IconCheck,
  IconDownload,
  IconRefresh,
  SPRING_DEFAULT,
  SPRING_FAST,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
  TAP_PRESS,
  collection,
  createTranslator,
  formatLocaleDate,
  getDocs,
  getFirebaseDb,
  orderBy,
  query,
  type ChangelogEntry,
  type Locale,
  type TranslateFn,
} from '@parry/shared';
import { Reveal, onSpecularMove } from '../components/Reveal';

const BASELINE_RELEASES_BY_LOCALE: Record<Locale, ChangelogEntry[]> = {
  en: [
    {
      id: 'v0.4.0',
      version: '0.4.0',
      title: 'Signed Auto-Updater Recovery, Verified Self-Updater & GPU Motion Engine',
      date: '2026-12-06',
      channel: 'stable',
      platforms: ['Windows 11', 'Windows 10', 'Web Portal', 'Extension'],
      summary:
        'Replaces unsigned update bundles with real Tauri Ed25519 Minisign release signatures, adds a native Rust SHA-256 verified self-updater fallback that relaunches setup automatically, and brings spring-physics GPU animations across every screen.',
      highlights: [
        'Real Tauri Ed25519 signature verification in GitHub Actions + multi-target latest.json (NSIS & MSI)',
        'Native Rust HTTPS streaming + SHA256SUMS verification fallback with automatic elevation/relaunch',
        'GPU spring AnimatePresence route transitions, layoutId capsules, shimmer progress bars, and optical orbital prism',
      ],
      published: true,
    },
    {
      id: 'v0.3.0',
      version: '0.3.0',
      title: 'Visual App Picker with Real Icons, Shield Overlay & Screen Time Insights',
      date: '2026-12-06',
      channel: 'stable',
      platforms: ['Windows 11', 'Web Portal', 'Extension'],
      summary:
        'A major Windows desktop upgrade introducing real application discovery with native icons, non-destructive always-on-top Shield Overlay blocking, automatic idle-aware Screen Time insights, and an Emergency Override safety valve.',
      highlights: [
        'Added visual App Picker with real Windows icons, human names, categories, and one-tap switches (zero manual ID typing).',
        'Built continuous 400ms non-destructive app and browser-tab shielding that minimizes distractions safely and summons the always-on-top Shield Overlay.',
        'Added always-on idle-aware Screen Time insights with Today, 7-Day, and 30-Day stacked charts, Focus Score ring, and ranked Most Used Apps.',
        'Added Essential Always-Allowed safety tools (Settings, Calculator, Phone Link, Windows Security, Task Manager) plus a 10-second Deep Focus Emergency Override.',
        'Eliminated background PowerShell custom actions from the Windows MSI installer and embedded Microsoft WebView2 bootstrapper cleanly with custom EULA.',
      ],
      published: true,
    },
    {
      id: 'v0.2.0',
      version: '0.2.0',
      title: 'One-Click Google Sign-In, Account Hub & Calm Focus Polish',
      date: '2026-12-06',
      channel: 'stable',
      platforms: ['Windows 11', 'Web Portal', 'Extension'],
      summary:
        'A polished launch release introducing one-click Google sign-in for Windows, a synced Account Hub, resilient focus timers, and built-in desktop support.',
      highlights: [
        'Added one-click browser Google sign-in that connects smoothly back to PARRY on Windows.',
        'Launched the synced Account Hub with profile photo cropping, language, theme, and default focus mode settings.',
        'Kept committed focus timers steady across computer sleep and system time updates so sessions never lose progress.',
        'Added quiet background update checks so new improvements arrive smoothly when ready.',
        'Added built-in support and feedback inside the Windows app with optional app health details.',
        'Refreshed the website with calm workspace photography and an interactive check-in preview.',
      ],
      published: true,
    },
    {
      id: 'v0.1.0',
      version: '0.1.0',
      title: 'Windows 11 Flagship Release & Floating Focus Timer',
      date: '2026-12-05',
      channel: 'stable',
      platforms: ['Windows 11', 'Web Portal', 'Extension'],
      summary:
        'Initial release featuring the calm Windows 11 workspace, three focus modes, zero-typing pauses, and eight global languages.',
      highlights: [
        'Added Standard, Timeout (calm breath and 2.5s hold), and Deep Focus with System Tray protection.',
        'Introduced the compact always-on-top Floating Focus Timer and global Ctrl+Shift+P shortcut.',
        'Included eight global languages (English, Spanish, French, German, Japanese, Korean, Chinese, Portuguese).',
        'Added Obsidian Dark and Alabaster Light themes with four accent colors.',
        'Published verified Windows installers with SHA-256 file checks.',
      ],
      published: true,
    },
  ],
  es: [
    {
      id: 'v0.2.0',
      version: '0.2.0',
      title: 'Inicio con Google fluido, centro de cuenta y mejoras de enfoque',
      date: '2026-12-06',
      channel: 'stable',
      platforms: ['Windows 11', 'Web Portal', 'Extension'],
      summary:
        'Una versión cuidada con inicio de sesión en un clic con Google para Windows, centro de cuenta sincronizado, temporizadores estables y soporte integrado.',
      highlights: [
        'Inicio de sesión en un clic con Google desde el navegador conectado a PARRY en Windows.',
        'Nuevo centro de cuenta con recorte de foto de perfil, idioma, tema y modo de enfoque predeterminado.',
        'Temporizadores de enfoque estables incluso cuando el equipo entra en suspensión o cambia la hora.',
        'Comprobación discreta de actualizaciones automáticas en segundo plano.',
        'Pestaña de soporte integrada en la aplicación de Windows con detalles opcionales de diagnóstico.',
        'Sitio web renovado con fotografía serena y vista previa interactiva de pausa tranquila.',
      ],
      published: true,
    },
    {
      id: 'v0.1.0',
      version: '0.1.0',
      title: 'Lanzamiento inicial para Windows 11 y temporizador flotante',
      date: '2026-12-05',
      channel: 'stable',
      platforms: ['Windows 11', 'Web Portal', 'Extension'],
      summary:
        'Primera versión con el espacio de trabajo sereno para Windows 11, tres modos de sesión, pausas sin escribir y ocho idiomas.',
      highlights: [
        'Modos Estándar, Pausa consciente y Enfoque profundo con protección en la bandeja del sistema.',
        'Temporizador flotante siempre visible y atajo global Ctrl+Shift+P.',
        'Soporte completo para ocho idiomas y formato regional.',
        'Temas Oscuro Obsidiana y Claro Alabastro con cuatro colores de acento.',
        'Instaladores de Windows verificados con suma de comprobación SHA-256.',
      ],
      published: true,
    },
  ],
  fr: [
    {
      id: 'v0.2.0',
      version: '0.2.0',
      title: 'Connexion Google fluide, espace compte et finitions sereines',
      date: '2026-12-06',
      channel: 'stable',
      platforms: ['Windows 11', 'Web Portal', 'Extension'],
      summary:
        'Une mise à jour majeure apportant la connexion Google en un clic pour Windows, l’espace compte synchronisé, des minuteurs fiables et le support intégré.',
      highlights: [
        'Connexion Google en un clic depuis le navigateur vers PARRY sur Windows.',
        'Espace compte synchronisé avec recadrage de photo, langue, thème et mode de concentration par défaut.',
        'Minuteurs fiables même après la mise en veille du PC ou un changement d’heure.',
        'Vérification discrète des mises à jour automatiques en arrière-plan.',
        'Assistance intégrée directement dans l’application Windows avec diagnostic facultatif.',
        'Site web repensé avec des visuels apaisants et un aperçu interactif de la pause consciente.',
      ],
      published: true,
    },
    {
      id: 'v0.1.0',
      version: '0.1.0',
      title: 'Sortie initiale Windows 11 et minuteur flottant',
      date: '2026-12-05',
      channel: 'stable',
      platforms: ['Windows 11', 'Web Portal', 'Extension'],
      summary:
        'Première version incluant l’espace de travail Windows 11, trois modes de session, des pauses sans saisie et huit langues.',
      highlights: [
        'Modes Standard, Pause consciente et Concentration profonde avec protection dans la zone de notification.',
        'Minuteur flottant compact et raccourci global Ctrl+Shift+P.',
        'Huit langues internationales prises en charge dès le lancement.',
        'Thèmes Sombre Obsidienne et Clair Albâtre avec quatre couleurs d’accent.',
        'Installeurs Windows vérifiés avec contrôle SHA-256.',
      ],
      published: true,
    },
  ],
  de: [
    {
      id: 'v0.2.0',
      version: '0.2.0',
      title: 'Einfache Google-Anmeldung, Kontobereich & ruhiger Fokus',
      date: '2026-12-06',
      channel: 'stable',
      platforms: ['Windows 11', 'Web Portal', 'Extension'],
      summary:
        'Ein rundes Update mit Ein-Klick-Google-Anmeldung für Windows, synchronisiertem Kontobereich, verlässlichen Timern und integriertem Support.',
      highlights: [
        'Ein-Klick-Google-Anmeldung im Browser mit direkter Rückkehr zur Windows-App.',
        'Synchronisierter Kontobereich mit Profilbild-Zuschnitt, Sprache, Design und Standardmodus.',
        'Verlässliche Fokus-Timer auch nach dem Ruhemodus oder einer Uhrzeitänderung.',
        'Stille Hintergrundprüfung auf neue Desktop-Updates.',
        'Integrierter Support direkt in der Windows-App mit optionalem Systembericht.',
        'Überarbeitete Website mit ruhiger Arbeitsplatz-Fotografie und interaktiver Atempause.',
      ],
      published: true,
    },
    {
      id: 'v0.1.0',
      version: '0.1.0',
      title: 'Windows-11-Startversion & schwebender Fokus-Timer',
      date: '2026-12-05',
      channel: 'stable',
      platforms: ['Windows 11', 'Web Portal', 'Extension'],
      summary:
        'Erste Version mit ruhigem Windows-11-Arbeitsbereich, drei Fokusmodi, tippfreien Pausen und acht Sprachen.',
      highlights: [
        'Modi Standard, Auszeit (6s Atmen + 2,5s Halten) und Tiefer Fokus mit Tray-Schutz.',
        'Schwebender Fokus-Timer und globales Tastenkürzel Ctrl+Shift+P.',
        'Acht globale Sprachen mit nativer Darstellung.',
        'Obsidian Dunkel und Alabaster Hell mit vier Akzentfarben.',
        'Verifizierte Windows-Installationspakete mit SHA-256-Prüfsumme.',
      ],
      published: true,
    },
  ],
  ja: [
    {
      id: 'v0.2.0',
      version: '0.2.0',
      title: 'Googleサインイン連携・アカウントハブ・安定した集中タイマー',
      date: '2026-12-06',
      channel: 'stable',
      platforms: ['Windows 11', 'Web Portal', 'Extension'],
      summary:
        'Windows版でのワンクリックGoogleサインイン、同期されたアカウント設定、安定したタイマー動作、アプリ内サポートを備えたリリースです。',
      highlights: [
        'ブラウザでのワンクリックGoogleサインインからWindows版PARRYへスムーズに連携できるようになりました。',
        'プロフィール画像の切り抜き、言語、テーマ、標準モードを同期できるアカウントハブを追加しました。',
        'スリープ復帰やシステム時刻の変更があっても、集中タイマーが途切れず正確に動きます。',
        '作業を邪魔しない静かな自動アップデート確認を追加しました。',
        'Windowsアプリ内にサポートとフィードバック送信機能を搭載しました。',
        'Webサイトを落ち着いたワークスペース写真と穏やかな休止プレビューに刷新しました。',
      ],
      published: true,
    },
    {
      id: 'v0.1.0',
      version: '0.1.0',
      title: 'Windows 11 初回リリース & フローティングタイマー',
      date: '2026-12-05',
      channel: 'stable',
      platforms: ['Windows 11', 'Web Portal', 'Extension'],
      summary:
        '落ち着いたWindows 11向け集中ワークスペース、3つの集中モード、入力不要の休止体験、8言語対応を搭載した初回版です。',
      highlights: [
        'スタンダード、タイムアウト、システムトレイ保護付きディープフォーカスの3モード。',
        '常に手前に表示できるフローティングタイマーと Ctrl+Shift+P ショートカット。',
        '日本語を含む8言語の完全対応。',
        'ダーク／ライトテーマと4種類のアクセントカラー。',
        'SHA-256検証済みWindowsインストーラーを提供。',
      ],
      published: true,
    },
  ],
  ko: [
    {
      id: 'v0.2.0',
      version: '0.2.0',
      title: '간편한 Google 로그인, 계정 허브 및 차분한 집중 경험 개선',
      date: '2026-12-06',
      channel: 'stable',
      platforms: ['Windows 11', 'Web Portal', 'Extension'],
      summary:
        'Windows 앱용 원클릭 Google 로그인, 동기화된 계정 허브, 흔들림 없는 집중 타이머, 내장 고객 지원 탭을 포함한 주요 업데이트입니다.',
      highlights: [
        '브라우저에서 원클릭 Google 로그인으로 Windows용 PARRY에 바로 연결됩니다.',
        '프로필 사진 자르기, 언어, 테마, 기본 집중 모드를 동기화하는 계정 허브를 제공합니다.',
        '절전 모드나 시스템 시간 변경 후에도 집중 세션 타이머가 안정적으로 유지됩니다.',
        '작업을 방해하지 않는 조용한 백그라운드 업데이트 확인을 추가했습니다.',
        'Windows 앱 내부에서 바로 문의와 의견을 보낼 수 있는 지원 화면을 추가했습니다.',
        '차분한 작업 공간 사진과 대화형 휴식 미리보기로 웹사이트를 새롭게 단장했습니다.',
      ],
      published: true,
    },
    {
      id: 'v0.1.0',
      version: '0.1.0',
      title: 'Windows 11 정식 출시 및 플로팅 집중 타이머',
      date: '2026-12-05',
      channel: 'stable',
      platforms: ['Windows 11', 'Web Portal', 'Extension'],
      summary:
        'Windows 11용 차분한 작업 공간, 3가지 집중 모드, 입력 없는 휴식 확인, 8개 언어를 포함한 첫 출시 버전입니다.',
      highlights: [
        '기본, 타임아웃, 시스템 트레이 보호가 포함된 딥 포커스 모드 제공.',
        '항상 위에 띄울 수 있는 플로팅 집중 타이머와 Ctrl+Shift+P 단축키.',
        '한국어를 포함한 8개 글로벌 언어 지원.',
        '옵시디언 다크 및 알라배스터 라이트 테마와 4가지 강조 색상.',
        'SHA-256 파일 검증이 포함된 Windows 설치 파일 제공.',
      ],
      published: true,
    },
  ],
  zh: [
    {
      id: 'v0.2.0',
      version: '0.2.0',
      title: '流畅的 Google 登录、账户中心与专注体验打磨',
      date: '2026-12-06',
      channel: 'stable',
      platforms: ['Windows 11', 'Web Portal', 'Extension'],
      summary:
        '本次更新为 Windows 带来一键 Google 登录、跨设备同步的账户中心、稳定的专注计时器以及内置支持反馈功能。',
      highlights: [
        '新增浏览器一键 Google 登录，可顺畅返回并连接 Windows 版 PARRY。',
        '推出同步账户中心，支持头像裁剪、语言、主题与默认专注模式设置。',
        '优化专注计时器，电脑休眠或调整系统时间后依然稳定不中断。',
        '新增安静的后台更新检查，及时获取最新改进。',
        '在桌面应用内直接集成支持与反馈面板，可按需附带运行状况。',
        '全面焕新官网，采用柔和桌面摄影与交互式呼吸暂停体验。',
      ],
      published: true,
    },
    {
      id: 'v0.1.0',
      version: '0.1.0',
      title: 'Windows 11 首发版本与悬浮专注计时器',
      date: '2026-12-05',
      channel: 'stable',
      platforms: ['Windows 11', 'Web Portal', 'Extension'],
      summary:
        '首个完整版本，带来干净的 Windows 11 专注工作区、三种专注模式、免输入暂停体验与八种语言支持。',
      highlights: [
        '提供标准、冷静暂停（6秒呼吸与2.5秒长按）以及带系统托盘保护的深度专注模式。',
        '新增始终置顶的悬浮专注计时器与全局快捷键 Ctrl+Shift+P。',
        '内置包括简体中文在内的八种常用语言。',
        '提供深邃暗色与浅色主题以及四种强调色。',
        '提供附带 SHA-256 校验文件的官方 Windows 安装包。',
      ],
      published: true,
    },
  ],
  pt: [
    {
      id: 'v0.2.0',
      version: '0.2.0',
      title: 'Login rápido com Google, central da conta e melhorias de foco',
      date: '2026-12-06',
      channel: 'stable',
      platforms: ['Windows 11', 'Web Portal', 'Extension'],
      summary:
        'Uma atualização completa com login em um clique pelo Google para Windows, central da conta sincronizada, temporizadores confiáveis e suporte integrado.',
      highlights: [
        'Login com Google em um clique no navegador conectado diretamente ao PARRY no Windows.',
        'Central da conta sincronizada com recorte de foto, idioma, tema e modo de foco padrão.',
        'Temporizadores de foco confiáveis mesmo após suspensão do computador ou ajuste de horário.',
        'Verificação silenciosa de atualizações em segundo plano.',
        'Aba de suporte integrada no aplicativo Windows com detalhes opcionais do sistema.',
        'Site renovado com fotografia tranquila e prévia interativa da pausa consciente.',
      ],
      published: true,
    },
    {
      id: 'v0.1.0',
      version: '0.1.0',
      title: 'Lançamento inicial para Windows 11 e temporizador flutuante',
      date: '2026-12-05',
      channel: 'stable',
      platforms: ['Windows 11', 'Web Portal', 'Extension'],
      summary:
        'Primeira versão com área de foco serena para Windows 11, três modos de sessão, pausas sem digitação e oito idiomas.',
      highlights: [
        'Modos Padrão, Pausa consciente e Foco profundo com proteção na bandeja do sistema.',
        'Temporizador flutuante compacto e atalho global Ctrl+Shift+P.',
        'Suporte completo para oito idiomas desde o primeiro dia.',
        'Temas Escuro Obsidiana e Claro Alabastro com quatro cores de destaque.',
        'Instaladores Windows verificados com resumo SHA-256.',
      ],
      published: true,
    },
  ],
};

interface ChangelogPageProps {
  t?: TranslateFn;
  locale?: Locale;
}

export function ChangelogPage({ t: providedT, locale = 'en' }: ChangelogPageProps) {
  const t = providedT ?? createTranslator(locale);
  const baseList = BASELINE_RELEASES_BY_LOCALE[locale] ?? BASELINE_RELEASES_BY_LOCALE.en;
  const baseline = useMemo(() => {
    const missing = BASELINE_RELEASES_BY_LOCALE.en.filter(
      (enEntry) => !baseList.some((b) => b.version === enEntry.version),
    );
    return missing.length > 0 ? [...missing, ...baseList] : baseList;
  }, [baseList]);

  const [remoteReleases, setRemoteReleases] = useState<ChangelogEntry[] | null>(null);
  const [platformFilter, setPlatformFilter] = useState<string>('All');
  const [channelFilter, setChannelFilter] = useState<'all' | 'stable' | 'beta'>('all');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const snap = await getDocs(
          query(collection(getFirebaseDb(), 'changelogs'), orderBy('date', 'desc')),
        );
        if (!active || snap.empty) return;
        const remote = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ChangelogEntry, 'id'>) }))
          .filter((r) => r.published);
        if (remote.length > 0) {
          setRemoteReleases(remote);
        }
      } catch {
        // Keep localized baseline releases offline
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const releases = useMemo(() => {
    if (!remoteReleases || remoteReleases.length === 0) return baseline;
    const seen = new Set(remoteReleases.map((r) => r.version));
    return [...remoteReleases, ...baseline.filter((b) => !seen.has(b.version))];
  }, [remoteReleases, baseline]);

  const filtered = useMemo(() => {
    return releases.filter((r) => {
      const okPlatform = platformFilter === 'All' || r.platforms.includes(platformFilter);
      const okChannel = channelFilter === 'all' || r.channel === channelFilter;
      return okPlatform && okChannel;
    });
  }, [releases, platformFilter, channelFilter]);

  const platformButtons: Array<{ id: string; label: string }> = [
    { id: 'All', label: t('changelogAll') },
    { id: 'Windows 11', label: 'Windows 11' },
    { id: 'Extension', label: t('extensionDownload') },
    { id: 'Web Portal', label: t('navPortal') },
  ];

  const channelButtons: Array<{ id: 'all' | 'stable' | 'beta'; label: string }> = [
    { id: 'all', label: t('changelogAll') },
    { id: 'stable', label: t('changelogStable') },
    { id: 'beta', label: t('changelogBeta') },
  ];

  const platformBadgeLabel = (pl: string) => {
    if (pl === 'Extension') return t('extensionDownload');
    if (pl === 'Web Portal') return t('navPortal');
    return pl;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }} className="parry-enter">
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <div>
          <h1 className="display-tight" style={{ margin: 0, fontSize: 36, fontWeight: 700 }}>
            {t('navChangelog')}
          </h1>
          <p style={{ margin: '6px 0 0', fontSize: 15, color: 'var(--ink-2)' }}>
            {t('changelogSubtitle')}
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {platformButtons.map((p) => {
            const active = platformFilter === p.id;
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
                  backgroundColor: 'transparent',
                }}
                onClick={() => setPlatformFilter(p.id)}
              >
                {active && (
                  <motion.span
                    layoutId="changelog-plat-pill"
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

          {channelButtons.map((c) => {
            const active = channelFilter === c.id;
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
                  color: active ? 'var(--accent-text)' : 'var(--ink)',
                  borderColor: active ? 'transparent' : 'var(--hairline-strong)',
                  backgroundColor: 'transparent',
                }}
                onClick={() => setChannelFilter(c.id)}
              >
                {active && (
                  <motion.span
                    layoutId="changelog-chan-pill"
                    transition={SPRING_FAST}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 'inherit',
                      backgroundColor: 'var(--accent-tonal)',
                      border: '1px solid var(--accent-border)',
                    }}
                  />
                )}
                <span style={{ position: 'relative', zIndex: 1 }}>{c.label}</span>
              </motion.button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING_DEFAULT}
          className="parry-surface"
          style={{
            padding: 36,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: 14,
          }}
        >
          <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink)' }}>
            {t('changelogEmptyBeta')}
          </div>
          <motion.button
            whileTap={TAP_PRESS}
            transition={SPRING_FAST}
            type="button"
            className="parry-btn parry-btn-primary"
            data-track-id="changelog-show-all"
            onClick={() => {
              setChannelFilter('all');
              setPlatformFilter('All');
            }}
          >
            <IconRefresh size={14} />
            <span>{t('changelogShowAll')}</span>
          </motion.button>
        </motion.div>
      ) : (
        <motion.div
          variants={STAGGER_CONTAINER}
          initial="initial"
          animate="animate"
          style={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
            paddingLeft: 24,
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: 7,
              top: 8,
              bottom: 8,
              width: 2,
              backgroundColor: 'var(--hairline-strong)',
            }}
          />

          <AnimatePresence mode="popLayout">
            {filtered.map((rel, idx) => (
              <Reveal key={rel.id ?? rel.version} delayMs={idx * 45}>
                <motion.article
                  variants={STAGGER_ITEM}
                  whileHover={HOVER_LIFT}
                  transition={SPRING_FAST}
                  className="parry-surface parry-interactive"
                  onPointerMove={onSpecularMove}
                  style={{
                    padding: 'clamp(22px, 3vw, 28px)',
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 16,
                  }}
                >
                  <span
                    style={{
                      position: 'absolute',
                      left: -22,
                      top: 32,
                      width: 12,
                      height: 12,
                      borderRadius: 9999,
                      backgroundColor:
                        rel.channel === 'stable' ? 'var(--accent)' : 'var(--status-warn)',
                      border: '2px solid var(--canvas)',
                    }}
                  />

                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="parry-badge parry-badge-accent tabular">v{rel.version}</span>
                      <span
                        className={`parry-badge ${
                          rel.channel === 'stable' ? 'parry-badge-active' : 'parry-badge-warn'
                        }`}
                      >
                        {rel.channel === 'stable' ? t('changelogStable') : t('changelogBeta')}
                      </span>
                      {rel.platforms.map((pl) => (
                        <span key={pl} className="parry-badge">
                          {platformBadgeLabel(pl)}
                        </span>
                      ))}
                    </div>
                    <span className="tabular" style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                      {formatLocaleDate(locale, rel.date)}
                    </span>
                  </div>

                  <div>
                    <h2 className="display-tight" style={{ margin: 0, fontSize: 22, fontWeight: 600 }}>
                      {rel.title}
                    </h2>
                    <p style={{ margin: '8px 0 0', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.6 }}>
                      {rel.summary}
                    </p>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {rel.highlights.map((h) => (
                      <div
                        key={h}
                        style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13.5 }}
                      >
                        <span style={{ color: 'var(--status-active)', marginTop: 3, display: 'flex', flexShrink: 0 }}>
                          <IconCheck size={14} />
                        </span>
                        <span>{h}</span>
                      </div>
                    ))}
                  </div>

                  <div
                    style={{
                      paddingTop: 10,
                      borderTop: '1px solid var(--hairline)',
                      display: 'flex',
                      gap: 10,
                      flexWrap: 'wrap',
                    }}
                  >
                    <motion.a
                      whileHover={{ y: -1, scale: 1.015 }}
                      whileTap={TAP_PRESS}
                      transition={SPRING_FAST}
                      href={`/downloads/PARRY_${rel.version}_x64_en-US.msi`}
                      download
                      className="parry-btn parry-btn-primary"
                      style={{ textDecoration: 'none', height: 36, fontSize: 13 }}
                    >
                      <IconDownload size={14} />
                      <span>
                        {t('downloadWindowsMsi')} · v{rel.version}
                      </span>
                    </motion.a>
                    <motion.a
                      whileHover={{ y: -1, scale: 1.015 }}
                      whileTap={TAP_PRESS}
                      transition={SPRING_FAST}
                      href={`/downloads/PARRY_${rel.version}_x64-setup.exe`}
                      download
                      className="parry-btn"
                      style={{
                        textDecoration: 'none',
                        height: 36,
                        fontSize: 13,
                        borderColor: 'var(--hairline-strong)',
                      }}
                    >
                      <span>
                        {t('downloadWindowsExe')} · v{rel.version}
                      </span>
                    </motion.a>
                  </div>
                </motion.article>
              </Reveal>
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}
