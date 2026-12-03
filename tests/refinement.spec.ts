import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function nav(page: Page, name: string) {
  if (name === 'Definições') {
    await page.getByRole('button', { name, exact: true }).click()
    return
  }
  if ((page.viewportSize()?.width || 1440) <= 700)
    await page.getByRole('button', { name: 'Abrir menu', exact: true }).click()
  await page.locator('.sidebar').getByRole('button', { name, exact: true }).click()
}

test('a navegação adapta-se ao ecrã e o perfil reúne as ações da conta', async ({ page }) => {
  await page.goto('/#app/demo')
  const sidebar = page.locator('#workspace-menu')
  const label = sidebar.getByText('Visão geral', { exact: true })
  const mobile = page.getByRole('button', { name: 'Abrir menu', exact: true })
  const expand = sidebar.getByRole('button', { name: 'Expandir menu', exact: true })
  const collapse = sidebar.getByRole('button', { name: 'Recolher menu', exact: true })
  await expect(label).toBeHidden()
  await expect(page.locator('.workspace-topbar .workspace-rail-toggle')).toHaveCount(0)
  if ((page.viewportSize()?.width || 1440) <= 700) {
    await expect(expand).toBeHidden()
    await mobile.click()
    await expect(label).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(label).toBeHidden()
    await expect(mobile).toBeFocused()
  } else {
    await expect(mobile).toBeHidden()
    const alignment = () =>
      sidebar.evaluate((element) => ({
        background: getComputedStyle(element).backgroundColor,
        icons: Array.from(element.querySelectorAll('svg'), (icon) => {
          const { x, y } = icon.getBoundingClientRect()
          return { x, y }
        }),
      }))
    const compact = await alignment()
    await expect(sidebar).toHaveCSS('width', '73px')
    await expand.click()
    await expect(label).toBeVisible()
    await expect(sidebar).toHaveCSS('width', '195px')
    expect(await alignment()).toEqual(compact)
    await page.reload()
    await expect(collapse).toHaveAttribute('aria-expanded', 'true')
    await collapse.click()
    await expect(label).toBeHidden()
  }

  await page.getByRole('button', { name: 'Abrir perfil', exact: true }).click()
  const profile = page.locator('#workspace-profile')
  await expect(profile.getByRole('button', { name: 'Exportar backup', exact: true })).toBeVisible()
  await profile.getByRole('button', { name: 'Configurar agregado', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('atualizar a vista lê os dados guardados e mantém o mês e a pesquisa', async ({ page }) => {
  await page.goto('/#app/demo')
  const forecast = page.getByTestId('forecast')
  await expect(forecast).toHaveText('1.818,20 €')
  const month = page.getByRole('button', { name: /^Mês consultado/ })
  const selectedMonth = (await month.getAttribute('data-month'))!
  const search = page.getByRole('button', { name: 'Pesquisar', exact: true })
  await search.click()
  const query = page.getByRole('searchbox', { name: /^Pesquisar/ })
  await query.fill('Internet')
  await page.keyboard.press('Escape')
  await page.evaluate(() => {
    const key = 'conta-a-dois:v1:demo'
    const raw = localStorage.getItem(key)
    if (!raw) throw new Error('A demonstração ainda não foi guardada.')
    const state = JSON.parse(raw)
    state.household.opening[0] += 5000
    state.revision += 1
    localStorage.setItem(key, JSON.stringify(state))
  })
  await page.getByRole('button', { name: 'Atualizar vista', exact: true }).click()
  await expect(forecast).toHaveText('1.868,20 €')
  await expect(month).toHaveAttribute('data-month', selectedMonth)
  await search.click()
  await expect(query).toHaveValue('Internet')
})

test('o seletor de meses respeita os limites, funciona por teclado e mantém o foco', async ({
  page,
}) => {
  await page.goto('/#app/demo')
  const trigger = page.getByRole('button', { name: /^Mês consultado/ })
  const selected = (await trigger.getAttribute('data-month'))!
  await expect(page.getByRole('button', { name: 'Mês anterior', exact: true })).toBeDisabled()
  await trigger.press('ArrowDown')
  const picker = page.getByRole('dialog', { name: 'Escolher mês' })
  await expect(picker.locator('[aria-pressed="true"]')).toBeFocused()
  await expect(picker.getByRole('button', { name: 'Ano anterior' })).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(picker).toBeHidden()
  await expect(trigger).toBeFocused()

  await trigger.click()
  await picker.getByRole('button', { name: 'Ano seguinte' }).click()
  const nextYear = String(Number(selected.slice(0, 4)) + 1)
  await picker.getByRole('button', { name: 'janeiro de ' + nextYear }).click()
  await expect(trigger).toHaveAttribute('data-month', nextYear + '-01')
  await expect(trigger).toBeFocused()
  await expect(picker).toBeHidden()
})

test('o cartão escolhido na visão geral abre a fatura correspondente', async ({ page }) => {
  await page.goto('/#app/demo')
  await nav(page, 'Cartões')
  await page.getByRole('button', { name: 'Adicionar cartão', exact: true }).first().click()
  const form = page.getByRole('dialog')
  await form.locator('[name=name]').fill('Cartão de viagem')
  await form.locator('[name=limit]').fill('750')
  await form.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(form).toHaveCount(0)
  await expect(page.locator('.cards-layout').locator('.badge')).toHaveText('Sem compras')
  await nav(page, 'Visão geral')
  const selector = page.getByRole('combobox', { name: 'Cartão na visão geral' })
  await selector.selectOption({ label: 'Cartão de viagem' })
  await page.getByRole('button', { name: 'Ver fatura de Cartão de viagem', exact: true }).click()
  await expect(page.locator('.card-tabs>button.active')).toContainText('Cartão de viagem')
  await expect(page.locator('.cards-layout .bank-card-name')).toHaveText('Cartão de viagem')
})

test('pesquisa nas áreas da casa e poupança, e perspetiva individual dos rendimentos', async ({
  page,
}) => {
  await page.goto('/#app/demo')
  await nav(page, 'A nossa casa')
  await page.getByRole('button', { name: 'Pesquisar', exact: true }).click()
  const search = page.getByRole('searchbox', { name: /^Pesquisar/ })
  await search.fill('Internet')
  await expect(page.locator('.home-bill-row')).toHaveCount(1)
  await expect(page.locator('.home-big-value')).toContainText('1.136,80 €')
  await page.getByRole('button', { name: 'Limpar pesquisa', exact: true }).click()
  await expect(page.locator('.home-bill-row')).toHaveCount(4)
  await nav(page, 'Poupança')
  await page.getByRole('button', { name: 'Pesquisar', exact: true }).click()
  await search.fill('inexistente')
  await expect(page.locator('.goals-grid>.panel')).toHaveCount(0)
  await page.getByRole('button', { name: 'Limpar pesquisa', exact: true }).click()
  await expect(page.locator('.goals-grid>.panel')).toHaveCount(1)
  await nav(page, 'Rendimentos')
  await page.getByRole('button', { name: 'Vanessa', exact: true }).click()
  await expect(page.locator('.member-heading')).toHaveCount(1)
  await expect(page.locator('.member-heading')).toContainText('1.800,00 €')
  await nav(page, 'Definições')
  await expect(search).toHaveCount(0)
})

test('filtros sincronizam gráfico, totais, lista e CSV do fluxo de caixa', async ({ page }) => {
  await page.goto('/#app/demo')
  await nav(page, 'Fluxo de caixa')
  await expect(
    page.getByRole('img', { name: 'Variação líquida na seleção: 1.118,20 €', exact: true }),
  ).toBeVisible()
  await page
    .getByRole('combobox', { name: 'Estado do movimento', exact: true })
    .selectOption('realized')
  await expect(
    page.getByRole('img', { name: 'Variação líquida na seleção: 2.000,00 €', exact: true }),
  ).toBeVisible()
  await expect(page.locator('.flow-totals')).toContainText('2.000,00 €')
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar CSV', exact: true }).click()
  const download = await pending
  const csv = await readFile((await download.path())!, 'utf8')
  expect(csv).toContain('Realizado')
  expect(csv).not.toContain('Previsto')
})
