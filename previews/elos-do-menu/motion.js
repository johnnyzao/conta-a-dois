'use strict'

const studies = [
  {
    id: 'mola',
    name: 'Mola',
    description:
      'Os elos comprimem-se, saltam para os lados e fazem um pequeno ressalto antes de assentar.',
    duration: 440,
    release: 0.24,
    thumbnail: 0.46,
    squeeze: 0.09,
    particles: 5,
    frames: [
      [
        [0.52, -14, -1, -12, 1.07, 0.95, 'out'],
        [0.75, -10, 0.5, -4],
        [1, -11, 0, -6],
      ],
      [
        [0.52, 14, 1, 12, 1.07, 0.95, 'out'],
        [0.75, 10, -0.5, 4],
        [1, 11, 0, 6],
      ],
    ],
  },
  {
    id: 'dobradica',
    name: 'Dobradiça',
    description:
      'O elo champanhe roda à volta da união, como um fecho que abre. O elo marfim quase fica no lugar.',
    duration: 490,
    release: 0.19,
    thumbnail: 0.57,
    squeeze: 0.027,
    particles: 3,
    pivots: [
      [24, 29],
      [25, 29],
    ],
    frames: [
      [
        [0.47, -2, -2, -7, 1, 1, 'out'],
        [1, -3, -2, -5],
      ],
      [
        [0.45, 5, 2, 31, 1, 1, 'out'],
        [0.72, 25, 4, 61],
        [1, 23, 5, 52],
      ],
    ],
  },
  {
    id: 'iman',
    name: 'Íman',
    description:
      'Uma linha de luz estica na separação. No regresso, os elos atraem-se e o brilho fecha no ponto de contacto.',
    duration: 520,
    release: 0.32,
    thumbnail: 0.51,
    squeeze: 0.042,
    particles: 4,
    frames: [
      [
        [0.5, -7, 0, -2, 1.09, 0.97, 'in'],
        [0.67, -14, -1, -6, 1, 1, 'out'],
        [1, -12, 0, -4],
      ],
      [
        [0.5, 7, 0, 2, 1.09, 0.97, 'in'],
        [0.67, 14, 1, 6, 1, 1, 'out'],
        [1, 12, 0, 4],
      ],
    ],
  },
  {
    id: 'reflexo',
    name: 'Reflexo diagonal',
    description:
      'Os elos deslizam em direções opostas e um reflexo curto percorre os dois contornos.',
    duration: 560,
    release: 0.18,
    thumbnail: 0.58,
    squeeze: 0.017,
    particles: 0,
    frames: [
      [
        [0.63, -12.5, -10, -12, 1, 1, 'out'],
        [1, -11, -10, -10],
      ],
      [
        [0.7, 12.5, 10, 12, 1, 1, 'out'],
        [1, 11, 10, 10],
      ],
    ],
  },
  {
    id: 'onda',
    name: 'Onda',
    description:
      'O toque lança uma onda curta a partir da união. O elo marfim parte primeiro e o champanhe segue-o.',
    duration: 610,
    release: 0.24,
    thumbnail: 0.48,
    squeeze: 0.051,
    particles: 7,
    frames: [
      [
        [0.46, -13, -3, -13, 1.05, 0.96, 'out'],
        [0.73, -10, -0.5, -4],
        [1, -11, -1, -6],
      ],
      [
        [0.32, 0, 0, 0],
        [0.68, 14, 3, 12, 1.04, 0.96, 'out'],
        [1, 11, 1, 6],
      ],
    ],
  },
]

const byId = (id) => document.getElementById(id)
const clamp = (value) => Math.max(0, Math.min(1, value))
const range = (time, start, end) => clamp((time - start) / (end - start))
const blend = (from, to, progress) => from + (to - from) * progress
const smooth = (progress) => progress * progress * (3 - 2 * progress)
const easing = {
  in: (progress) => progress ** 2,
  out: (progress) => 1 - (1 - progress) ** 3,
  smooth,
}
const neutralPose = [0, 0, 0, 1, 1]
const motionPreference = 'conta-a-dois:elos-do-menu:reduced'
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)')

