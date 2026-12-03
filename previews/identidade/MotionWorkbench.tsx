import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { syncAmountCount } from '../../src/components/amount-motion'

type Timeline = {
  tracks: Animation[]
  time: number
  end: number
}

export function MotionWorkbench({ children }: { children: ReactNode }) {
  const [motion, setMotion] = useState(
    () => !matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [effects, setEffects] = useState(true)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [playing, setPlaying] = useState(motion)
  const [rate, setRate] = useState(1)
  const stage = useRef<HTMLDivElement>(null)
  const timeline = useRef<Timeline>({ tracks: [], time: 0, end: 0 })

  function seek(value: number) {
    const position = timeline.current
    position.time = Math.max(0, Math.min(value, position.end))
    position.tracks.forEach((track) => {
      track.currentTime = position.time
      syncAmountCount(track)
    })
    setTime(position.time)
  }

  function collect() {
    const tracks = motion
      ? (stage.current?.getAnimations({ subtree: true }) ?? []).filter(
          (animation) =>
            animation instanceof CSSAnimation && animation.animationName.startsWith('ec-'),
        )
      : []
    const ends = tracks
      .map((animation) => animation.effect?.getComputedTiming().endTime)
      .filter((value): value is number => typeof value === 'number' && Number.isFinite(value))
    const end = Math.round(Math.max(0, ...ends))
    tracks.forEach((animation) => animation.pause())
    timeline.current = { tracks, time: 0, end }
    setDuration(end)
    seek(0)
    setPlaying(end > 0)
  }

  useLayoutEffect(collect, [motion])

  useEffect(() => {
    if (!playing || !motion || duration === 0) return
    let frame: number
    let previous = performance.now()
    function step(now: number) {
      seek(timeline.current.time + (now - previous) * rate)
      previous = now
      if (timeline.current.time < timeline.current.end) frame = requestAnimationFrame(step)
      else setPlaying(false)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [playing, motion, duration, rate])

  function replay() {
    const surface = stage.current
    if (!surface) return
    // Recalculate the same CSS animations on the current DOM without clearing form or filter state.
    surface.dataset.ecMotion = 'reduced'
    surface.getBoundingClientRect()
    surface.dataset.ecMotion = 'full'
    collect()
  }

  return (
    <>
      <section className="identity-motion-toolbar" aria-label="Movimento da pré-visualização">
        <div className="identity-motion-playback">
          <button
            type="button"
            onClick={() => {
              if (!motion) setMotion(true)
              else if (time >= duration) replay()
              else setPlaying((value) => !value)
            }}
          >
            {playing ? (
              <Pause size={15} aria-hidden="true" />
            ) : (
              <Play size={15} aria-hidden="true" />
            )}
            {!motion ? 'Ver animação' : playing ? 'Pausa' : 'Reproduzir'}
          </button>
          <button type="button" disabled={!motion} onClick={replay}>
            <RotateCcw size={15} aria-hidden="true" /> Repetir
          </button>
          <label className="identity-motion-slider">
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
            <output aria-hidden="true">{(time / 1000).toFixed(2).replace('.', ',')} s</output>
          </label>
          <label>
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
        <div className="identity-motion-options">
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
      </section>
      <div
        className="identity-motion-stage"
        ref={stage}
        data-ec-motion={motion ? 'full' : 'reduced'}
        data-ec-effects={effects ? 'on' : 'off'}
      >
        {children}
      </div>
    </>
  )
}
