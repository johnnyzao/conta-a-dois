import { money } from '../domain'

export function syncAmountCount(track: Animation) {
  if (!(track instanceof CSSAnimation) || track.animationName !== 'ec-count') return
  const effect = track.effect
  if (!(effect instanceof KeyframeEffect) || !(effect.target instanceof HTMLElement)) return
  const target = effect.target
  const progress = effect.getComputedTiming().progress ?? 1
  const cents = Number(target.dataset.ecCount)
  const remaining = 1 - progress
  const value = money(Math.round(cents * (1 - remaining * remaining)))
  if (target.dataset.ecDisplay !== value) target.dataset.ecDisplay = value
}
