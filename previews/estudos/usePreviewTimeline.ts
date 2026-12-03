import { useEffect, useRef, useState } from 'react'

export function usePreviewTimeline(initialDuration: number) {
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(initialDuration)
  const frame = useRef(0)
  const speed = useRef(1)
  const timeline = useRef({ tracks: [] as Animation[], time: 0, duration: initialDuration })

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  function stop() {
    cancelAnimationFrame(frame.current)
    setPlaying(false)
  }

  function seek(value: number) {
    const track = timeline.current
    track.time = Math.min(track.duration, value)
    for (const animation of track.tracks) animation.currentTime = track.time
    setTime(Math.round(track.time))
  }

  function capture(tracks: Animation[]) {
    for (const animation of tracks) animation.pause()
    const length = Math.max(
      0,
      ...tracks.map((animation) => animation.effect!.getComputedTiming().endTime as number),
    )
    timeline.current = { tracks, time: 0, duration: length }
    setDuration(length)
    seek(0)
  }

  function clear() {
    stop()
    timeline.current.tracks = []
    setTime(0)
  }

  function play() {
    const track = timeline.current
    if (track.time === track.duration) seek(0)
    setPlaying(true)
    let previous: number | undefined
    function advance(now: number) {
      seek(track.time + (now - (previous ?? now)) * speed.current)
      previous = now
      if (track.time < track.duration) frame.current = requestAnimationFrame(advance)
      else setPlaying(false)
    }
    frame.current = requestAnimationFrame(advance)
  }

  return { playing, time, duration, speed, timeline, stop, seek, capture, play, clear }
}
