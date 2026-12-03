import { useEffect, useId, useRef, useState } from 'react'
import type { ReactNode, FormEvent } from 'react'
import { ArrowUpRight, Check, X, Plus, ArrowRight, House, Inbox } from 'lucide-react'
import { Amount } from './components/Amount'
import { DateField } from './components/DateField'
import { Choice, SelectField } from './components/forms'

export function Brand({ small = false }: { small?: boolean }) {
  return (
    <span className={`brand ${small ? 'small' : ''}`}>
      <span className="brand-mark">
        <House size={23} strokeWidth={2.2} />
        <span />
      </span>
      <span>
        conta<span className="brand-light">a</span>dois<span className="brand-dot">.</span>
      </span>
    </span>
  )
}
export function Button({
  children,
  onClick,
  variant = 'primary',
  type = 'button',
  disabled = false,
  ariaDisabled,
  title,
  className = '',
}: {
  children: ReactNode
  onClick?: () => void
  variant?: string
  type?: 'button' | 'submit'
  disabled?: boolean
  ariaDisabled?: boolean
  title?: string
  className?: string
}) {
  return (
    <button
      type={type}
      className={`btn ${variant} ${className}`}
      onClick={onClick}
      disabled={disabled}
      aria-disabled={ariaDisabled}
      title={title}
    >
      {children}
    </button>
  )
}
export function IconButton({
  children,
  label,
  onClick,
  disabled = false,
}: {
  children: ReactNode
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  )
}
export function Avatar({
  name,
  person,
  size = 'normal',
}: {
  name: string
  person: string
  size?: string
}) {
  return (
    <span className={`avatar ${person} ${size}`} aria-hidden="true">
      {name
        .trim()
        .split(/\s+/)
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()}
    </span>
  )
}
export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: string }) {
  return (
    <span className={`badge ${tone}`}>
      <span />
      {children}
    </span>
  )
}
export function Panel({
  title,
  eyebrow,
  action,
  children,
  className = '',
}: {
  title?: string
  eyebrow?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`panel ${className}`}>
      {(title || action) && (
        <div className="panel-head">
          <div>
            {eyebrow && <div className="eyebrow">{eyebrow}</div>}
            <h2>{title}</h2>
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
export function Empty({
  title = 'Ainda não há registos.',
  text,
  action,
}: {
  title?: string
  text: string
  action?: ReactNode
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Inbox size={25} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  )
}
export function Progress({
  value,
  total,
  color = 'blue',
  label,
}: {
  value: number
  total: number
  color?: string
  label: string
}) {
  return (
    <div
      className={`progress ${color}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total || 1}
      aria-valuenow={Math.min(value, total || 1)}
    >
      <span
        key={`${value}:${total}`}
        style={{ width: `${Math.max(0, Math.min(100, total ? (value / total) * 100 : 0))}%` }}
      />
    </div>
  )
}
export function Stat({
  label,
  value,
  detail,
  positive = false,
}: {
  label: string
  value: number
  detail?: string
  positive?: boolean
}) {
  return (
    <div className="stat">
      <span>{label}</span>
      <strong className={positive ? 'positive' : ''}>
        <Amount cents={value} />
      </strong>
      {detail && <small>{detail}</small>}
    </div>
  )
}
export function Modal({
  title,
  subtitle,
  children,
  onClose,
  wide = false,
  className = '',
}: {
  title: string
  subtitle?: string
  children: ReactNode
  onClose: () => void
  wide?: boolean
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null),
    titleId = useId(),
    descriptionId = useId()
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={subtitle ? descriptionId : undefined}
      className={`modal ${wide ? 'wide' : ''} ${className}`}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-top">
        <div>
          <span className="eyebrow">CONTA A DOIS</span>
          <h2 id={titleId}>{title}</h2>
          {subtitle && <p id={descriptionId}>{subtitle}</p>}
        </div>
        <IconButton label="Fechar janela" onClick={onClose}>
          <X size={20} />
        </IconButton>
      </div>
      {children}
    </dialog>
  )
}
export type Field = {
  name: string
  label: string
  type?: string
  value?: string
  options?: { value: string; label: string }[]
  hint?: string
  required?: boolean
  min?: string
  max?: string
  wide?: boolean
  when?: (values: Record<string, string>) => boolean
}
export function DataForm({
  fields,
  onSubmit,
  onCancel,
  submit = 'Guardar',
  children,
}: {
  fields: Field[]
  onSubmit: (values: Record<string, string>) => void | Promise<void>
  onCancel: () => void
  submit?: string
  children?: ReactNode
}) {
  const [values, setValues] = useState<Record<string, string>>(() =>
      Object.fromEntries(
        fields.map((f) => [f.name, f.value ?? (f.type === 'checkbox' ? 'false' : '')]),
      ),
    ),
    [error, setError] = useState(''),
    [saving, setSaving] = useState(false)
  async function save(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    setError('')
    setSaving(true)
    try {
      await onSubmit(values)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível guardar. Tenta novamente.')
    } finally {
      setSaving(false)
    }
  }
  return (
    <form onSubmit={save} className="data-form">
      <div className="form-grid">
        {fields
          .filter((f) => !f.when || f.when(values))
          .map((f) =>
            f.type === 'checkbox' ? (
              <div key={f.name} className={`field check-field ${f.wide ? 'full' : ''}`}>
                <Choice
                  label={f.label}
                  name={f.name}
                  checked={values[f.name] === 'true'}
                  onChange={(e) => setValues({ ...values, [f.name]: String(e.target.checked) })}
                />
                {f.hint && <small>{f.hint}</small>}
              </div>
            ) : (
              <label key={f.name} className={`field ${f.wide ? 'full' : ''}`}>
                <span>{f.label}</span>
                {f.type === 'select' ? (
                  <SelectField
                    aria-label={f.label}
                    name={f.name}
                    value={values[f.name]}
                    onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
                    required={f.required !== false}
                  >
                    {f.options?.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </SelectField>
                ) : f.type === 'date' ? (
                  <DateField
                    name={f.name}
                    label={f.label}
                    value={values[f.name]}
                    min={f.min}
                    max={f.max}
                    required={f.required !== false}
                    onChange={(value) => setValues({ ...values, [f.name]: value })}
                  />
                ) : (
                  <input
                    name={f.name}
                    type={f.type === 'money' ? 'text' : f.type || 'text'}
                    inputMode={f.type === 'money' ? 'decimal' : undefined}
                    maxLength={120}
                    value={values[f.name]}
                    required={f.required !== false}
                    min={f.min}
                    max={f.max}
                    step={f.type === 'number' ? '1' : undefined}
                    onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
                  />
                )}
                {f.hint && <small>{f.hint}</small>}
              </label>
            ),
          )}
      </div>
      {children}
      {error && (
        <div role="alert" className="form-error">
          {error}
        </div>
      )}
      <div className="form-actions">
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? 'A guardar…' : submit}
          <Check size={16} />
        </Button>
      </div>
    </form>
  )
}
export function TextAction({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button className="text-action" onClick={onClick}>
      {children}
      <ArrowUpRight size={15} />
    </button>
  )
}
export function AddAction({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <Button onClick={onClick}>
      <Plus size={17} />
      {children}
    </Button>
  )
}
export function EndLink({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button className="end-link" onClick={onClick}>
      {children}
      <ArrowRight size={16} />
    </button>
  )
}
