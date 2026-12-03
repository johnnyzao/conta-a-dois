import { ChevronDown, CircleAlert, CircleCheck, Info, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { IconButton } from '../ui'

const noticeIcons = { info: Info, success: CircleCheck, error: CircleAlert }

export function Notice({
  children,
  tone = 'info',
  onDismiss,
}: {
  children: ReactNode
  tone?: keyof typeof noticeIcons
  onDismiss?: () => void
}) {
  const Icon = noticeIcons[tone]
  return (
    <div className={`ec-notice ec-notice-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon size={17} aria-hidden="true" />
      <div>{children}</div>
      {onDismiss && (
        <IconButton label="Fechar aviso" onClick={onDismiss}>
          <X size={15} aria-hidden="true" />
        </IconButton>
      )}
    </div>
  )
}

export function Skeleton({ label }: { label: string }) {
  return (
    <div className="ec-skeleton" role="status">
      <span className="sr-only">{label}</span>
      <i aria-hidden="true" />
      <i aria-hidden="true" />
      <i aria-hidden="true" />
    </div>
  )
}

export function Disclosure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="ec-disclosure">
      <summary>
        {label}
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <div>{children}</div>
    </details>
  )
}
