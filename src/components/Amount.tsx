import { useLayoutEffect, useRef } from 'react'
import { money } from '../domain'
import { syncAmountCount } from './amount-motion'

function AmountCount({ cents }: { cents: number }) {
  const element = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const node = element.current
    if (!node) return
    let frame = 0

    function follow(track: Animation) {
      if (track.playState === 'paused' || track.playState === 'idle') return
      syncAmountCount(track)
      if (track.playState === 'running') frame = requestAnimationFrame(() => follow(track))
    }

    function start() {
      cancelAnimationFrame(frame)
      const track = node
        ?.getAnimations()
        .find(
          (animation) =>
            animation instanceof CSSAnimation && animation.animationName === 'ec-count',
        )
      if (track) follow(track)
    }

    node.addEventListener('animationstart', start)
    start()
    return () => {
      cancelAnimationFrame(frame)
      node.removeEventListener('animationstart', start)
    }
  }, [])

  return (
    <span ref={element} data-ec-count={cents} data-ec-display={money(cents)} aria-hidden="true" />
  )
}

export function Amount({ cents, testId }: { cents: number; testId?: string }) {
  const value = money(cents)
  return (
    <span className={`ec-amount ${value.length > 13 ? 'wide-amount' : ''}`} data-testid={testId}>
      <span className="ec-amount-final">{value}</span>
      {cents !== 0 && <AmountCount key={cents} cents={cents} />}
    </span>
  )
}