function storedPreference() {
  try {
    const stored = localStorage.getItem(motionPreference)
    return stored === null ? null : stored === 'true'
  } catch {
    return null
  }
}

const state = {
  study: studies.find(({ id }) => id === 'onda'),
  action: 'expand',
  time: 0,
  speed: 1,
  reduced: storedPreference() ?? systemMotion.matches,
  playing: false,
}

const ui = {
  proposals: byId('proposals'),
  title: byId('selected-title'),
  description: byId('selected-description'),
  macro: byId('macro-mark'),
  buttonMark: byId('button-mark'),
  appFrame: byId('app-frame'),
  status: byId('stage-status'),
  toggle: byId('menu-toggle'),
  toggleLabel: byId('toggle-label'),
  play: byId('play'),
  replay: byId('replay'),
  speed: byId('speed'),
  timeline: byId('timeline'),
  timeOutput: byId('time-output'),
  releasePhase: byId('release-phase'),
  anticipation: byId('anticipation'),
  light: byId('light'),
  particles: byId('particles'),
  reduced: byId('reduced'),
}
const actionButtons = [...document.querySelectorAll('[data-action]')]
const phaseButtons = [...document.querySelectorAll('[data-phase]')]
const themeButtons = [...document.querySelectorAll('button[data-theme]')]

function mark(container) {
  container.innerHTML = `
    <svg class="links-symbol" viewBox="-12 -8 88 80" aria-hidden="true" focusable="false">
      <g class="energy" opacity="0">
        <circle class="fx-stroke wave" cx="32" cy="32" r="0" stroke-width="0.9" />
        <circle class="fx-stroke echo" cx="32" cy="32" r="0" stroke-width="0.65" />
        <path class="fx-stroke bridge" stroke-width="1.35" />
        <path class="fx-stroke fx-core ray" d="M32 25v14m-7-7h14m-10-3 6 6m0-6-6 6" stroke-width="1.15" />
      </g>
      <g class="mark-body">
        <g class="link-pose">
          <use class="link-shape ivory-link" href="#elo-marfim" />
          <use class="glint" href="#elo-marfim" opacity="0" />
        </g>
        <g class="link-pose">
          <use class="link-shape gold-link" href="#elo-champanhe" />
          <use class="glint" href="#elo-champanhe" opacity="0" />
        </g>
      </g>
      <g class="sparks" opacity="0">
        ${Array.from({ length: 7 }, () => '<line class="spark" />').join('')}
      </g>
    </svg>`
  const find = (name) => container.querySelector(`.${name}`)
  return {
    body: find('mark-body'),
    poses: [...container.querySelectorAll('.link-pose')],
    glints: [...container.querySelectorAll('.glint')],
    energy: find('energy'),
    wave: find('wave'),
    echo: find('echo'),
    bridge: find('bridge'),
    ray: find('ray'),
    sparks: find('sparks'),
    particles: [...container.querySelectorAll('.spark')],
  }
}

function pose(study, side, progress) {
  if (progress <= study.release) return neutralPose
  let before = [study.release, ...neutralPose]
  for (const after of study.frames[side]) {
    if (progress <= after[0]) {
      const weight = (easing[after[6]] ?? smooth)(range(progress, before[0], after[0]))
      return neutralPose.map((fallback, index) =>
        blend(before[index + 1] ?? fallback, after[index + 1] ?? fallback, weight),
      )
    }
    before = after
  }
  return neutralPose.map((fallback, index) => before[index + 1] ?? fallback)
}

