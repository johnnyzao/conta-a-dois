const duration = 430
const easing = 'cubic-bezier(.22,.73,.27,1)'
const shared = ['portrait', 'wordmark'] as const

function visibleShared(name: (typeof shared)[number]) {
  return Array.from(
    document.querySelectorAll<HTMLElement>('[data-entry-shared="' + name + '"]'),
  ).find((element) => element.getClientRects().length > 0)
}

function capture(element: HTMLElement) {
  const bounds = element.getBoundingClientRect()
  const style = getComputedStyle(element)
  const ghost = element.cloneNode(true) as HTMLElement
  const properties = [
    'background',
    'border',
    'border-radius',
    'box-shadow',
    'box-sizing',
    'color',
    'font',
    'letter-spacing',
    'mask-image',
    'mask-composite',
    'object-fit',
    'object-position',
    'object-view-box',
    '--mark-accent',
  ]
  for (const property of properties) {
    ghost.style.setProperty(property, style.getPropertyValue(property))
  }
  Object.assign(ghost.style, {
    position: 'absolute',
    inset: '0',
    width: '100%',
    height: '100%',
    margin: '0',
    transform: 'none',
  })
  return { bounds, ghost }
}

export function captureEntry() {
  const items = shared.map((name) => {
    const element = visibleShared(name)
    return { name, frame: element ? capture(element) : null }
  })
  const landing = document.querySelector<HTMLElement>('.editorial-landing')
  const stage = landing?.cloneNode(true) as HTMLElement | undefined
  if (landing && stage) {
    const elements = Array.from(landing.querySelectorAll('*'))
    const copies = stage.querySelectorAll<HTMLElement>('*')
    for (const animation of landing.getAnimations({ subtree: true })) {
      const target = (animation.effect as KeyframeEffect | null)?.target
      if (!target) continue
      const copy = copies[elements.indexOf(target)]
      if (!copy) continue
      const style = getComputedStyle(target)
      copy.style.opacity = style.opacity
      copy.style.transform = style.transform
    }
    stage.style.transform = 'translateY(' + -window.scrollY + 'px)'
    for (const item of stage.querySelectorAll<HTMLElement>('[data-entry-shared]')) {
      item.style.visibility = 'hidden'
    }
  }
  return { items, stage }
}

export async function playEntry(from: ReturnType<typeof captureEntry>) {
  const arrival = document.querySelector<HTMLElement>('.editorial-auth')
  if (!arrival) return
  const overlay = document.createElement('div')
  overlay.className = 'editorial entry-shared-motion'
  overlay.setAttribute('aria-hidden', 'true')
  overlay.inert = true
  const animations: Animation[] = []
  const restoreVisibility: (() => void)[] = []
  const cancel = () => animations.forEach((animation) => animation.cancel())
  const destinations = from.items.map((item) => ({ ...item, target: visibleShared(item.name) }))
  window.addEventListener('hashchange', cancel)
  try {
    document.body.append(overlay)
    if (from.stage) {
      const outgoing = document.createElement('div')
      outgoing.className = 'entry-outgoing'
      outgoing.append(from.stage)
      overlay.append(outgoing)
      animations.push(
        outgoing.animate(
          [
            { opacity: 1, transform: 'none' },
            { opacity: 0, transform: 'translateY(-7px)' },
          ],
          { duration: 300, easing: 'ease-out', fill: 'both' },
        ),
      )
    }
    for (const { name, frame, target } of destinations) {
      if (!target || !frame) continue
      const end = capture(target)
      const start = frame.bounds
      const finish = end.bounds
      if (!start.width || !start.height || !finish.width || !finish.height) continue

      const item = document.createElement('div')
      item.dataset.entryGhost = name
      Object.assign(item.style, {
        width: finish.width + 'px',
        height: finish.height + 'px',
      })
      item.append(frame.ghost, end.ghost)
      overlay.append(item)
      const original = target.style.visibility
      target.style.visibility = 'hidden'
      restoreVisibility.push(() => (target.style.visibility = original))

      const options = { duration, easing, fill: 'both' as const }
      animations.push(
        item.animate(
          [
            {
              transform:
                'translate(' +
                start.x +
                'px,' +
                start.y +
                'px) scale(' +
                start.width / finish.width +
                ',' +
                start.height / finish.height +
                ')',
            },
            { transform: 'translate(' + finish.x + 'px,' + finish.y + 'px)' },
          ],
          options,
        ),
        frame.ghost.animate([{ opacity: 1 }, { opacity: 0 }], options),
        end.ghost.animate([{ opacity: 0 }, { opacity: 1 }], options),
      )
    }
    const content = arrival.querySelector('.login-content')
    if (content) {
      animations.push(
        content.animate(
          [
            { opacity: 0, transform: 'translateY(11px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 410, easing, fill: 'both' },
        ),
      )
    }
    await Promise.allSettled(animations.map((animation) => animation.finished))
  } finally {
    window.removeEventListener('hashchange', cancel)
    cancel()
    restoreVisibility.forEach((restore) => restore())
    overlay.remove()
  }
}
