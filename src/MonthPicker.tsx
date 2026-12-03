import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { addMonth, currentMonth, monthLabel } from './domain'
import { useMonthMotion } from './month-motion'
import './month-picker.css'

const monthNames = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
]
const yearOf = (value: string) => Number(value.slice(0, 4))
const monthOf = (value: string) => Number(value.slice(5, 7)) - 1
const yearMonth = (year: number, index: number) => `${year}-${String(index + 1).padStart(2, '0')}`

type Props = {
  value: string
  min: string
  max: string
  disabled?: boolean
  motion: boolean
  onChange: (month: string) => void
}

export function MonthPicker({ value, min, max, disabled = false, motion, onChange }: Props) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [year, setYear] = useState(yearOf(value))
  const [activeMonth, setActiveMonth] = useState(monthOf(value))
  const anchor = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const grid = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  const first = year === yearOf(min) ? monthOf(min) : 0
  const last = year === yearOf(max) ? monthOf(max) : 11
  const today = currentMonth()

  useMonthMotion(label, value, motion, 9)
  useMonthMotion(grid, String(year), motion)
  useLayoutEffect(() => {
    if (!open) return
    const group = anchor.current!
    const panel = popup.current!
    const gap = 8
    const gutter = 12
    function position() {
      const { clientWidth, clientHeight } = document.documentElement
      const rect = group.getBoundingClientRect()
      const below = clientHeight - rect.bottom - gap - gutter
      const above = rect.top - gap - gutter
      const height = panel.scrollHeight + 2
      const flip = height > below && above > below
      const width = panel.offsetWidth
      panel.style.left = `${Math.max(gutter, Math.min(rect.left, clientWidth - width - gutter))}px`
      panel.style.maxHeight = `${Math.max(0, flip ? above : below)}px`
      panel.style.top = `${flip ? rect.top - gap - panel.offsetHeight : rect.bottom + gap}px`
      panel.dataset.placement = flip ? 'above' : 'below'
    }
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !group.contains(event.target)) setOpen(false)
    }
    position()
    grid.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    document.addEventListener('pointerdown', outside)
    return () => {
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
      document.removeEventListener('pointerdown', outside)
    }
  }, [open])

  function show() {
    setYear(yearOf(value))
    setActiveMonth(monthOf(value))
    setOpen(true)
  }

  function close() {
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
  }

  function choose(next: string) {
    close()
    if (next !== value) onChange(next)
  }

  function browse(next: number) {
    const start = next === yearOf(min) ? monthOf(min) : 0
    const end = next === yearOf(max) ? monthOf(max) : 11
    setYear(next)
    setActiveMonth(Math.min(end, Math.max(start, activeMonth)))
  }

  function moveFocus(event: KeyboardEvent) {
    const delta: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -4,
      ArrowDown: 4,
    }
    const next =
      event.key === 'Home'
        ? first
        : event.key === 'End'
          ? last
          : delta[event.key] === undefined
            ? null
            : Math.min(last, Math.max(first, activeMonth + delta[event.key]))
    if (next === null) return
    event.preventDefault()
    setActiveMonth(next)
    grid.current?.querySelector<HTMLButtonElement>(`[data-month-index="${next}"]`)?.focus()
  }

  return (
    <div
      className="month-control"
      ref={anchor}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
          setOpen(false)
      }}
      onKeyDown={(event) => {
        if (!open || event.key !== 'Escape') return
        event.stopPropagation()
        close()
      }}
    >
      <div className="month-picker" role="group" aria-label="Período">
        <button
          type="button"
          className="month-step"
          aria-label="Mês anterior"
          disabled={disabled || value <= min}
          onClick={() => {
            setOpen(false)
            onChange(addMonth(value, -1))
          }}
        >
          <ChevronLeft size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="month-trigger"
          ref={trigger}
          aria-label={`Mês consultado, ${monthLabel(value)}`}
          data-month={value}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          disabled={disabled}
          onClick={() => (open ? close() : show())}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowDown' || open) return
            event.preventDefault()
            show()
          }}
        >
          <CalendarDays size={15} aria-hidden="true" />
          <span className="month-caption">
            <span ref={label}>{monthLabel(value)}</span>
          </span>
          <ChevronDown size={13} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="month-step"
          aria-label="Mês seguinte"
          disabled={disabled || value >= max}
          onClick={() => {
            setOpen(false)
            onChange(addMonth(value, 1))
          }}
        >
          <ChevronRight size={17} aria-hidden="true" />
        </button>
      </div>
      {open && (
        <div className="month-popover" id={id} role="dialog" aria-label="Escolher mês" ref={popup}>
          <div className="month-popover-head">
            <button
              type="button"
              aria-label="Ano anterior"
              disabled={year <= yearOf(min)}
              onClick={() => browse(year - 1)}
            >
              <ChevronLeft size={17} aria-hidden="true" />
            </button>
            <strong aria-live="polite">{year}</strong>
            <button
              type="button"
              aria-label="Ano seguinte"
              disabled={year >= yearOf(max)}
              onClick={() => browse(year + 1)}
            >
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          </div>
          <div
            className="month-grid"
            role="group"
            aria-label={`Meses de ${year}`}
            ref={grid}
            onKeyDown={moveFocus}
          >
            {monthNames.map((name, index) => {
              const date = yearMonth(year, index)
              return (
                <button
                  key={name}
                  type="button"
                  aria-label={monthLabel(date)}
                  aria-pressed={date === value}
                  aria-current={date === today ? 'date' : undefined}
                  disabled={index < first || index > last}
                  tabIndex={index === activeMonth ? 0 : -1}
                  data-month-index={index}
                  onFocus={() => setActiveMonth(index)}
                  onClick={() => choose(date)}
                >
                  {name}
                </button>
              )
            })}
          </div>
          <div className="month-popover-footer">
            <button
              type="button"
              disabled={today < min || today > max}
              onClick={() => choose(today)}
            >
              <CalendarDays size={15} aria-hidden="true" />
              Este mês
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