function geometry(study, action, time, effects) {
  const separation = action === 'expand' ? time : 1 - time
  const progress = effects.reduced ? Number(separation >= 0.5) : separation
  const release = effects.anticipation || effects.reduced ? study.release : 0
  const track =
    effects.anticipation || effects.reduced ? progress : blend(study.release, 1, progress)
  const anticipation =
    effects.anticipation && !effects.reduced
      ? Math.sin(Math.PI * range(progress, 0.018, study.release)) * study.squeeze
      : 0
  const rail = effects.reduced ? progress : smooth(range(progress, release, 0.83))
  return { anticipation, rail, poses: [pose(study, 0, track), pose(study, 1, track)] }
}

function contactTime(action, release) {
  return action === 'expand' ? release + 0.035 : Math.min(0.9, 1 - release)
}

function lightEffect(scene, study, action, time, release, frame, enabled) {
  const contact = contactTime(action, release)
  const life = action === 'expand' ? 0.48 : Math.min(0.24, 1 - contact)
  const progress = range(time, contact - 0.025, contact + life)
  const fade = progress > 0 && progress < 1 ? Math.sin(Math.PI * progress ** 0.54) : 0
  scene.energy.setAttribute('opacity', enabled ? fade : 0)
  scene.glints.forEach((glint, side) => {
    glint.setAttribute('opacity', enabled && study.id === 'reflexo' ? fade * 0.92 : 0)
    glint.setAttribute('stroke-dasharray', '18 100')
    glint.setAttribute('stroke-dashoffset', (side === 0 ? -1 : 1) * progress * 98)
  })

  const expanding = study.id === 'onda'
  scene.wave.setAttribute('opacity', expanding ? 0.85 : 0)
  scene.wave.setAttribute('r', blend(4, 33, easing.out(progress)))
  scene.echo.setAttribute('opacity', expanding ? 0.4 * progress : 0)
  scene.echo.setAttribute('r', blend(2, 25, easing.out(progress)))

  const magnetic = study.id === 'iman'
  const hinge = study.id === 'dobradica'
  const [left, right] = frame.poses
  scene.bridge.setAttribute('opacity', magnetic ? 0.95 : hinge ? 0.64 : 0)
  scene.bridge.setAttribute('stroke-dasharray', hinge ? '14 34' : 'none')
  scene.bridge.setAttribute('stroke-dashoffset', hinge ? -18 * progress : 0)
  scene.bridge.setAttribute(
    'd',
    magnetic
      ? `M${32 + left[0]} ${32 + left[1]} Q32 ${32 - 4 * Math.sin(progress * 21)} ${32 + right[0]} ${32 + right[1]}`
      : 'M32 16 Q62 12 60 43',
  )

  const hit = study.id === 'mola' || action === 'collapse'
  scene.ray.setAttribute('opacity', hit ? (1 - progress) ** 2 : 0)
  scene.ray.setAttribute(
    'transform',
    `translate(32 32) rotate(${19 + progress * 28}) scale(${blend(0.6, 2.1, progress)}) translate(-32 -32)`,
  )
}

function particlesEffect(scene, study, action, time, release, enabled) {
  if (!enabled || !study.particles) {
    scene.sparks.setAttribute('opacity', '0')
    return
  }
  scene.sparks.setAttribute('opacity', '1')
  const origin = contactTime(action, release) + (action === 'expand' ? -0.015 : 0.02)
  const lifetime = action === 'expand' ? 0.44 : 0.18
  scene.particles.forEach((particle, index) => {
    const start = origin + (index % 3) * 0.019
    const progress = range(time, start, start + lifetime)
    const spread = study.id === 'dobradica' ? 1.6 : Math.PI * 2
    const angle = -0.39 + (index * spread) / study.particles
    const direction = action === 'expand' ? 1 : -1
    const extent = (study.id === 'onda' ? 27 : 20) - (index % 3) * 3
    const radius = blend(4, extent, easing.out(progress))
    const x = 32 + radius * Math.cos(angle) * direction
    const y = 32 + radius * Math.sin(angle)
    const size = (1 - progress) * (index % 2 === 0 ? 3.3 : 1.6)
    const alive = index < study.particles && progress > 0 && progress < 1 && time < 1
    particle.setAttribute('opacity', alive ? (1 - progress) ** 1.5 * Math.min(1, progress * 10) : 0)
    particle.setAttribute('x1', x)
    particle.setAttribute('y1', y)
    particle.setAttribute('x2', x + size * Math.cos(angle) * direction)
    particle.setAttribute('y2', y + size * Math.sin(angle))
  })
}

