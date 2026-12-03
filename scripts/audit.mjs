import { chromium } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { mkdir, writeFile } from 'node:fs/promises'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  reducedMotion: 'reduce',
})
const page = await context.newPage()
const report = {}
for (const [name, label] of [
  ['landing', null],
  ['overview', null],
  ['bills', 'Contas a pagar'],
  ['income', 'Rendimentos'],
  ['cards', 'Cartões'],
  ['home', 'A nossa casa'],
  ['savings', 'Poupança'],
  ['projects', 'Obras e projetos'],
  ['history', 'Fluxo de caixa'],
  ['settings', 'Definições'],
  ['modal', 'modal'],
]) {
  if (name === 'landing' || name === 'overview')
    await page.goto(`http://127.0.0.1:5178${name === 'landing' ? '/' : '/#app/demo'}`)
  else if (label === 'modal')
    await page.getByRole('button', { name: 'Editar a nossa casa', exact: true }).click()
  else await page.locator('.sidebar').getByRole('button', { name: label, exact: true }).click()
  await page.waitForLoadState('networkidle')
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  report[name] = r.violations
  console.log(
    name,
    JSON.stringify(
      r.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.length,
        examples: v.nodes.slice(0, 5).map((n) => ({ target: n.target, summary: n.failureSummary })),
      })),
    ),
  )
}
await mkdir('evidence', { recursive: true })
await writeFile('evidence/accessibility.json', JSON.stringify(report, null, 2))
await browser.close()
if (Object.values(report).some((violations) => violations.length)) process.exitCode = 1
