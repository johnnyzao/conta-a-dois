import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { WorkspaceSidebar } from '../../src/WorkspaceSidebar'
import { navItems } from '../../src/workspace-nav'
import '../../src/navigation.css'
import './menu-motion.css'
import { usePreviewTimeline } from './usePreviewTimeline'

export function MenuMotionStudy({ initialReduced }: { initialReduced: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const [view, setView] = useState('overview')
  const [reduced, setReduced] = useState(initialReduced)
  const sample = useRef<HTMLDivElement>(null)
  const { playing, time, duration, speed, timeline, stop, seek, capture, play, clear } =
    usePreviewTimeline(300)

  function prepare(toExpanded: boolean) {
    const scene = sample.current!
    stop()
    scene.dataset.resetting = ''
    flushSync(() => setExpanded(!toExpanded))
    // Commit the starting layout before capturing the real CSS transitions.
    scene.getBoundingClientRect()
    delete scene.dataset.resetting
    scene.getBoundingClientRect()
    flushSync(() => setExpanded(toExpanded))
    scene.getBoundingClientRect()
    const tracks = scene
      .getAnimations({ subtree: true })
      .filter((animation) => animation instanceof CSSTransition)
    capture(tracks)
  }

  function toggle() {
    if (reduced) setExpanded(!expanded)
    else {
      prepare(!expanded)
      play()
    }
  }

  return (
    <main className="study-workbench menu-motion-study">
      <header className="study-head">
        <h1>Transição do menu lateral</h1>
        <nav aria-label="Estudos de interface">
          <a href="?vista=tipografia">Tipografia</a>
          <a href="?vista=navegacao">Topbar e menu</a>
        </nav>
      </header>
      <div className="menu-motion-controls study-pills">
        <button type="button" onClick={toggle}>
          {expanded ? 'Recolher' : 'Expandir'}
        </button>
        <button
          type="button"
          disabled={reduced}
          onClick={() => {
            prepare(timeline.current.tracks.length ? expanded : !expanded)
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
              clear()
              setReduced(event.target.checked)
              document.documentElement.dataset.motion = event.target.checked ? 'reduced' : 'full'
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
            if (!timeline.current.tracks.length) prepare(!expanded)
            seek(target)
          }}
        />
        <output>{time} ms</output>
      </label>
      <div
        className="app-shell graphite workspace-shell em-comum-ui menu-motion-sample"
        data-tone="espresso"
        data-menu-expanded={expanded}
        ref={sample}
      >
        <WorkspaceSidebar
          view={view}
          expanded={expanded}
          onToggle={toggle}
          onExit={() => setView('overview')}
          onNavigate={setView}
        />
        <div className="app-content">
          <header className="app-topbar workspace-topbar">
            <b>{navItems.find((item) => item.id === view)?.label}</b>
          </header>
          <section className="menu-motion-balance">
            <p>Saldo previsto</p>
            <strong>1.818,20 €</strong>
          </section>
        </div>
      </div>
    </main>
  )
}
