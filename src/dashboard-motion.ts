import { useLayoutEffect } from 'react'
import type { RefObject } from 'react'

export function useDashboardEntrance(
  ref: RefObject<HTMLDivElement | null>,
  signature: string,
  enabled: boolean,
) {
  useLayoutEffect(() => {
    if (!enabled || !ref.current) return
    const nodes = [
      ...ref.current.querySelectorAll<HTMLElement>('.dash-reveal, .panel, .section-title'),
    ].filter((el) => !el.parentElement?.closest('.dash-reveal, .panel'))
    const animations = nodes.map((el, i) =>
      el.animate(
        [
          { opacity: 0, transform: 'translateY(18px) scale(.992)', filter: 'blur(7px)' },
          { opacity: 1, transform: 'translateY(0) scale(1)', filter: 'blur(0)' },
        ],
        {
          duration: 680,
          delay: Math.min(i * 85, 500),
          easing: 'cubic-bezier(.16,1,.3,1)',
          fill: 'backwards',
        },
      ),
    )
    return () => animations.forEach((a) => a.cancel())
  }, [signature, enabled, ref])
}
