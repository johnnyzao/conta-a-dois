import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { MonthPicker } from '../../src/MonthPicker'
import { addMonth, currentMonth, money, monthLabel } from '../../src/domain'
import { useMonthMotion } from '../../src/month-motion'
import { usePreviewTimeline } from './usePreviewTimeline'
import './menu-motion.css'

const base = currentMonth()
const min = addMonth(base, -4)
const max = addMonth(base, 18)

export function MonthMotionStudy({ initialReduced }: { initialReduced: boolean }) {
  const [month, setMonth] = useState(base)
  const [reduced, setReduced] = useState(initialReduced)
  const [motion, setMotion] = useState(!initialReduced)
  const scene = useRef<HTMLDivElement>(null)
  const summary = useRef<HTMLElement>(null)
  const last = useRef({ from: base, to: addMonth(base, 1) })
  const { playing, time, duration, speed, timeline, stop, seek, capture, play, clear } =
    usePreviewTimeline(240)
  useMonthMotion(summary, month, motion)

  function prepare(from: string, to: string) {
    stop()
    last.current = { from, to }
    if (reduced) {
      setMonth(to)
      return
    }
    flushSync(() => {
      setMotion(false)
      setMonth(from)
    })
    flushSync(() => {
      setMotion(true)
      setMonth(to)
    })
    capture(scene.current!.getAnimations({ subtree: true }))
  }

  return (
    <main className="study-workbench menu-motion-study">
      <header className="study-head">
        <h1>Transição entre meses</h1>
        <nav aria-label="Estudos de interface">
          <a href="?vista=movimento">Movimento do menu</a>
          <a href="?vista=navegacao">Topbar e menu</a>
        </nav>
      </header>
      <div className="menu-motion-controls study-pills">
        <button
          type="button"
          disabled={reduced}
          onClick={() => {
            prepare(last.current.from, last.current.to)
            play()
          }}
        >
          Repetir
        </button>
        <button
          type="button"
          disabled={reduced || !timeline.current.tracks.length}
          onClick={() => (playing ? stop() : play())}
        >
          {playing ? 'Pausar' : 'Reproduzir'}
        </button>
        <label>
          Velocidade
          <select
            disabled={reduced}
            defaultValue="1"
            onChange={(event) => {
              speed.current = +event.target.value
            }}
          >
            <option value="1">1×</option>
            <option value="0.5">½×</option>
            <option value="0.25">¼×</option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={reduced}
            onChange={(event) => {
              const enabled = !event.target.checked
              clear()
              setReduced(!enabled)
              setMotion(enabled)
              document.documentElement.dataset.motion = enabled ? 'full' : 'reduced'
            }}
          />
          Movimento reduzido
        </label>
      </div>
      <label className="menu-motion-timeline">
        Tempo
        <input
          type="range"
          min={0}
          max={duration}
          value={time}
          disabled={reduced}
          onChange={(event) => {
            const target = +event.target.value
            stop()
            if (!timeline.current.tracks.length) prepare(last.current.from, last.current.to)
            seek(target)
          }}
        />
        <output>{time} ms</output>
      </label>
      <div
        ref={scene}
        className="workspace-shell em-comum-ui month-study-scene"
        data-tone="espresso"
      >
        <MonthPicker
          value={month}
          min={min}
          max={max}
          motion={motion}
          onChange={(next) => {
            prepare(month, next)
            if (!reduced) play()
          }}
        />
        <section className="menu-motion-balance" ref={summary}>
          <p>Simulação · {monthLabel(month)}</p>
          <strong>{money(121_820 + Number(month.slice(5)) * 3_900)}</strong>
        </section>
      </div>
    </main>
  )
}
