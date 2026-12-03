import { expect, test } from '@playwright/test'

test('em movimento reduzido a transição partilhada pode ser reproduzida a pedido', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const start = document.startViewTransition.bind(document)
    document.startViewTransition = (update) => {
      const transition = start(update)
      void transition.ready.then(() => {
        const shared = document.getAnimations().filter((animation) => {
          const pseudo = (animation.effect as KeyframeEffect | null)?.pseudoElement
          return (
            pseudo === '::view-transition-group(entry-wordmark)' ||
            pseudo === '::view-transition-group(entry-portrait)'
          )
        })
        document.documentElement.dataset.entryTest = shared
          .map((animation) => animation.effect!.getTiming().duration)
          .join(',')
      })
      return transition
    }
  })
  await page.goto('/')
  const enter = page.getByRole('link', { name: 'Entrar', exact: true })
  await enter.click()
  await expect(page.getByRole('heading', { name: 'A vossa casa' })).toBeFocused()
  await expect(page.locator('html')).not.toHaveAttribute('data-entry-test', /.+/)
  await page.goBack()
  await page.getByRole('button', { name: 'Ver transição' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-entry-test', '430,430')
  await expect(page.getByRole('heading', { name: 'A vossa casa' })).toBeFocused()
  expect(await page.evaluate(() => localStorage.getItem('conta-a-dois:motion'))).toBe('reduced')
})

for (const status of ['ausente', 'interrompida', 'substituída na app móvel'] as const) {
  test('mantém retrato e logótipo quando a transição nativa está ' + status, async ({ page }) => {
    await page.addInitScript((platform) => {
      const mobileApp = platform === 'substituída na app móvel'
      if (mobileApp) Object.defineProperty(window, 'ContaADoisNative', { value: {} })
      Object.defineProperty(document, 'startViewTransition', {
        value:
          platform === 'ausente'
            ? undefined
            : (update: () => void) => {
                if (mobileApp) document.documentElement.dataset.entryUnexpectedNative = 'true'
                const updated = Promise.resolve().then(update)
                return {
                  updateCallbackDone: updated,
                  finished: updated,
                  ready: Promise.reject(new DOMException('Sem captura', 'InvalidStateError')),
                }
              },
      })
      const animate = HTMLElement.prototype.animate
      HTMLElement.prototype.animate = function (frames, options) {
        if (this.dataset.entryGhost) {
          const current = document.documentElement.dataset.entryTest ?? ''
          document.documentElement.dataset.entryTest = current + this.dataset.entryGhost + ' '
        }
        return animate.call(this, frames, options)
      }
    }, status)
    await page.goto('/?transicao=1')
    await page.getByRole('link', { name: 'Entrar', exact: true }).click()
    await expect(page.locator('html')).toHaveAttribute('data-entry-test', 'portrait wordmark ')
    await expect(page.locator('html')).not.toHaveAttribute('data-entry-unexpected-native', 'true')
    await expect(page.getByRole('heading', { name: 'A vossa casa' })).toBeFocused()
    await expect(page.locator('.entry-shared-motion')).toHaveCount(0)
    await page.goBack()
    await expect(page.getByRole('link', { name: 'Entrar', exact: true })).toBeVisible()
  })
}
