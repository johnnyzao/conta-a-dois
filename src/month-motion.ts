import { useLayoutEffect, useRef } from 'react'
import type { RefObject } from 'react'

export function useMonthMotion(
  ref: RefObject<HTMLElement | null>,
  value: string,
  enabled: boolean,
  amount = 8,
) {
  const previous = useRef(value)
  useLayoutEffect(() => {
    const from = previous.current
    previous.current = value
    if (!enabled || !ref.current || from === value) return
    const direction = value > from ? 1 : -1
    const animation = ref.current.animate(
      [
        { opacity: 0.7, transform: `translateX(${direction * amount}px)` },
        { opacity: 1, transform: 'translateX(0)' },
      ],
      { duration: 240, easing: 'cubic-bezier(.2,.7,.25,1)' },
    )
    return () => animation.cancel()
  }, [amount, enabled, ref, value])
}
