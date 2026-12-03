import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

const now = new Date(),
  month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
  date = `${month}-01`
async function nav(page: Page, label: string) {
  if (label === 'Definições') {
    await page.getByRole('button', { name: label, exact: true }).click()
    return
  }
  if ((page.viewportSize()?.width || 1440) <= 700)
    await page.getByRole('button', { name: 'Abrir menu', exact: true }).click()
  await page.locator('.sidebar').getByRole('button', { name: label, exact: true }).click()
}
async function form(page: Page, data: Record<string, string>) {
  for (const [name, value] of Object.entries(data)) {
    const field = page.getByRole('dialog').locator(`[name="${name}"]`)
    if ((await field.getAttribute('type')) === 'checkbox') await field.setChecked(value === 'true')
    else if ((await field.evaluate((el) => el.tagName)) === 'SELECT')
      await field.selectOption(value)
    else await field.fill(value)
  }
}
async function save(page: Page, label = 'Guardar') {
  await page.getByRole('dialog').getByRole('button', { name: label, exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}
async function create(page: Page) {
  await page.goto('/')
  await page.getByRole('link', { name: 'Entrar', exact: true }).click()
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await page.getByRole('button', { name: 'Criar a nossa casa', exact: true }).click()
  await form(page, {
    name: 'Casa de teste',
    a: 'Inês',
    b: 'João',
    month,
    openingA: '0',
    openingB: '0',
  })
  await save(page, 'Criar a nossa casa')
}
async function income(page: Page, who: string, amount: string) {
  await nav(page, 'Rendimentos')
  await page.getByRole('button', { name: 'Adicionar rendimento', exact: true }).first().click()
  await form(page, {
    description: `Ordenado ${who}`,
    person: who,
    amount,
    due: date,
    received: 'true',
    receivedDate: date,
    recurring: 'true',
  })
  await save(page)
}

test('percurso completo: casal → rendimentos → despesa → pagamentos → acerto → persistência', async ({
  page,
}, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await create(page)
  await income(page, 'a', '1800')
  await income(page, 'b', '1200')
  await nav(page, 'Contas a pagar')
  await page.getByRole('button', { name: 'Adicionar despesa', exact: true }).first().click()
  await form(page, { description: 'Renda de teste', amount: '1000', due: date, recurring: 'true' })
  await save(page)
  await expect(page.locator('.shares-cell')).toContainText('600,00 €')
  await expect(page.locator('.shares-cell')).toContainText('400,00 €')
  await page.getByRole('button', { name: 'Registar pagamento', exact: true }).click()
  await form(page, { person: 'a', amount: '800', date })
  await save(page)
  await expect(page.locator('.badge').filter({ hasText: 'Parcial' })).toBeVisible()
  await page.getByRole('button', { name: 'Registar pagamento', exact: true }).click()
  await form(page, { person: 'b', amount: '200', date })
  await save(page)
  await nav(page, 'Visão geral')
  await expect(page.getByTestId('forecast')).toHaveText('2.000,00 €')
  await expect(page.locator('.settlement')).toContainText('João deve 200,00 € a Inês')
  await page.getByRole('button', { name: 'Registar acerto', exact: true }).click()
  await form(page, { from: 'b', amount: '200', date })
  await save(page)
  await expect(page.locator('.settlement')).toContainText('As contas entre os dois estão certas.')
  await page.getByRole('button', { name: 'Inês', exact: true }).click()
  await expect(page.getByTestId('forecast')).toHaveText('1.200,00 €')
  await page.reload()
  await expect(page.getByTestId('forecast')).toHaveText('2.000,00 €')
  await expect(page.locator('.settlement')).toContainText('As contas entre os dois estão certas.')
  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('conta-a-dois:v1:real')!))
  expect(state.expenses.filter((e: { due: string }) => e.due.startsWith(month))).toHaveLength(1)
  expect(state.payments).toHaveLength(2)
  expect(state.transfers).toHaveLength(1)
  await page.getByRole('button', { name: 'Mês seguinte', exact: true }).click()
  await page.getByRole('button', { name: 'Mês anterior', exact: true }).click()
  await expect(page.getByTestId('forecast')).toHaveText('2.000,00 €')
  await page.screenshot({ path: `evidence/${testInfo.project.name}-main-flow.png`, fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect(errors).toEqual([])
})

test('cartões, poupança, obras, filtros, pagamentos corrigíveis e exportações', async ({
  page,
}, testInfo) => {
  await page.goto('/#app/demo')
  await expect(page.getByTestId('forecast')).toBeVisible()
  await nav(page, 'Contas a pagar')
  await page.getByRole('button', { name: 'Adicionar despesa', exact: true }).first().click()
  await form(page, {
    description: 'Conta adicional',
    amount: '12,34',
    due: date,
    scope: 'personal',
    owner: 'b',
  })
  await save(page)
  await page.getByRole('combobox', { name: 'Filtrar por pessoa', exact: true }).selectOption('b')
  await page
    .getByRole('combobox', { name: 'Filtrar por categoria', exact: true })
    .selectOption('Habitação')
  const row = page.getByRole('row').filter({ hasText: 'Conta adicional' })
  await expect(row).toBeVisible()
  await row.getByRole('button', { name: 'Registar pagamento', exact: true }).click()
  await form(page, { person: 'b', amount: '2,34', date })
  await save(page)
  await row.locator('.payment-detail-button').click()
  await page.getByRole('button', { name: 'Corrigir pagamento', exact: true }).click()
  await form(page, { amount: '3,34' })
  await save(page)
  await row.locator('.payment-detail-button').click()
  await page.getByRole('button', { name: 'Desfazer pagamento', exact: true }).click()
  await save(page, 'Remover registo')
  await expect(row).toContainText('0,00 € pagos')
  await nav(page, 'Cartões')
  await page.getByRole('button', { name: 'Adicionar compra', exact: true }).click()
  await form(page, {
    description: 'Compra em três partes',
    amount: '100,01',
    date,
    installments: '3',
  })
  await save(page)
  await expect(page.locator('.future-purchase-list')).toContainText('Compra em três partes')
  await page.screenshot({ path: `evidence/${testInfo.project.name}-cards.png`, fullPage: true })
  await nav(page, 'Poupança')
  await page.getByRole('button', { name: 'Registar contribuição', exact: true }).first().click()
  await form(page, { person: 'a', amount: '10', date })
  await save(page)
  await expect(page.locator('.goal-card-value')).toContainText('10,00 €')
  await page.getByRole('button', { name: 'Ajustar este mês', exact: true }).click()
  await form(page, { a: '20', b: '30' })
  await save(page)
  await expect(page.locator('.goal-plan')).toContainText('50,00 €')
  await nav(page, 'Obras e projetos')
  await page.getByRole('button', { name: 'Novo projeto', exact: true }).click()
  await form(page, { name: 'Pintar a sala', budget: '500' })
  await save(page)
  const project = page
    .locator('.panel')
    .filter({ has: page.getByRole('heading', { name: 'Pintar a sala', exact: true }) })
  await project.getByRole('button', { name: 'Adicionar despesa ao projeto', exact: true }).click()
  await form(page, { description: 'Tinta', amount: '60', due: date })
  await save(page)
  await expect(project).toContainText('Tinta')
  await nav(page, 'Fluxo de caixa')
  const csvPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar CSV', exact: true }).click()
  const csv = await csvPromise
  expect(csv.suggestedFilename()).toMatch(/\.csv$/)
  await nav(page, 'Definições')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar backup', exact: true }).click()
  const backup = await downloadPromise
  await page.locator('input[type=file]').setInputFiles((await backup.path())!)
  await expect(page.getByRole('dialog')).toContainText('Restaurar esta cópia?')
  await page.getByRole('button', { name: 'Substituir e restaurar', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('conta-a-dois:v1:real'))).toBeNull()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('landing: animação automática sem repetição e respeito pelo movimento reduzido', async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Dividam as despesas da casa' })).toBeVisible()
  const scene = page.getByRole('group', { name: 'Animação de exemplo de divisão' })
  const transfer = scene.locator('.transfer-slip')
  const animationCount = () => scene.evaluate((el) => el.getAnimations({ subtree: true }).length)
  await expect(transfer).toHaveCSS('opacity', '0')
  expect(await animationCount()).toBeGreaterThan(0)
  await expect(transfer).toHaveCSS('opacity', '1')
  await expect.poll(animationCount).toBe(0)
  await expect(page.getByRole('slider')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Repetir animação' })).toHaveCount(0)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.evaluate(() => localStorage.removeItem('conta-a-dois:motion'))
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
  await expect(transfer).toHaveCSS('opacity', '1')
  expect(await animationCount()).toBe(0)
  const rects = await page.evaluate(() => {
    const a = document.querySelector('.house-budget')!.getBoundingClientRect(),
      b = document.querySelector('.transfer-slip')!.getBoundingClientRect()
    return { houseBottom: a.bottom, transferTop: b.top }
  })
  expect(rects.transferTop).toBeGreaterThan(rects.houseBottom - 5)
  await page.screenshot({ path: `evidence/${testInfo.project.name}-landing.png`, fullPage: true })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await expect(page.getByRole('link', { name: 'Entrar', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Organizar a nossa casa' })).toHaveCount(0)
  await expect(transfer).toContainText('João → Vanessa')
  await expect(page.getByText('Dados fictícios', { exact: true })).toHaveCount(0)
})

test('entrada local permite criar e reabrir uma casa', async ({ page }) => {
  await page.goto('/')
  const enter = page.getByRole('link', { name: 'Entrar', exact: true })
  await enter.click()
  await expect(page).toHaveURL(/#login$/)
  await expect(page.getByRole('heading', { name: 'A vossa casa' })).toBeFocused()
  await page.getByRole('link', { name: 'Voltar ao início' }).click()
  await expect(enter).toBeVisible()

  await enter.click()
  await page.getByRole('button', { name: 'Entrar', exact: true }).press('Enter')
  const createHouse = page.getByRole('button', { name: 'Criar a nossa casa', exact: true })
  await expect(createHouse).toBeFocused()
  await expect(page.locator('.login-split')).toBeHidden()
  await createHouse.click()
  await form(page, {
    name: 'Casa de teste',
    a: 'Inês',
    b: 'João',
    month,
    openingA: '0',
    openingB: '0',
  })
  await save(page, 'Criar a nossa casa')
  await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible()

  await page.goto('/#login')
  await page.reload()
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page.getByText('Casa guardada', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('button', { name: 'Abrir a nossa casa', exact: true }).click()
  await expect(page).toHaveURL(/#app\/real$/)
  await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible()
})
