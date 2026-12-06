import {
  TOS_VERSION,
  createTranslator,
  getTermsSections,
  type Locale,
  type TranslateFn,
} from '@parry/shared';

export type LegalSlug = 'privacy' | 'terms' | 'refunds' | 'licenses' | 'safety' | 'dpa';

interface LegalDocView {
  title: string;
  updated: string;
  summary: string;
  sections: Array<{ heading: string; body: string }>;
}

const EXTRA_LEGAL_LABELS: Record<
  Locale,
  {
    refundsTitle: string;
    refundsSummary: string;
    refundsSec1Title: string;
    refundsSec1Body: string;
    refundsSec2Title: string;
    refundsSec2Body: string;
    dpaTitle: string;
    dpaSummary: string;
    dpaSec1Title: string;
    dpaSec1Body: string;
    licensesTitle: string;
    licensesSummary: string;
    licensesBody: string;
    privacyDeletionTitle: string;
    privacyDeletionBody: string;
    updatedLabel: string;
  }
> = {
  en: {
    refundsTitle: 'Refund Policy',
    refundsSummary: 'A clear 14-day refund promise for every paid plan.',
    refundsSec1Title: '1. 14-day refund promise',
    refundsSec1Body:
      'If PARRY Pro or Lifetime VIP does not suit your routine, send us a quick message through Support within 14 days of purchase and we will refund your payment promptly.',
    refundsSec2Title: '2. Subscription cancellations',
    refundsSec2Body:
      'You can cancel monthly or yearly renewals anytime before your next billing date without losing your saved rules or local session history.',
    dpaTitle: 'Data Handling & Providers',
    dpaSummary: 'How trusted services help deliver your account and installers safely.',
    dpaSec1Title: '1. Trusted services',
    dpaSec1Body:
      'PARRY stores synced account settings in Google Firebase and distributes Windows installers through GitHub Releases. We never sell personal data or share browsing activity with advertisers.',
    licensesTitle: 'Open Source Notices',
    licensesSummary: 'Open-source tools that help power PARRY on Windows and the web.',
    licensesBody:
      'PARRY builds on open-source software including React, TypeScript, Vite, Tauri, Rust, Lucide icons, and the Firebase SDK under their respective MIT and Apache-2.0 licenses.',
    privacyDeletionTitle: 'Your privacy choices and account deletion',
    privacyDeletionBody:
      'You can withdraw usage insights consent anytime in Cookie preferences or Account settings, download a portable JSON copy of your records, or delete your account to remove your profile, synced rules, and all linked usage batches permanently.',
    updatedLabel: 'Updated',
  },
  es: {
    refundsTitle: 'Política de reembolsos',
    refundsSummary: 'Una garantía clara de 14 días en todos los planes de pago.',
    refundsSec1Title: '1. Reembolso amable en 14 días',
    refundsSec1Body:
      'Si PARRY Pro o VIP de por vida no encaja con tu flujo de trabajo, escríbenos desde Soporte dentro de los 14 días posteriores a tu compra y realizaremos el reembolso sin complicaciones.',
    refundsSec2Title: '2. Cancelación de suscripciones',
    refundsSec2Body:
      'Puedes cancelar renovaciones mensuales o anuales en cualquier momento antes de la siguiente fecha de cobro sin perder tus reglas ni tu historial local.',
    dpaTitle: 'Tratamiento de datos y proveedores',
    dpaSummary: 'Servicios de confianza que respaldan tu cuenta y las descargas oficiales.',
    dpaSec1Title: '1. Proveedores de confianza',
    dpaSec1Body:
      'PARRY guarda tu cuenta sincronizada en Google Firebase y distribuye los instaladores mediante GitHub Releases. Nunca vendemos datos personales ni compartimos información con redes publicitarias.',
    licensesTitle: 'Licencias de código abierto',
    licensesSummary: 'Proyectos de código abierto utilizados en PARRY.',
    licensesBody:
      'PARRY se apoya en software de código abierto como React, TypeScript, Vite, Tauri, Rust, Lucide y el SDK de Firebase bajo sus licencias MIT y Apache-2.0.',
    privacyDeletionTitle: 'Tus opciones de privacidad y eliminación de cuenta',
    privacyDeletionBody:
      'Puedes retirar tu consentimiento en cualquier momento desde Preferencias de cookies o desde tu Cuenta, exportar tus datos en JSON o eliminar tu cuenta para borrar de forma permanente tu perfil y todos los registros de uso vinculados.',
    updatedLabel: 'Actualizado',
  },
  fr: {
    refundsTitle: 'Politique de remboursement',
    refundsSummary: 'Une garantie claire de remboursement sous 14 jours.',
    refundsSec1Title: '1. Remboursement sous 14 jours',
    refundsSec1Body:
      'Si PARRY Pro ou VIP à vie ne correspond pas à vos besoins, contactez le Support dans les 14 jours suivant l’achat et nous procéderons au remboursement rapidement.',
    refundsSec2Title: '2. Annulation d’abonnement',
    refundsSec2Body:
      'Vous pouvez annuler votre renouvellement à tout moment avant la prochaine échéance sans perdre vos règles ni votre historique local.',
    dpaTitle: 'Traitement des données et prestataires',
    dpaSummary: 'Les services fiables qui hébergent votre compte et les installeurs officiels.',
    dpaSec1Title: '1. Prestataires fiables',
    dpaSec1Body:
      'PARRY utilise Google Firebase pour la synchronisation de compte et GitHub Releases pour la distribution des installeurs. Nous ne vendons jamais vos données personnelles.',
    licensesTitle: 'Licences open source',
    licensesSummary: 'Logiciels open source intégrés dans PARRY.',
    licensesBody:
      'PARRY repose sur React, TypeScript, Vite, Tauri, Rust, Lucide et le SDK Firebase sous leurs licences respectives MIT et Apache-2.0.',
    privacyDeletionTitle: 'Vos choix et suppression du compte',
    privacyDeletionBody:
      'Vous pouvez retirer votre consentement à tout moment dans les préférences de cookies ou votre espace compte, exporter vos données en JSON ou supprimer définitivement votre compte et les diagnostics liés.',
    updatedLabel: 'Mis à jour',
  },
  de: {
    refundsTitle: 'Rückerstattungsrichtlinie',
    refundsSummary: 'Ein klares 14-tägiges Rückgaberecht für alle kostenpflichtigen Tarife.',
    refundsSec1Title: '1. 14 Tage Geld-zurück-Garantie',
    refundsSec1Body:
      'Falls PARRY Pro oder Lebenslanger VIP nicht zu deinem Alltag passt, schreibe uns innerhalb von 14 Tagen über den Support und wir erstatten den Betrag unkompliziert.',
    refundsSec2Title: '2. Abo-Kündigung',
    refundsSec2Body:
      'Du kannst monatliche oder jährliche Verlängerungen jederzeit vor dem nächsten Abrechnungsdatum beenden, ohne deine lokalen Regeln oder deinen Verlauf zu verlieren.',
    dpaTitle: 'Datenverarbeitung & Partner',
    dpaSummary: 'Verlässliche Dienste für Konto-Synchronisierung und geprüfte Downloads.',
    dpaSec1Title: '1. Eingesetzte Dienste',
    dpaSec1Body:
      'PARRY nutzt Google Firebase für optionale Konto-Synchronisierung und GitHub Releases für Windows-Installationspakete. Wir verkaufen niemals persönliche Daten.',
    licensesTitle: 'Open-Source-Lizenzen',
    licensesSummary: 'Open-Source-Bibliotheken, die PARRY ermöglichen.',
    licensesBody:
      'PARRY verwendet Open-Source-Software wie React, TypeScript, Vite, Tauri, Rust, Lucide und das Firebase SDK gemäß deren MIT- und Apache-2.0-Lizenzen.',
    privacyDeletionTitle: 'Widerspruch und Kontolöschung',
    privacyDeletionBody:
      'Du kannst deine Einwilligung jederzeit über die Cookie-Einstellungen oder im Kontobereich widerrufen, deine Daten als JSON exportieren oder dein Konto samt aller verknüpften Nutzungsdaten dauerhaft löschen.',
    updatedLabel: 'Stand',
  },
  ja: {
    refundsTitle: '返金ポリシー',
    refundsSummary: 'すべての有料プランに対する14日間の安心返金保証。',
    refundsSec1Title: '1. 14日間の返金保証',
    refundsSec1Body:
      'PARRY ProまたはLifetime VIPがご期待に合わない場合は、ご購入から14日以内にサポートからご連絡ください。速やかに全額返金いたします。',
    refundsSec2Title: '2. サブスクリプションの解約',
    refundsSec2Body:
      '月額・年額プランは次回更新日前であればいつでも解約できます。解約後もローカルの集中ルールや履歴は失われません。',
    dpaTitle: 'データ取り扱いと利用サービス',
    dpaSummary: 'アカウント同期や公式インストーラー配布を支える信頼できる基盤。',
    dpaSec1Title: '1. 利用しているサービス',
    dpaSec1Body:
      'PARRYはアカウント同期にGoogle Firebase、Windowsインストーラーの配布にGitHub Releasesを利用しています。個人データを販売したり広告目的に共有することは一切ありません。',
    licensesTitle: 'オープンソースライセンス',
    licensesSummary: 'PARRYを構成するオープンソースソフトウェア。',
    licensesBody:
      'PARRYはReact、TypeScript、Vite、Tauri、Rust、Lucide、Firebase SDKなどのオープンソースライブラリをMITおよびApache-2.0ライセンスの下で利用しています。',
    privacyDeletionTitle: '同意の撤回とアカウント削除',
    privacyDeletionBody:
      'Cookie設定またはアカウント設定からいつでも使用状況の共有を停止したり、JSONでデータを書き出したり、アカウント削除によって保存情報および関連する利用記録を完全に消去できます。',
    updatedLabel: '更新日',
  },
  ko: {
    refundsTitle: '환불 정책',
    refundsSummary: '모든 유료 플랜에 적용되는 14일 환불 보장 안내입니다.',
    refundsSec1Title: '1. 14일 환불 보장',
    refundsSec1Body:
      'PARRY Pro 또는 평생 VIP가 작업 방식과 맞지 않다면 결제 후 14일 이내에 지원 페이지를 통해 알려주세요. 빠르게 전액 환불해 드립니다.',
    refundsSec2Title: '2. 구독 취소',
    refundsSec2Body:
      '다음 결제일 전 언제든 정기 결제를 취소할 수 있으며, 저장된 로컬 집중 규칙과 기록은 그대로 유지됩니다.',
    dpaTitle: '데이터 처리 및 제공업체',
    dpaSummary: '계정 동기화와 안전한 설치 파일 배포를 지원하는 서비스 안내입니다.',
    dpaSec1Title: '1. 신뢰할 수 있는 인프라',
    dpaSec1Body:
      'PARRY는 계정 동기화에 Google Firebase를, Windows 설치 파일 배포에 GitHub Releases를 사용합니다. 개인 데이터를 판매하거나 광고 네트워크와 공유하지 않습니다.',
    licensesTitle: '오픈소스 라이선스',
    licensesSummary: 'PARRY를 구성하는 오픈소스 소프트웨어 고지입니다.',
    licensesBody:
      'PARRY는 MIT 및 Apache-2.0 라이선스에 따라 React, TypeScript, Vite, Tauri, Rust, Lucide 및 Firebase SDK를 사용합니다.',
    privacyDeletionTitle: '개인정보 선택 및 계정 삭제',
    privacyDeletionBody:
      '쿠키 설정 또는 계정 허브에서 언제든 사용 통계 동의를 철회하고 JSON으로 내보내거나 계정을 삭제하여 프로필과 연결된 모든 이용 기록을 영구적으로 지울 수 있습니다.',
    updatedLabel: '업데이트',
  },
  zh: {
    refundsTitle: '退款政策',
    refundsSummary: '适用于所有付费方案的 14 天安心退款承诺。',
    refundsSec1Title: '1. 14 天无忧退款',
    refundsSec1Body:
      '如果 PARRY Pro 或终身 VIP 不适合您的日常使用，请在购买后 14 天内通过支持页面联系我们，我们会及时为您全额退款。',
    refundsSec2Title: '2. 取消订阅',
    refundsSec2Body:
      '您可以在下次扣费前随时取消月付或年付续订，本地保存的专注规则与历史记录不会丢失。',
    dpaTitle: '数据处理与服务方',
    dpaSummary: '支持账户同步与安全安装包分发的可靠基础设施。',
    dpaSec1Title: '1. 合作基础设施',
    dpaSec1Body:
      'PARRY 使用 Google Firebase 提供可选的云端同步，并通过 GitHub Releases 分发官方安装包。我们绝不出售个人数据，也不向广告平台共享任何信息。',
    licensesTitle: '开源许可声明',
    licensesSummary: '构建 PARRY 所使用的开源软件。',
    licensesBody:
      'PARRY 基于 React、TypeScript、Vite、Tauri、Rust、Lucide 与 Firebase SDK 等开源项目构建，分别遵循 MIT 与 Apache-2.0 开源协议。',
    privacyDeletionTitle: '您的隐私选择与账户删除',
    privacyDeletionBody:
      '您可以随时在 Cookie 偏好设置或账户中心关闭使用统计、导出 JSON 格式的数据副本，或通过删除账户永久清除个人资料、同步规则及全部关联的使用记录。',
    updatedLabel: '更新日期',
  },
  pt: {
    refundsTitle: 'Política de reembolso',
    refundsSummary: 'Garantia transparente de reembolso em até 14 dias para planos pagos.',
    refundsSec1Title: '1. Garantia de 14 dias',
    refundsSec1Body:
      'Se o PARRY Pro ou VIP Vitalício não combinar com a sua rotina, envie uma mensagem pelo Suporte em até 14 dias após a compra para receber o reembolso completo.',
    refundsSec2Title: '2. Cancelamento de assinaturas',
    refundsSec2Body:
      'Você pode cancelar renovações mensais ou anuais a qualquer momento antes da próxima cobrança sem perder suas regras locais nem seu histórico.',
    dpaTitle: 'Tratamento de dados e parceiros',
    dpaSummary: 'Os serviços confiáveis que mantêm sua conta e os instaladores disponíveis.',
    dpaSec1Title: '1. Serviços utilizados',
    dpaSec1Body:
      'O PARRY utiliza o Google Firebase para sincronização opcional da conta e o GitHub Releases para distribuir os instaladores. Nunca vendemos dados pessoais.',
    licensesTitle: 'Licenças de código aberto',
    licensesSummary: 'Bibliotecas de código aberto que ajudam a construir o PARRY.',
    licensesBody:
      'O PARRY utiliza React, TypeScript, Vite, Tauri, Rust, Lucide e o SDK do Firebase sob suas respectivas licenças MIT e Apache-2.0.',
    privacyDeletionTitle: 'Suas escolhas e exclusão de conta',
    privacyDeletionBody:
      'Você pode retirar o consentimento de estatísticas a qualquer momento em Preferências de cookies ou na sua Conta, exportar seus dados em JSON ou excluir sua conta para remover permanentemente seu perfil e registros vinculados.',
    updatedLabel: 'Atualizado',
  },
};

