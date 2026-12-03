import { useLayoutEffect, useRef } from 'react'
import { Menu, Plus } from 'lucide-react'
import { navItems } from './workspace-nav'
import './mobile-navigation.css'

const destinations = navItems.slice(0, 3)
const labels = ['Início', 'Fluxo', 'Entradas']
const moreIndex = 4
const phase = (time: number, start: number, end: number) =>
  Math.min(1, Math.max(0, (time - start) / (end - start)))

type Props = {
  view: string
  motion: boolean
  menu: boolean
  onNavigate: (view: string) => void
  onAdd: () => void
  onMenu: () => void
}

export function MobileNavigation({ view, motion, menu, onNavigate, onAdd, onMenu }: Props) {
  const index = destinations.findIndex((item) => item.id === view)
  const target = index < 0 ? moreIndex : index
  const position = useRef({ slot: target, lift: 0 })
  const trail = useRef<SVGSVGElement>(null)
  const glow = useRef<SVGPathElement>(null)
  const stroke = useRef<SVGPathElement>(null)
  const head = useRef<SVGCircleElement>(null)

  useLayoutEffect(() => {
    const svg = trail.current!
    if (!motion || !matchMedia('(max-width: 700px)').matches || position.current.slot === target) {
      position.current = { slot: target, lift: 0 }
      return
    }
    const origin = position.current
    const start = performance.now()
    let frame = 0
    // The slot is normalized so touches can interrupt the arc without a jump.
    function point(flight: number) {
      const travel = flight * flight * (3 - 2 * flight)
      return {
        slot: origin.slot + (target - origin.slot) * travel,
        lift: origin.lift * (1 - travel) + 10 * Math.sin(Math.PI * travel),
      }
    }

    function draw(now: number) {
      const time = Math.min(1, (now - start) / 430)
      const flight = phase(time, 0.03, 0.64)
      const tail = Math.max(0, flight - 0.27)
      const path = Array.from({ length: 9 }, (_, step) => {
        const location = point(tail + (flight - tail) * (step / 8))
        return `${step ? 'L' : 'M'} ${(location.slot + 0.5) * 100} ${13 - location.lift}`
      }).join(' ')
      position.current = point(flight)
      glow.current?.setAttribute('d', path)
      stroke.current?.setAttribute('d', path)
      head.current?.setAttribute('cx', String((position.current.slot + 0.5) * 100))
      head.current?.setAttribute('cy', String(13 - position.current.lift))
      svg.style.opacity = String(Math.sin(Math.PI * phase(time, 0.03, 0.89)))
      if (time < 1) frame = requestAnimationFrame(draw)
      else svg.style.opacity = '0'
    }

    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      svg.style.opacity = '0'
    }
  }, [motion, target])

  return (
    <nav className="mobile-bottom mobile-navigation" aria-label="Navegação móvel">
      {destinations.map((item, slot) => (
        <button
          key={item.id}
          type="button"
          aria-current={target === slot ? 'page' : undefined}
          onClick={() => onNavigate(item.id)}
        >
          <item.icon size={19} aria-hidden="true" />
          <span>{labels[slot]}</span>
        </button>
      ))}
      <button type="button" onClick={onAdd}>
        <Plus size={21} aria-hidden="true" />
        <span>Adicionar</span>
      </button>
      <button
        type="button"
        aria-current={target === moreIndex ? 'page' : undefined}
        aria-controls="workspace-menu"
        aria-expanded={menu}
        onClick={onMenu}
      >
        <Menu size={20} aria-hidden="true" />
        <span>Mais</span>
      </button>
      <svg
        className="mobile-trail"
        ref={trail}
        viewBox="0 0 500 36"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path className="mobile-trail-glow" ref={glow} vectorEffect="non-scaling-stroke" />
        <path className="mobile-trail-line" ref={stroke} vectorEffect="non-scaling-stroke" />
        <circle r="2.6" ref={head} />
      </svg>
    </nav>
  )
}
