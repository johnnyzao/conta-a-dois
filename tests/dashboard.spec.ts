import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

async function openOverviewDetails(page: Page) {
  const details = page.getByRole('button', { name: 'Gráficos e calendário' })
  if (await details.isVisible()) await details.click()
}

test('gráficos reais, seleção por teclado e calendário sem alterar registos', async ({ page }) => {
  await page.goto('/#app/demo')
  await expect(page.getByTestId('forecast')).toBeVisible()
  await openOverviewDetails(page)
  const overview = page.locator('.espresso-dashboard')
  await expect(overview.locator('.overview-primary > :first-child')).toHaveAttribute(
    'aria-label',
    'Resumo financeiro',
  )
  await expect(overview.getByRole('heading', { name: 'Entradas e despesas' })).toBeVisible()
  const original = await page.evaluate(() => localStorage.getItem('conta-a-dois:v1:demo'))
  await page.getByRole('button', { name: 'Realizado', exact: true }).click()
  await expect(page.locator('.cash-panel').nth(1).locator('.chart-value>span').first()).toHaveText(
    '1.000,00 €',
  )
  const graph = page.getByRole('slider', { name: 'Rendimento acumulado: selecionar dia' })
  await graph.focus()
  await graph.press('Home')
  await expect(graph).toHaveAttribute('aria-valuenow', '1')
  await graph.press('ArrowRight')
  await expect(graph).toHaveAttribute('aria-valuenow', '2')
  await expect(page.locator('.trend-tooltip')).toBeVisible()
  await page.getByRole('button', { name: 'Previsto', exact: true }).click()
  await expect(page.locator('.cash-panel').nth(1).locator('.chart-value>span').first()).toHaveText(
    '1.581,80 €',
  )
  await page.getByRole('button', { name: 'Todas as contas', exact: true }).click()
  await expect(page.locator('.calendar-payment.cleared')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Só pendentes', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: 'Só pendentes', exact: true }).click()
  await expect(page.locator('.calendar-payment.cleared')).toHaveCount(1)
  await page.locator('.calendar-payment.cleared').click()
  await expect(page.getByRole('dialog')).toContainText('Renda da casa')
  await page.getByRole('button', { name: 'Fechar janela', exact: true }).click()
  expect(await page.evaluate(() => localStorage.getItem('conta-a-dois:v1:demo'))).toBe(original)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('contagem Espresso, replay sem limpar os filtros e movimento reduzido', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/#app/demo')
  await expect(page.locator('.cash-panel')).toHaveCount(2)
  await openOverviewDetails(page)
  const replay = page.getByRole('button', { name: 'Repetir animação de entrada', exact: true })
  const forecast = page.getByTestId('forecast')
  const visual = forecast.locator('[data-ec-count]')
  await expect(visual).toHaveAttribute('data-ec-display', '1.818,20 €')
  const profile = page.getByRole('button', { name: 'Abrir perfil', exact: true })
  await profile.click()
  const restarted = await replay.evaluate((button) => {
    const replayButton = button as HTMLButtonElement
    replayButton.click()
    return document
      .querySelector('[data-testid="forecast"] [data-ec-count]')
      ?.getAttribute('data-ec-display')
  })
  expect(restarted).toBe('0,00 €')
  const initial = await page.evaluate(() => ({
    animations: document.getAnimations().map((a) => ({
      target:
        (a.effect as KeyframeEffect)?.target instanceof Element
          ? ((a.effect as KeyframeEffect).target as Element).classList.value
          : '',
      name: a instanceof CSSAnimation ? a.animationName : undefined,
    })),
  }))
  expect(initial.animations.some((a) => a.target === 'trend-line')).toBe(true)
  expect(initial.animations.some((a) => a.name === 'ec-arrive')).toBe(true)
  expect(initial.animations.some((a) => a.name === 'ec-count')).toBe(true)
  await expect(forecast).toHaveText('1.818,20 €')
  await expect(visual).toHaveAttribute('data-ec-display', '1.818,20 €')
  await expect
    .poll(() =>
      page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length),
    )
    .toBe(0)
  await page.getByRole('switch', { name: 'Só por pagar' }).check()
  await page.getByRole('button', { name: 'Realizado', exact: true }).click()
  await profile.click()
  await replay.click()
  await expect(page.getByRole('switch', { name: 'Só por pagar' })).toBeChecked()
  await expect(page.getByRole('button', { name: 'Realizado', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect
    .poll(() =>
      page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length),
    )
    .toBeGreaterThan(0)
  await profile.click()
  await page.getByRole('button', { name: 'Reduzir movimento', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
  await expect(replay).toBeDisabled()
  await expect(forecast).toHaveText('1.818,20 €')
  await expect(visual).toHaveCSS('visibility', 'hidden')
  expect(
    await page.evaluate(
      () =>
        document
          .querySelector('.financial-dashboard')
          ?.getAnimations({ subtree: true })
          .filter((a) => a.playState === 'running').length,
    ),
  ).toBe(0)
})