interface LegalPageProps {
  slug: LegalSlug;
  onNavigate: (path: string) => void;
  t?: TranslateFn;
  locale?: Locale;
}

export function LegalPage({
  slug,
  onNavigate,
  t: providedT,
  locale = 'en',
}: LegalPageProps) {
  const t = providedT ?? createTranslator(locale);
  const extra = EXTRA_LEGAL_LABELS[locale] ?? EXTRA_LEGAL_LABELS.en;
  const termsSections = getTermsSections(t);

  const docs: Record<LegalSlug, LegalDocView> = {
    privacy: {
      title: t('footerPrivacy'),
      updated: TOS_VERSION,
      summary: t('consentBody'),
      sections: [
        { heading: t('tosSec2Title'), body: t('tosSec2Body') },
        {
          heading: t('cookieModalTitle'),
          body: `${t('cookieModalSub')} ${t('cookieEssentialTitle')}: ${t('cookieEssentialDesc')} ${t('cookiePrefsTitle')}: ${t('cookiePrefsDesc')} ${t('cookieAnalyticsTitle')}: ${t('cookieAnalyticsDesc')}`,
        },
        { heading: t('privacyDiagnostics'), body: t('privacyDiagnosticsDesc') },
        { heading: extra.privacyDeletionTitle, body: extra.privacyDeletionBody },
      ],
    },
    terms: {
      title: t('tosModalTitle'),
      updated: TOS_VERSION,
      summary: `${t('tosModalSub')} (${t('tosVersionLabel')} ${TOS_VERSION})`,
      sections: termsSections.map((s) => ({ heading: s.title, body: s.body })),
    },
    safety: {
      title: t('footerSecurity'),
      updated: TOS_VERSION,
      summary: t('heroMetaNote'),
      sections: [
        {
          heading: 'Non-destructive window shielding',
          body: 'PARRY pauses distractions using standard Windows window minimization so unsaved documents and open tabs are never force-closed or lost. It never alters your system network configuration, never disables Task Manager, and never reads keystrokes.',
        },
        {
          heading: 'Always-allowed safety tools & 10s emergency override',
          body: 'Essential utilities (Windows Settings, Calculator, Phone Link, Windows Security, Clock, and Task Manager) remain accessible at all times. Even during strict Deep Focus sessions, holding the Emergency Override button continuously for 10 seconds safely releases focus without trapping your computer.',
        },
        { heading: t('checksumLabel'), body: t('downloadSectionSub') },
        { heading: t('smartScreenNote'), body: t('smartScreenNote') },
      ],
    },
    refunds: {
      title: extra.refundsTitle,
      updated: TOS_VERSION,
      summary: extra.refundsSummary,
      sections: [
        { heading: extra.refundsSec1Title, body: extra.refundsSec1Body },
        { heading: extra.refundsSec2Title, body: extra.refundsSec2Body },
      ],
    },
    dpa: {
      title: extra.dpaTitle,
      updated: TOS_VERSION,
      summary: extra.dpaSummary,
      sections: [
        { heading: extra.dpaSec1Title, body: extra.dpaSec1Body },
        { heading: t('story3Title'), body: t('story3Body') },
      ],
    },
    licenses: {
      title: extra.licensesTitle,
      updated: TOS_VERSION,
      summary: extra.licensesSummary,
      sections: [{ heading: extra.licensesTitle, body: extra.licensesBody }],
    },
  };

  const docData = docs[slug] ?? docs.privacy;

  return (
    <div className="parry-grid-12 parry-enter" style={{ alignItems: 'start' }}>
      <aside
        className="parry-surface-low col-span-4"
        style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 6, alignSelf: 'start' }}
      >
        {(Object.keys(docs) as LegalSlug[]).map((key) => (
          <button
            key={key}
            type="button"
            className={`parry-btn ${key === slug ? 'parry-btn-tonal' : 'parry-btn-ghost'}`}
            style={{ justifyContent: 'flex-start' }}
            onClick={() => onNavigate(`/legal/${key}`)}
          >
            {docs[key].title}
          </button>
        ))}
      </aside>

      <article
        className="parry-surface col-span-8"
        style={{ padding: 'clamp(22px, 3vw, 32px)', display: 'flex', flexDirection: 'column', gap: 22 }}
      >
        <div>
          <h1 className="display-tight" style={{ margin: 0, fontSize: 28 }}>
            {docData.title}
          </h1>
          <div className="tabular" style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 4 }}>
            {extra.updatedLabel} · {docData.updated}
          </div>
          <p style={{ margin: '10px 0 0', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.6 }}>
            {docData.summary}
          </p>
        </div>

        {docData.sections.map((sec) => (
          <section key={sec.heading} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{sec.heading}</h2>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.65 }}>
              {sec.body}
            </p>
          </section>
        ))}
      </article>
    </div>
  );
}