function draw(scene, study, action, time, effects) {
  const frame = geometry(study, action, time, effects)
  const anticipation = frame.anticipation
  scene.body.setAttribute(
    'transform',
    `translate(32 32) scale(${1 - anticipation} ${1 + anticipation * 0.48}) translate(-32 -32)`,
  )
  frame.poses.forEach(([x, y, rotate, sx, sy], index) => {
    const [cx, cy] = study.pivots?.[index] ?? [32, 32]
    scene.poses[index].setAttribute(
      'transform',
      `translate(${x} ${y}) translate(${cx} ${cy}) rotate(${rotate}) scale(${sx} ${sy}) translate(${-cx} ${-cy})`,
    )
  })
  const release = effects.anticipation ? study.release : 0
  lightEffect(scene, study, action, time, release, frame, effects.light && !effects.reduced)
  particlesEffect(scene, study, action, time, release, effects.particles && !effects.reduced)
  return frame
}

const previews = studies.map((study) => {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'proposal'
  button.setAttribute('aria-controls', 'workbench')
  button.innerHTML = `
    <span class="proposal-art" aria-hidden="true"></span>
    <span class="proposal-copy"><strong>${study.name}</strong><small>${study.duration} ms</small></span>`
  ui.proposals.append(button)
  const scene = mark(button.querySelector('.proposal-art'))
  button.addEventListener('click', () => {
    state.study = study
    updateStudy()
    replay()
  })
  return { study, scene, button }
})
const macro = mark(ui.macro)
const context = mark(ui.buttonMark)

function readLayers() {
  return {
    anticipation: ui.anticipation.checked,
    light: ui.light.checked,
    particles: ui.particles.checked,
    reduced: state.reduced,
  }
}

function renderThumbnails() {
  const effects = readLayers()
  for (const { study, scene } of previews) {
    draw(scene, study, 'expand', study.thumbnail, effects)
  }
}

function phasePositions() {
  const release = ui.anticipation.checked ? state.study.release : 0
  return state.action === 'expand'
    ? { prepare: release * 0.72, release: release + 0.14, settle: 0.76, end: 1 }
    : { prepare: 0.12, release: contactTime(state.action, release) + 0.025, settle: 0.96, end: 1 }
}

function render() {
  const { study, action, time, playing } = state
  const progress = time / study.duration
  const effects = readLayers()
  const { rail } = draw(macro, study, action, progress, effects)
  draw(context, study, action, progress, effects)

  ui.appFrame.style.setProperty('--collapse-progress', 1 - rail)
  ui.appFrame.style.setProperty('--labels', smooth(range(rail, 0.19, 0.77)))
  const collapsed = playing ? action === 'collapse' : rail <= 0.5
  const label = collapsed ? 'Expandir menu' : 'Recolher menu'
  ui.toggle.setAttribute('aria-expanded', String(!collapsed))
  ui.toggle.setAttribute('aria-label', label)
  ui.toggleLabel.textContent = label
  ui.status.textContent =
    rail < 0.02
      ? 'Elos unidos'
      : rail > 0.98
        ? 'Elos separados'
        : action === 'expand'
          ? 'A separar os elos'
          : 'A encaixar os elos'
  ui.timeline.value = Math.round(time)
  ui.timeOutput.textContent = `${Math.round(time)} / ${study.duration} ms`
}

