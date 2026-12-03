import { useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'

export function Tabs({
  label,
  items,
}: {
  label: string
  items: readonly { id: string; label: string; content: ReactNode }[]
}) {
  const prefix = useId()
  const [selectedId, setSelected] = useState(items[0]?.id)
  const selected = items.some((item) => item.id === selectedId) ? selectedId : items[0]?.id
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  return (
    <div className="ec-tabs">
      <div className="ec-tablist" role="tablist" aria-label={label}>
        {items.map((item, index) => (
          <button
            key={item.id}
            id={`${prefix}-tab-${item.id}`}
            ref={(element) => {
              buttons.current[index] = element
            }}
            type="button"
            role="tab"
            aria-selected={selected === item.id}
            aria-controls={`${prefix}-panel-${item.id}`}
            tabIndex={selected === item.id ? 0 : -1}
            onClick={() => setSelected(item.id)}
            onKeyDown={(event) => {
              const last = items.length - 1
              let next: number
              switch (event.key) {
                case 'ArrowLeft':
                  next = index === 0 ? last : index - 1
                  break
                case 'ArrowRight':
                  next = index === last ? 0 : index + 1
                  break
                case 'Home':
                  next = 0
                  break
                case 'End':
                  next = last
                  break
                default:
                  return
              }
              event.preventDefault()
              setSelected(items[next].id)
              buttons.current[next]?.focus()
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      {items.map((item) => (
        <div
          key={item.id}
          role="tabpanel"
          id={`${prefix}-panel-${item.id}`}
          aria-labelledby={`${prefix}-tab-${item.id}`}
          hidden={selected !== item.id}
          tabIndex={0}
        >
          {item.content}
        </div>
      ))}
    </div>
  )
}
