import { expect, test } from '@playwright/test'
import { addExpense, currentMonth, emptyState, recordPayment } from '../src/domain'
import type { State } from '../src/domain'

test('revê movimentos e mantém um pagamento por movimento após reabrir a casa', async ({
  page,
}) => {
  const date = currentMonth() + '-01'
  const alreadyPaid = 'santander:' + 'a'.repeat(64)
  const newPayment = 'santander:' + 'b'.repeat(64)
  const state = emptyState(['Inês', 'João'])
  const internet = addExpense(state, {
    description: 'Internet',
    amount: 2000,
    due: date,
    category: 'Internet',
    scope: 'shared',
    owner: 'a',
    rule: state.household.rule,
    estimated: false,
  })
  recordPayment(state, internet.id, 'a', 2000, date)
  await page.addInitScript((value) => {
    const key = 'conta-a-dois:v1:real'
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value))
  }, state)
  await page.route('**/api/banking/status', (route) =>
    route.fulfill({
      json: { status: 'connected', accounts: [{ id: 'c'.repeat(64), label: 'Conta •••• 1234' }] },
    }),
  )
  await page.route('**/api/banking/movements?**', (route) =>
    route.fulfill({
      json: {
        movements: [
          { reference: alreadyPaid, description: 'Operadora', date, amount: 2000 },
          { reference: newPayment, description: 'Mercearia', date, amount: 2356 },
        ],
        skipped: 0,
      },
    }),
  )
  const read = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('conta-a-dois:v1:real')!) as State)

  await page.goto('/?santander=success#app/real')
  await expect(page.getByRole('heading', { name: 'Santander', exact: true })).toBeVisible()
  await expect(page).toHaveURL(/\/#app\/real$/)
  await page.getByRole('button', { name: 'Importar movimentos' }).click()
  await expect.poll(async () => (await read()).payments.length).toBe(1)

  const dialog = page.getByRole('dialog')
  await page
    .getByRole('row', { name: /Operadora/ })
    .getByRole('button')
    .click()
  await dialog.getByLabel('O que queres registar?').selectOption('payment')
  await dialog
    .getByRole('combobox', { name: 'Pagamento', exact: true })
    .selectOption({ label: 'Internet · Inês' })
  await dialog.getByRole('button', { name: 'Confirmar movimento' }).click()
  await expect(page.getByRole('row', { name: /Operadora/ })).toHaveCount(0)
  expect((await read()).payments).toEqual([
    expect.objectContaining({ bankReference: alreadyPaid, amount: 2000 }),
  ])

  await page
    .getByRole('row', { name: /Mercearia/ })
    .getByRole('button')
    .click()
  await dialog.getByLabel('O que queres registar?').selectOption('new')
  await dialog.getByLabel('Tipo de despesa').selectOption('shared')
  await dialog.getByLabel('Quem pagou?').selectOption('b')
  await dialog.getByRole('button', { name: 'Confirmar movimento' }).click()
  await expect(page.getByText('Sem movimentos novos para rever neste mês.')).toBeVisible()
  const saved = await read()
  expect(saved.expenses.map(({ description }) => description)).toEqual(['Internet', 'Mercearia'])
  expect(
    saved.payments.map(({ bankReference, person, amount }) => ({ bankReference, person, amount })),
  ).toEqual([
    { bankReference: alreadyPaid, person: 'a', amount: 2000 },
    { bankReference: newPayment, person: 'b', amount: 2356 },
  ])

  await page.reload()
  await page.getByRole('button', { name: 'Definições', exact: true }).click()
  await page.getByRole('button', { name: 'Importar movimentos' }).click()
  await expect(page.getByText('Sem movimentos novos para rever neste mês.')).toBeVisible()
  expect(await read()).toEqual(saved)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