function updateStudy() {
  ui.title.textContent = state.study.name
  ui.description.textContent = state.study.description
  ui.timeline.max = state.study.duration
  for (const { study, button } of previews) {
    button.setAttribute('aria-pressed', String(study === state.study))
  }
  updateControls()
}

function updateControls() {
  for (const button of actionButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.action === state.action))
  }
  ui.releasePhase.textContent = state.action === 'expand' ? 'Separação' : 'Encaixe'
  ui.play.setAttribute('aria-label', state.playing ? 'Pausar animação' : 'Reproduzir animação')
  ui.play.title = ui.play.getAttribute('aria-label')
  ui.play.querySelector('use').setAttribute('href', state.playing ? '#icon-pause' : '#icon-play')
  ui.reduced.checked = state.reduced
  for (const layer of [ui.anticipation, ui.light, ui.particles]) layer.disabled = state.reduced
}

let raf = null
let previousTime = 0

function pause() {
  if (raf !== null) cancelAnimationFrame(raf)
  raf = null
  state.playing = false
  updateControls()
}

function tick(timestamp) {
  state.time = Math.min(state.study.duration, state.time + (timestamp - previousTime) * state.speed)
  previousTime = timestamp
  if (state.time === state.study.duration) pause()
  else raf = requestAnimationFrame(tick)
  render()
}

function play() {
  if (state.reduced) {
    state.time = state.study.duration
    render()
    return
  }
  state.playing = true
  previousTime = performance.now()
  updateControls()
  render()
  raf = requestAnimationFrame(tick)
}

function replay() {
  pause()
  state.time = 0
  play()
}

function seek(time) {
  pause()
  state.time = time
  render()
}

function selectAction(action, continueFromPose = false) {
  const interrupted = continueFromPose && state.time > 0 && state.time < state.study.duration
  const resumeTime = state.action === action ? state.time : state.study.duration - state.time
  pause()
  state.time = interrupted ? resumeTime : 0
  state.action = action
  updateControls()
  play()
}

for (const action of actionButtons) {
  action.addEventListener('click', () => selectAction(action.dataset.action))
}
for (const button of phaseButtons) {
  button.addEventListener('click', () =>
    seek(Math.round(phasePositions()[button.dataset.phase] * state.study.duration)),
  )
}
for (const button of themeButtons) {
  button.addEventListener('click', () => {
    document.documentElement.dataset.theme = button.dataset.theme
    for (const choice of themeButtons)
      choice.setAttribute('aria-pressed', String(choice === button))
  })
}

ui.toggle.addEventListener('click', () => {
  const action = ui.toggle.getAttribute('aria-expanded') === 'true' ? 'collapse' : 'expand'
  selectAction(action, true)
})
ui.play.addEventListener('click', () => {
  if (state.playing) {
    pause()
    render()
  } else if (state.time === state.study.duration) replay()
  else play()
})
ui.replay.addEventListener('click', replay)
ui.speed.addEventListener('change', () => {
  state.speed = Number(ui.speed.value)
})
ui.timeline.addEventListener('input', () => seek(Number(ui.timeline.value)))
for (const layer of [ui.anticipation, ui.light, ui.particles]) {
  layer.addEventListener('change', () => {
    renderThumbnails()
    render()
  })
}

function setReduced(reduced) {
  const wasPlaying = state.playing
  state.reduced = reduced
  if (reduced && wasPlaying) {
    pause()
    state.time = state.study.duration
  }
  updateControls()
  renderThumbnails()
  render()
}

ui.reduced.addEventListener('change', () => {
  try {
    localStorage.setItem(motionPreference, String(ui.reduced.checked))
  } catch {
    // The selected mode still applies when file storage is blocked.
  }
  setReduced(ui.reduced.checked)
})
systemMotion.addEventListener('change', (event) => {
  if (storedPreference() === null) setReduced(event.matches)
})

updateStudy()
renderThumbnails()
render()
