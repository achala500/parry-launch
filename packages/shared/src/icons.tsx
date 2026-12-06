import {
  Activity,
  ArrowRight,
  Bug,
  Calendar,
  ChartColumn,
  Check,
  ChevronDown,
  CircleAlert,
  CircleHelp,
  Cookie,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Heart,
  Lock,
  LogIn,
  LogOut,
  MessageSquare,
  Minus,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Sun,
  Target,
  Trash2,
  TriangleAlert,
  User,
  X,
} from 'lucide-react';

export interface IconProps {
  size?: number;
  className?: string;
}

export function ParryMark({ size = 24, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="16"
        y="16"
        width="480"
        height="480"
        rx="112"
        fill="#0B0C0F"
        stroke="#F4F5F8"
        strokeOpacity="0.12"
        strokeWidth="8"
      />
      <path
        d="M 164 388 L 388 164"
        stroke="#F4F5F8"
        strokeWidth="66"
        strokeLinecap="round"
      />
      <path
        d="M 122 204 L 204 204 L 204 122"
        stroke="#E2F87B"
        strokeWidth="48"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconFocus({ size = 18, className }: IconProps) {
  return <Target size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconShield({ size = 18, className }: IconProps) {
  return <ShieldCheck size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconCalendar({ size = 18, className }: IconProps) {
  return <Calendar size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconTelemetry({ size = 18, className }: IconProps) {
  return <ChartColumn size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconSettings({ size = 18, className }: IconProps) {
  return <Settings size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconUser({ size = 18, className }: IconProps) {
  return <User size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconDownload({ size = 18, className }: IconProps) {
  return <Download size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconRefresh({ size = 18, className }: IconProps) {
  return <RefreshCw size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconCheck({ size = 18, className }: IconProps) {
  return <Check size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconAlert({ size = 18, className }: IconProps) {
  return <TriangleAlert size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconClose({ size = 18, className }: IconProps) {
  return <X size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconPlay({ size = 18, className }: IconProps) {
  return <Play size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconPause({ size = 18, className }: IconProps) {
  return <Pause size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconStop({ size = 18, className }: IconProps) {
  return <Square size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconExternal({ size = 18, className }: IconProps) {
  return <ExternalLink size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconPlus({ size = 18, className }: IconProps) {
  return <Plus size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconTrash({ size = 18, className }: IconProps) {
  return <Trash2 size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconSun({ size = 18, className }: IconProps) {
  return <Sun size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconMoon({ size = 18, className }: IconProps) {
  return <Moon size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconGlobe({ size = 18, className }: IconProps) {
  return <Globe size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconLock({ size = 18, className }: IconProps) {
  return <Lock size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconCpu({ size = 18, className }: IconProps) {
  return <Cpu size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconSliders({ size = 18, className }: IconProps) {
  return <SlidersHorizontal size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconActivity({ size = 18, className }: IconProps) {
  return <Activity size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconArrowRight({ size = 18, className }: IconProps) {
  return <ArrowRight size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconLogIn({ size = 18, className }: IconProps) {
  return <LogIn size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconLogOut({ size = 18, className }: IconProps) {
  return <LogOut size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconCookie({ size = 18, className }: IconProps) {
  return <Cookie size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconFileText({ size = 18, className }: IconProps) {
  return <FileText size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconMessageSquare({ size = 18, className }: IconProps) {
  return <MessageSquare size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconChevronDown({ size = 18, className }: IconProps) {
  return <ChevronDown size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconSparkles({ size = 18, className }: IconProps) {
  return <Sparkles size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconBug({ size = 18, className }: IconProps) {
  return <Bug size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconMinimize({ size = 18, className }: IconProps) {
  return <Minus size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconMaximize({ size = 18, className }: IconProps) {
  return <Square size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconHelpCircle({ size = 18, className }: IconProps) {
  return <CircleHelp size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconHeart({ size = 18, className }: IconProps) {
  return <Heart size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconCopy({ size = 18, className }: IconProps) {
  return <Copy size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}

export function IconAlertCircle({ size = 18, className }: IconProps) {
  return <CircleAlert size={size} strokeWidth={1.75} className={className} aria-hidden="true" />;
}
