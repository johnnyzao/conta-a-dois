import { chromium } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
const output = process.argv[2] || 'evidence/refinement-after'
const mobile = process.argv.includes('--mobile')
const stress = process.argv.includes('--stress')
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('http://127.0.0.1:5178/')
  await page.waitForLoadState('networkidle')
  await page.screenshot({ path: `${output}/landing.png`, fullPage: true })
  await page.goto('http://127.0.0.1:5178/#app/demo')
  await page.getByTestId('forecast').waitFor()
  if (stress) {
    await page.evaluate(() => {
      const key = 'conta-a-dois:v1:demo',
        state = JSON.parse(localStorage.getItem(key))
      state.household.members = [
        'Ana ' + 'Fernandes'.repeat(10),
        'Miguel ' + 'Albuquerque'.repeat(9),
      ]
      state.cards[0].name = 'Cartão ' + 'Viagens'.repeat(15)
      state.incomes[0].amount = 10000000000
      state.incomes[0].description = 'Rendimento ' + 'mensal'.repeat(15)
      state.goals[0].name = 'Objetivo ' + 'Poupança'.repeat(12)
      state.projects[0].name = 'Obras ' + 'Cozinha'.repeat(15)
      localStorage.setItem(key, JSON.stringify(state))
    })
    await page.reload()
    await page.getByTestId('forecast').waitFor()
  }
  for (const [id, label] of [
    ['overview', null],
    ['incomes', 'Rendimentos'],
    ['bills', 'Contas a pagar'],
    ['cards', 'Cartões'],
    ['home', 'A nossa casa'],
    ['savings', 'Poupança'],
    ['projects', 'Obras e projetos'],
    ['history', 'Fluxo de caixa'],
    ['settings', 'Definições'],
  ]) {
    if (label) {
      if (mobile) await page.getByRole('button', { name: 'Abrir menu', exact: true }).click()
      await page.locator('.sidebar').getByRole('button', { name: label, exact: true }).click()
    }
    await page.screenshot({ path: `${output}/${id}.png`, fullPage: true })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
    if (overflow) errors.push(`${id}: overflow horizontal`)
  }
  await page.getByRole('button', { name: 'Editar a nossa casa', exact: true }).click()
  await page.screenshot({ path: `${output}/form.png`, fullPage: false })
  console.log(JSON.stringify({ output, mobile, stress, errors }))
  if (errors.length) process.exitCode = 1
} finally {
  await browser.close()
}
