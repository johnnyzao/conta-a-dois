import { Check, Download } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ExportResult } from '../storage'
import { Button } from '../ui'

export const exportMessages = {
  requested: 'Transferência iniciada',
  saved: 'Ficheiro guardado',
} as const

export function ExportButton({
  label,
  variant,
  onExport,
}: {
  label: string
  variant?: string
  onExport: () => Promise<ExportResult>
}) {
  const [status, setStatus] = useState<'idle' | 'pending' | keyof typeof exportMessages>('idle')
  const [error, setError] = useState('')
  const running = useRef(false)
  const message = status === 'saved' || status === 'requested' ? exportMessages[status] : ''

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setStatus('idle'), 2400)
    return () => clearTimeout(timer)
  }, [message])

  async function start() {
    if (running.current || message) return
    running.current = true
    setError('')
    setStatus('pending')
    try {
      const result = await onExport()
      setStatus(result === 'canceled' ? 'idle' : result)
    } catch (failure) {
      setStatus('idle')
      setError(failure instanceof Error ? failure.message : 'Não foi possível exportar o ficheiro.')
    } finally {
      running.current = false
    }
  }

  return (
    <span className="ec-export-action">
      <Button variant={variant} onClick={() => void start()} ariaDisabled={status !== 'idle'}>
        {message ? (
          <Check size={16} aria-hidden="true" data-ec-export-check />
        ) : (
          <Download size={16} aria-hidden="true" />
        )}
        {message || (status === 'pending' ? 'A exportar…' : label)}
      </Button>
      <span className="sr-only" role="status">
        {message}
      </span>
      {error && (
        <small className="ec-export-error" role="alert">
          {error}
        </small>
      )}
    </span>
  )
}
