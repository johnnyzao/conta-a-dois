import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { addMonth, dateLabel, dayIn, endOf, monthLabel, today } from '../domain'
import { PickerDialog } from './PickerDialog'
import { useTouchPicker } from './use-touch-picker'

const week = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
const longDate = new Intl.DateTimeFormat('pt-PT', { dateStyle: 'full', timeZone: 'UTC' })
const toDate = (value: string) => new Date(`${value}T12:00:00Z`)
const daySteps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }

type DateFieldProps = {
  name: string
  label: string
  value: string
  min?: string
  max?: string
  required: boolean
  onChange: (value: string) => void
}

function Calendar({
  value,
  min = '2000-01-01',
  max = '2099-12-31',
  required,
  onSelect,
}: Pick<DateFieldProps, 'value' | 'min' | 'max' | 'required'> & {
  onSelect: (value: string) => void
}) {
  const now = today()
  const clamp = (date: string) => (date < min ? min : date > max ? max : date)
  const [active, setActive] = useState(() => clamp(value || now))
  const [month, setMonth] = useState(() => active.slice(0, 7))
  const grid = useRef<HTMLDivElement>(null)
  const focusAfterMove = useRef(false)
  const offset = (toDate(`${month}-01`).getUTCDay() + 6) % 7
  const count = Number(endOf(month).slice(-2))
  const previous = addMonth(month, -1)
  const next = addMonth(month, 1)
  const valid = (date: string) => date >= min && date <= max

  useLayoutEffect(() => {
    if (!focusAfterMove.current) return
    focusAfterMove.current = false
    grid.current?.querySelector<HTMLButtonElement>(`[data-date="${active}"]`)?.focus()
  }, [active])

  function showMonth(nextMonth: string) {
    setMonth(nextMonth)
    setActive(clamp(dayIn(nextMonth, Number(active.slice(-2)))))
  }

  function move(event: KeyboardEvent<HTMLButtonElement>, date: string) {
    const step = daySteps[event.key]
    if (step === undefined) return
    event.preventDefault()
    const day = toDate(date)
    day.setUTCDate(day.getUTCDate() + step)
    const candidate = clamp(day.toISOString().slice(0, 10))
    if (candidate === date) return
    focusAfterMove.current = true
    setActive(candidate)
    setMonth(candidate.slice(0, 7))
  }

  return (
    <div className="ec-date-calendar">
      <div className="ec-date-month">
        <button
          type="button"
          className="icon-btn"
          aria-label="Mês anterior"
          disabled={previous < min.slice(0, 7)}
          onClick={() => showMonth(previous)}
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <strong aria-live="polite">{monthLabel(month)}</strong>
        <button
          type="button"
          className="icon-btn"
          aria-label="Mês seguinte"
          disabled={next > max.slice(0, 7)}
          onClick={() => showMonth(next)}
        >
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="ec-date-grid" aria-hidden="true">
        {week.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div ref={grid} className="ec-date-grid" role="group" aria-label={monthLabel(month)}>
        {Array.from({ length: offset }, (_, index) => (
          <span key={index} aria-hidden="true" />
        ))}
        {Array.from({ length: count }, (_, index) => {
          const day = index + 1
          const date = dayIn(month, day)
          const focus = active === date && valid(date)
          return (
            <button
              key={date}
              type="button"
              data-date={date}
              aria-label={longDate.format(toDate(date))}
              aria-pressed={value === date}
              aria-current={now === date ? 'date' : undefined}
              tabIndex={focus ? 0 : -1}
              data-picker-focus={focus ? '' : undefined}
              disabled={!valid(date)}
              onFocus={() => setActive(date)}
              onKeyDown={(event) => move(event, date)}
              onClick={() => onSelect(date)}
            >
              {day}
            </button>
          )
        })}
      </div>
      {(valid(now) || (!required && value)) && (
        <div className="ec-date-actions">
          {!required && value && (
            <button type="button" className="btn ghost" onClick={() => onSelect('')}>
              Limpar
            </button>
          )}
          {valid(now) && (
            <button type="button" className="btn secondary" onClick={() => onSelect(now)}>
              Hoje
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function DateField({ name, label, value, min, max, required, onChange }: DateFieldProps) {
  const touch = useTouchPicker()
  const id = useId()
  const valueId = `${id}-value`
  const button = useRef<HTMLButtonElement>(null)
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null)
  if (trigger && !touch) setTrigger(null)

  return (
    <span className="ec-date-field">
      {touch && (
        <button
          ref={button}
          type="button"
          className="ec-select-trigger ec-date-trigger"
          aria-label={label}
          aria-describedby={valueId}
          aria-haspopup="dialog"
          aria-expanded={!!trigger}
          aria-controls={trigger ? id : undefined}
          onClick={(event) => setTrigger(event.currentTarget)}
        >
          <span id={valueId}>{value ? dateLabel(value) : 'Selecionar'}</span>
          <CalendarDays size={17} aria-hidden="true" />
        </button>
      )}
      <input
        key="native"
        name={name}
        type="date"
        hidden={touch}
        value={value}
        min={min}
        max={max}
        required={required}
        onChange={(event) => onChange(event.currentTarget.value)}
        onInvalid={(event) => {
          if (!touch) return
          event.preventDefault()
          if (event.currentTarget.form?.querySelector(':invalid') === event.currentTarget)
            setTrigger(button.current)
        }}
      />
      {touch && trigger && (
        <PickerDialog
          id={id}
          title={label}
          closeLabel="Fechar calendário"
          trigger={trigger}
          onDismiss={() => setTrigger(null)}
        >
          <Calendar
            value={value}
            min={min}
            max={max}
            required={required}
            onSelect={(date) => {
              onChange(date)
              setTrigger(null)
            }}
          />
        </PickerDialog>
      )}
    </span>
  )
}
