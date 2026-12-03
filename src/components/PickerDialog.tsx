import { useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

export function PickerDialog({
  id,
  title,
  closeLabel,
  trigger,
  children,
  onDismiss,
}: {
  id: string
  title: string
  closeLabel: string
  trigger: HTMLButtonElement
  children: ReactNode
  onDismiss: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = `${id}-title`
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    const active = dialog.querySelector<HTMLElement>('[data-picker-focus]')
    active?.focus({ preventScroll: true })
    active?.scrollIntoView({ block: 'nearest' })
    return () => {
      dialog.close()
      trigger.focus({ preventScroll: true })
    }
  }, [trigger])

  return createPortal(
    <dialog
      ref={ref}
      id={id}
      className="ec-picker-dialog"
      data-ec-picker
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        event.stopPropagation()
        onDismiss()
      }}
      onClick={(event) => {
        if (event.currentTarget === event.target) onDismiss()
      }}
    >
      <div className="ec-picker-content">
        <header className="ec-picker-header">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-btn" aria-label={closeLabel} onClick={onDismiss}>
            <X size={19} aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </dialog>,
    trigger.closest<HTMLElement>('.em-comum-ui') ?? document.body,
  )
}
