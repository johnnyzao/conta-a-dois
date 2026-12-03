import { useId } from 'react'
import type { InputHTMLAttributes, ReactNode } from 'react'

export { SelectField } from './SelectField'

type FieldAttributes = {
  id: string
  'aria-describedby'?: string
  'aria-invalid'?: true
}

export function FormField({
  label,
  hint,
  error,
  children,
}: {
  label: string
  hint?: string
  error?: string
  children: (attributes: FieldAttributes) => ReactNode
}) {
  const id = useId()
  const message = error || hint
  return (
    <div className="ec-field">
      <label htmlFor={id}>{label}</label>
      {children({
        id,
        'aria-describedby': message ? `${id}-detail` : undefined,
        'aria-invalid': error ? true : undefined,
      })}
      {message && (
        <small id={`${id}-detail`} className={error ? 'ec-field-error' : undefined}>
          {message}
        </small>
      )}
    </div>
  )
}

export function Choice({
  label,
  mode = 'checkbox',
  ...input
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'role'> & {
  label: string
  mode?: 'checkbox' | 'radio' | 'switch'
}) {
  return (
    <label className="ec-choice">
      <input
        {...input}
        type={mode === 'radio' ? 'radio' : 'checkbox'}
        role={mode === 'switch' ? 'switch' : undefined}
      />
      <span>{label}</span>
    </label>
  )
}

export function Segmented<T extends string>({
  label,
  choices,
  selection,
  onSelect,
}: {
  label: string
  choices: readonly { id: T; label: string }[]
  selection: T
  onSelect: (selection: T) => void
}) {
  return (
    <div className="ec-segmented" role="group" aria-label={label}>
      {choices.map((choice) => (
        <button
          key={choice.id}
          type="button"
          aria-pressed={selection === choice.id}
          onClick={() => onSelect(choice.id)}
        >
          {choice.label}
        </button>
      ))}
    </div>
  )
}
