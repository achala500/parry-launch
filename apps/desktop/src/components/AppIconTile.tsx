interface AppIconTileProps {
  name: string;
  iconDataUrl?: string | null;
  size?: number;
}

export function AppIconTile({ name, iconDataUrl, size = 32 }: AppIconTileProps) {
  const radius = Math.max(6, Math.round(size * 0.25));
  const initial = (name.trim().charAt(0) || 'A').toUpperCase();

  if (iconDataUrl) {
    return (
      <img
        src={iconDataUrl}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          objectFit: 'contain',
          flexShrink: 0,
          backgroundColor: 'var(--s-low)',
          padding: 2,
          border: '1px solid var(--hairline)',
        }}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'var(--s-high)',
        border: '1px solid var(--hairline-strong)',
        color: 'var(--ink)',
        fontWeight: 700,
        fontSize: Math.max(11, Math.round(size * 0.42)),
        flexShrink: 0,
      }}
    >
      {initial}
    </span>
  );
}
