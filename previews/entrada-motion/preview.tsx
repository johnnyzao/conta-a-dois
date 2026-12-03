import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Pause, Play, RotateCcw } from 'lucide-react'
import '../../src/index.css'
import { EntryLanding, EntryLogin } from '../../src/Entry'
import './preview.css'

function currentView() {
  return location.hash === '#login' ? 'login' : 'landing'
}

type Timeline = {
  animations: Animation[]
  svg: SVGSVGElement | null
  time: number
  duration: number
}

function MotionPreview() {
  const [view, setView] = useState(currentView)
  const [motion, setMotion] = useState(
    () => !matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [effects, setEffects] = useState(true)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [playing, setPlaying] = useState(motion)
  const [rate, setRate] = useState(1)
  const [notice, setNotice] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const timeline = useRef<Timeline>({ animations: [], svg: null, time: 0, duration: 0 })

  function seek(next: number) {
    const current = timeline.current
    current.time = Math.max(0, Math.min(next, current.duration))
    for (const animation of current.animations) animation.currentTime = current.time
    current.svg?.setCurrentTime(current.time / 1000)
    setTime(current.time)
  }

  useEffect(() => {
    function navigate() {
      setView(currentView())
      setNotice(false)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])

  useLayoutEffect(() => {
    document.documentElement.dataset.motion = motion ? 'full' : 'reduced'
    const animations = motion ? (stage.current?.getAnimations({ subtree: true }) ?? []) : []
    const svg = motion
      ? (stage.current?.querySelector<SVGSVGElement>('.login-split > svg') ?? null)
      : null
    const morph = svg?.querySelector<SVGAnimationElement>('animate')
    const ends = animations
      .map((animation) => animation.effect?.getComputedTiming().endTime)
      .filter((time): time is number => typeof time === 'number' && Number.isFinite(time))
    const end = Math.round(Math.max(morph ? morph.getSimpleDuration() * 1000 : 0, ...ends))
    for (const animation of animations) animation.pause()
    svg?.pauseAnimations()
    timeline.current = { animations, svg, time: 0, duration: end }
    setDuration(end)
    seek(0)
    setPlaying(end > 0)
  }, [view, motion])

  useEffect(() => {
    if (!playing || !motion || duration === 0) return
    let frame: number
    let previous = performance.now()
    function step(now: number) {
      const current = timeline.current
      seek(current.time + (now - previous) * rate)
      previous = now
      if (current.time < current.duration) frame = requestAnimationFrame(step)
      else setPlaying(false)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [playing, motion, rate, duration, view])

  function replay() {
    setNotice(false)
    seek(0)
    setPlaying(true)
  }

  return (
    <div className="motion-preview">
      <header className="motion-toolbar">
        <nav aria-label="Páginas">
          <a href="/">Aplicação</a>
          <a href="#" aria-current={view === 'landing' ? 'page' : undefined}>
            Landing
          </a>
          <a href="#login" aria-current={view === 'login' ? 'page' : undefined}>
            Login
          </a>
        </nav>
        <div className="motion-playback">
          <button
            type="button"
            disabled={!motion}
            onClick={() => {
              if (time >= duration) replay()
              else setPlaying((value) => !value)
            }}
          >
            {playing ? (
              <Pause size={15} aria-hidden="true" />
            ) : (
              <Play size={15} aria-hidden="true" />
            )}
            {playing ? 'Pausa' : 'Reproduzir'}
          </button>
          <button type="button" disabled={!motion} onClick={replay}>
            <RotateCcw size={15} aria-hidden="true" /> Repetir
          </button>
          <label className="motion-slider">
            <span className="sr-only">Linha do tempo</span>
            <input
              type="range"
              min="0"
              max={duration}
              step="1"
              value={Math.round(time)}
              disabled={!motion}
              onChange={(event) => {
                setPlaying(false)
                seek(Number(event.currentTarget.value))
              }}
            />
            <output>{(time / 1000).toFixed(2).replace('.', ',')} s</output>
          </label>
          <label className="motion-rate">
            <span className="sr-only">Velocidade</span>
            <select
              value={rate}
              disabled={!motion}
              onChange={(event) => setRate(Number(event.currentTarget.value))}
            >
              <option value="1">1×</option>
              <option value="0.5">0,5×</option>
              <option value="0.25">0,25×</option>
            </select>
          </label>
        </div>
        <div className="motion-preferences">
          <label>
            <input
              type="checkbox"
              checked={effects}
              onChange={(event) => setEffects(event.currentTarget.checked)}
            />{' '}
            Realces
          </label>
          <label>
            <input
              type="checkbox"
              checked={!motion}
              onChange={(event) => setMotion(!event.currentTarget.checked)}
            />{' '}
            Movimento reduzido
          </label>
        </div>
      </header>
      <div className="motion-stage" data-effects={effects ? 'on' : 'off'} ref={stage}>
        {view === 'landing' ? (
          <EntryLanding key={String(motion)} motion={motion} />
        ) : (
          <EntryLogin
            key={String(motion)}
            motion={motion}
            hasReal={false}
            initiallyExpanded
            onContinue={() => setNotice(true)}
          />
        )}
        {notice && (
          <p className="motion-notice" role="status">
            Testa a configuração na <a href="/#login">aplicação</a>.
          </p>
        )}
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<MotionPreview />)
