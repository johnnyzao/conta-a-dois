import { useLayoutEffect, useRef } from 'react'
import { goldLinkPath, ivoryLinkPath } from './brand-mark'

const duration = 610
const release = 0.24
const clamp = (value: number) => Math.min(1, Math.max(0, value))
const phase = (value: number, from: number, to: number) => clamp((value - from) / (to - from))
const easeOut = (value: number) => 1 - (1 - value) ** 3

// Poses from the approved Onda study. The second link leaves a little later.
const poses = [
  [
    [release, 0, 0, 0, 1, 1],
    [0.46, -13, -3, -13, 1.05, 0.96],
    [0.73, -10, -0.5, -4, 1, 1],
    [1, -11, -1, -6, 1, 1],
  ],
  [
    [0.32, 0, 0, 0, 1, 1],
    [0.68, 14, 3, 12, 1.04, 0.96],
    [1, 11, 1, 6, 1, 1],
  ],
]

function poseAt(track: number[][], progress: number) {
  const next = track.findIndex(([time]) => time >= progress)
  const end = track[next]
  if (next <= 0) return (end ?? track[track.length - 1]).slice(1)
  const start = track[next - 1]
  const time = phase(progress, start[0], end[0])
  const mix = next === 1 ? easeOut(time) : time * time * (3 - 2 * time)
  return start.slice(1).map((value, index) => value + (end[index + 1] - value) * mix)
}

function sparkPath(time: number, contact: number, expanded: boolean, offset: number) {
  const flight = expanded ? 0.44 : 0.18
  const direction = expanded ? 1 : -1
  let path = ''
  for (let index = offset; index < 7; index += 2) {
    const start = contact + (expanded ? -0.015 : 0.02) + (index % 3) * 0.019
    const progress = phase(time, start, start + flight)
    if (progress === 0 || progress === 1) continue
    const angle = -0.39 + (index * Math.PI * 2) / 7
    const distance = 4 + (23 - (index % 3) * 3) * easeOut(progress)
    const x = Math.cos(angle) * direction
    const y = Math.sin(angle)
    const size = (1 - progress) * (offset ? 1.6 : 3.3)
    path += `M${32 + x * distance} ${32 + y * distance}l${x * size} ${y * size}`
  }
  return path
}

export function MenuWave({ expanded, motion }: { expanded: boolean; motion: boolean }) {
  const svg = useRef<SVGSVGElement>(null)
  const progress = useRef(expanded ? 1 : 0)

  useLayoutEffect(() => {
    const mark = svg.current
    if (!mark) return
    const body = mark.querySelector('.menu-wave-body')!
    const links = mark.querySelectorAll('.menu-wave-link')
    const wave = mark.querySelector('.menu-wave-ring')!
    const echo = mark.querySelector('.menu-wave-echo')!
    const contactFlash = mark.querySelector('.menu-wave-contact')!
    const sparks = mark.querySelectorAll('.menu-wave-sparks')
    const target = expanded ? 1 : 0
    const from = progress.current

    function paint(separation: number, animate: boolean) {
      const anticipation = animate
        ? Math.sin(Math.PI * phase(separation, 0.018, release)) * 0.051
        : 0
      body.setAttribute(
        'transform',
        `translate(32 32) scale(${1 - anticipation} ${1 + anticipation * 0.48}) translate(-32 -32)`,
      )
      links.forEach((node, index) => {
        const [x, y, rotate, sx, sy] = poseAt(poses[index], separation)
        node.setAttribute(
          'transform',
          `translate(${x} ${y}) translate(32 32) rotate(${rotate}) scale(${sx} ${sy}) translate(-32 -32)`,
        )
      })

      const time = expanded ? separation : 1 - separation
      const contact = expanded ? release + 0.035 : 1 - release
      const pulse = phase(time, contact - 0.025, contact + (expanded ? 0.48 : 0.24))
      const intensity = animate && pulse > 0 && pulse < 1 ? Math.sin(Math.PI * pulse ** 0.54) : 0
      wave.setAttribute('r', String(4 + 29 * easeOut(pulse)))
      wave.setAttribute('opacity', String(0.85 * intensity))
      echo.setAttribute('r', String(2 + 23 * easeOut(pulse)))
      echo.setAttribute('opacity', String(0.4 * pulse * intensity))
      contactFlash.setAttribute('opacity', String(expanded ? 0 : intensity * (1 - pulse) ** 2))
      contactFlash.setAttribute(
        'transform',
        `translate(32 32) rotate(${19 + pulse * 28}) scale(${0.6 + pulse * 1.5}) translate(-32 -32)`,
      )
      sparks.forEach((node, index) => {
        node.setAttribute('d', animate ? sparkPath(time, contact, expanded, index) : '')
        node.setAttribute('opacity', String(intensity))
      })
    }

    if (!motion || from === target || !mark.getClientRects().length) {
      progress.current = target
      paint(target, false)
      return
    }

    const start = performance.now()
    let frame: number
    function step(now: number) {
      const distance = Math.min(Math.abs(target - from), Math.max(0, now - start) / duration)
      const separation = from + Math.sign(target - from) * distance
      const finished = distance >= Math.abs(target - from)
      progress.current = finished ? target : separation
      paint(progress.current, !finished)
      if (!finished) frame = requestAnimationFrame(step)
    }

    paint(from, true)
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [expanded, motion])

  return (
    <svg
      ref={svg}
      className="menu-wave"
      viewBox="-12 -8 88 80"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <g className="menu-wave-light" strokeLinecap="round">
        <circle className="menu-wave-ring" cx="32" cy="32" r="4" strokeWidth="0.9" opacity="0" />
        <circle className="menu-wave-echo" cx="32" cy="32" r="2" strokeWidth="0.65" opacity="0" />
        <path
          className="menu-wave-contact menu-wave-sparks-light"
          d="M32 25v14m-7-7h14m-10-3 6 6m0-6-6 6"
          strokeWidth="1.15"
          opacity="0"
        />
      </g>
      <g className="menu-wave-body" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round">
        <path className="menu-wave-link menu-wave-ivory" d={ivoryLinkPath} />
        <path className="menu-wave-link menu-wave-gold" d={goldLinkPath} />
      </g>
      <g className="menu-wave-light" strokeWidth="1.15" strokeLinecap="round">
        <path className="menu-wave-sparks" opacity="0" />
        <path className="menu-wave-sparks menu-wave-sparks-light" opacity="0" />
      </g>
    </svg>
  )
}
