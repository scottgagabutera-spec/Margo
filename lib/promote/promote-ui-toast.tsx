import { toast } from 'sonner'

const TOAST_STYLE = {
  fontFamily: 'var(--font-geist-sans), system-ui, sans-serif',
  fontSize: '14px',
  fontWeight: 500,
  letterSpacing: '0.01em',
  background: 'var(--surface)',
  color: 'var(--text)',
  border: '1px solid var(--gold-border)',
  borderRadius: '12px',
  boxShadow: '0 10px 28px rgba(0,0,0,0.4)',
} as const

export function promoteStatusToast(message: string) {
  return toast.message(message, { style: TOAST_STYLE })
}

export function promoteErrorToast(message: string) {
  return toast.error(message, { style: TOAST_STYLE })
}

export function promotePublishSuccessToast() {
  return toast.success('Published to your platforms', {
    style: TOAST_STYLE,
    icon: (
      <span aria-hidden style={{ color: 'var(--gold)', fontSize: '16px', lineHeight: 1 }}>✓</span>
    ),
  })
}