import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { ComponentPropsWithoutRef } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { PickerDialog } from './PickerDialog'
import { useTouchPicker } from './use-touch-picker'

type Option = {
  index: number
  value: string
  label: string
  disabled: boolean
}

type Picker = {
  trigger: HTMLButtonElement
  label: string
  options: Option[]
  selected: number
}

function optionGroup(option: HTMLOptionElement) {
  return option.parentElement?.closest('optgroup')
}

function SelectOptions({
  id,
  picker,
  onDismiss,
  onSelect,
}: {
  id: string
  picker: Picker
  onDismiss: () => void
  onSelect: (option: Option) => void
}) {
  const titleId = `${id}-title`
  const active =
    picker.options.find((option) => option.index === picker.selected && !option.disabled) ??
    picker.options.find((option) => !option.disabled)

  return (
    <PickerDialog
      id={id}
      title={picker.label}
      closeLabel="Fechar opções"
      trigger={picker.trigger}
      onDismiss={onDismiss}
    >
      <div className="ec-select-options" role="group" aria-labelledby={titleId}>
        {picker.options.map((option) => (
          <button
            key={option.index}
            type="button"
            className="ec-select-option"
            disabled={option.disabled}
            aria-pressed={picker.selected === option.index}
            data-picker-focus={active === option ? '' : undefined}
            onClick={() => onSelect(option)}
          >
            <span>{option.label}</span>
            {picker.selected === option.index && <Check size={19} aria-hidden="true" />}
          </button>
        ))}
        {!picker.options.length && <p>Sem opções disponíveis.</p>}
      </div>
    </PickerDialog>
  )
}

export function SelectField({ children, ...attributes }: ComponentPropsWithoutRef<'select'>) {
  const touch = useTouchPicker()
  const useSheet =
    touch && !attributes.hidden && !attributes.multiple && (attributes.size ?? 1) <= 1
  const select = useRef<HTMLSelectElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const caption = useRef<HTMLSpanElement>(null)
  const sheetId = useId()
  const valueId = `${sheetId}-value`
  const [picker, setPicker] = useState<Picker | null>(null)
  if (picker && (!useSheet || attributes.disabled)) setPicker(null)

  function syncCaption() {
    const field = select.current
    if (field && caption.current)
      caption.current.textContent = field.options[field.selectedIndex]?.label || 'Selecionar'
  }

  useLayoutEffect(syncCaption)

  function openPicker() {
    const field = select.current
    const button = trigger.current
    if (!field || !button || field.matches(':disabled')) return
    const labelledBy = attributes['aria-labelledby']
      ?.split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent?.trim())
      .filter(Boolean)
      .join(' ')
    const label = attributes['aria-label'] || labelledBy || button.labels?.[0]?.textContent?.trim()
    const options = Array.from(field.options).flatMap((option, index) => {
      const group = optionGroup(option)
      return option.hidden || group?.hidden
        ? []
        : [
            {
              index,
              value: option.value,
              label: option.label,
              disabled: option.disabled || !!group?.disabled,
            },
          ]
    })
    setPicker({
      trigger: button,
      label: label || 'Selecionar opção',
      options,
      selected: field.selectedIndex,
    })
  }

  function choose(option: Option) {
    const field = select.current
    if (!field || field.matches(':disabled')) {
      setPicker(null)
      return
    }
    const current = field?.options[option.index]
    if (
      !current ||
      current.value !== option.value ||
      current.disabled ||
      optionGroup(current)?.disabled
    ) {
      openPicker()
      return
    }
    if (field.selectedIndex !== option.index) {
      field.selectedIndex = option.index
      field.dispatchEvent(new Event('change', { bubbles: true }))
    }
    setPicker(null)
  }

  const showSheet = useSheet && !attributes.disabled && !!picker
  return (
    <span className="ec-select">
      {useSheet && (
        <button
          key="trigger"
          ref={trigger}
          id={attributes.id}
          type="button"
          className="ec-select-trigger"
          disabled={attributes.disabled}
          aria-label={attributes['aria-label']}
          aria-labelledby={attributes['aria-labelledby']}
          aria-describedby={[valueId, attributes['aria-describedby']].filter(Boolean).join(' ')}
          aria-invalid={attributes['aria-invalid']}
          aria-haspopup="dialog"
          aria-expanded={showSheet}
          aria-controls={showSheet ? sheetId : undefined}
          onClick={openPicker}
        >
          <span ref={caption} id={valueId} />
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      )}
      <select
        key="native"
        {...attributes}
        id={useSheet ? undefined : attributes.id}
        ref={select}
        hidden={useSheet || attributes.hidden}
        onChange={(event) => {
          attributes.onChange?.(event)
          syncCaption()
        }}
        onInvalid={(event) => {
          attributes.onInvalid?.(event)
          if (!useSheet || event.defaultPrevented) return
          event.preventDefault()
          if (event.currentTarget.form?.querySelector(':invalid') !== event.currentTarget) return
          trigger.current?.focus()
          openPicker()
        }}
      >
        {children}
      </select>
      {!useSheet && <ChevronDown size={16} aria-hidden="true" />}
      {showSheet && (
        <SelectOptions
          id={sheetId}
          picker={picker}
          onDismiss={() => setPicker(null)}
          onSelect={choose}
        />
      )}
    </span>
  )
}
