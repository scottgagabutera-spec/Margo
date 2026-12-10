'use client'

const stroke = 1.75

function IconBase({ children }: { children: React.ReactNode }) {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" fill="none" aria-hidden>
      {children}
    </svg>
  )
}

export function AdminNavIcon({ id }: { id: string }) {
  const common = {
    stroke: 'var(--gold)',
    strokeWidth: stroke,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  }
  switch (id) {
    case 'founding':
      return (
        <IconBase>
          <path {...common} d="M12 4l2.2 6.8H21l-5.5 4 2.1 6.8L12 17.5 6.4 21.6l2.1-6.8L3 10.8h6.8L12 4z" />
        </IconBase>
      )
    case 'artists':
      return (
        <IconBase>
          <path {...common} d="M12 14a4 4 0 100-8 4 4 0 000 8z" />
          <path {...common} d="M6 20v-1a6 6 0 0112 0v1" />
        </IconBase>
      )
    case 'posts':
      return (
        <IconBase>
          <path {...common} d="M7 8h10M7 12h7M7 16h8" />
          <path {...common} d="M5 4h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z" />
        </IconBase>
      )
    case 'catalog':
      return (
        <IconBase>
          <path {...common} d="M9 18V6l12-2v14" />
          <circle {...common} cx="6" cy="18" r="3" />
          <circle {...common} cx="18" cy="16" r="3" />
        </IconBase>
      )
    case 'reports':
      return (
        <IconBase>
          <path {...common} d="M5 5v14h14" />
          <path {...common} d="M9 14l2-2 2 2 4-4" />
        </IconBase>
      )
    default:
      return (
        <IconBase>
          <path {...common} d="M4 7h16M4 12h16M4 17h16" />
        </IconBase>
      )
  }
}