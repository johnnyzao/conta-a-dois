import { z } from 'zod'
import { bankReference } from './banking-contract'

export const persons = ['a', 'b'] as const
export type Person = (typeof persons)[number]
export type Perspective = Person | 'joint'
export type Pair = [number, number]
export const index = (p: Person) => (p === 'a' ? 0 : 1)
export const other = (p: Person): Person => (p === 'a' ? 'b' : 'a')
export const uid = () => crypto.randomUUID()
export const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const currentMonth = () => today().slice(0, 7)
export const addMonth = (month: string, n: number) => {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
export const dayIn = (month: string, day: number) => {
  const [y, m] = month.split('-').map(Number)
  return `${month}-${String(Math.min(day, new Date(y, m, 0).getDate())).padStart(2, '0')}`
}
export const endOf = (month: string) => dayIn(month, 31)
export const dateLabel = (date: string) => date.split('-').reverse().join('/')
export const monthLabel = (month: string, short = false) =>
  new Intl.DateTimeFormat('pt-PT', { month: short ? 'short' : 'long', year: 'numeric' }).format(
    new Date(`${month}-15T12:00:00`),
  )
export const money = (cents: number) =>
  `${cents < 0 ? '-' : ''}${String(Math.floor(Math.abs(cents) / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${String(Math.abs(cents) % 100).padStart(2, '0')} €`
export const moneyInput = (cents: number) => (cents / 100).toFixed(2).replace('.', ',')
export function parseMoney(raw: string, allowNegative = false): number {
  let value = raw.trim().replace(/[€\s]/g, '')
  if (/^-?\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(value)) value = value.replace(/\./g, '')
  if (!/^-?\d+([,.]\d{1,2})?$/.test(value))
    throw new Error('Indica um valor válido, com até duas casas decimais.')
  const negative = value.startsWith('-')
  value = value.replace('-', '')
  const [whole, part = ''] = value.split(/[,.]/)
  const cents = Number(BigInt(whole) * 100n + BigInt(part.padEnd(2, '0'))) * (negative ? -1 : 1)
  if (
    !Number.isSafeInteger(cents) ||
    Math.abs(cents) > 10_000_000_000 ||
    (!allowNegative && cents < 0)
  )
    throw new Error('O valor está fora do intervalo permitido.')
  return cents
}
export function allocate(total: number, weights: Pair): Pair {
  if (
    !Number.isSafeInteger(total) ||
    total < 0 ||
    weights.some((w) => !Number.isSafeInteger(w) || w < 0)
  )
    throw new Error('Divisão inválida.')
  const sum = BigInt(weights[0]) + BigInt(weights[1])
  if (!sum) return allocate(total, [1, 1])
  const parts = weights.map((w) => BigInt(total) * BigInt(w))
  const result = parts.map((p) => Number(p / sum)) as Pair
  if (result[0] + result[1] < total) result[parts[0] % sum >= parts[1] % sum ? 0 : 1]++
  return result
}

const cents = z.number().int().min(0).max(10_000_000_000)
const signed = z.number().int().min(-10_000_000_000).max(10_000_000_000)
const person = z.enum(persons)
const pair = z.tuple([cents, cents])
const month = z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/)
const date = z
  .string()
  .regex(/^20\d{2}-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/)
  .refine(
    (d) =>
      !Number.isNaN(Date.parse(d)) && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d,
    'Data inválida.',
  )
const text = z.string().trim().min(1).max(120)
const id = z.string().min(1).max(100)
export const ruleSchema = z
  .object({ kind: z.enum(['equal', 'income', 'percent', 'fixed']), a: cents })
  .refine((r) => r.kind !== 'percent' || r.a <= 10000, 'Percentagem inválida.')
export type Rule = z.infer<typeof ruleSchema>
export const ruleNames = {
  equal: '50 / 50',
  income: 'Proporcional ao rendimento',
  percent: 'Percentagem personalizada',
  fixed: 'Montantes fixos',
}
export const categories = [
  'Habitação',
  'Água',
  'Energia',
  'Internet',
  'Supermercado',
  'Transportes',
  'Saúde',
  'Lazer',
  'Subscrições',
  'Obras',
  'Outros',
]
const incomeSchema = z.object({
  id,
  person,
  description: text,
  amount: cents.positive(),
  due: date,
  receivedDate: date.optional(),
  estimated: z.boolean(),
  seriesId: id.optional(),
  voided: z.boolean().optional(),
})
const expenseSchema = z.object({
  id,
  description: text,
  amount: cents.positive(),
  due: date,
  category: text,
  scope: z.enum(['shared', 'personal']),
  owner: person,
  rule: ruleSchema,
  shares: pair,
  estimated: z.boolean(),
  seriesId: id.optional(),
  cardId: id.optional(),
  purchaseId: id.optional(),
  installment: z.string().optional(),
  projectId: id.optional(),
  voided: z.boolean().optional(),
})
const seriesSchema = z.object({
  id,
  type: z.enum(['income', 'expense']),
  start: month,
  end: month.optional(),
  day: z.number().int().min(1).max(31),
  frequency: z.literal('annual').optional(),
  income: incomeSchema.optional(),
  expense: expenseSchema.optional(),
})
const paymentSchema = z.object({
  id,
  expenseId: id,
  person,
  amount: cents.positive(),
  date,
  groupId: id.optional(),
  bankReference: bankReference.optional(),
})
const transferSchema = z.object({ id, from: person, amount: cents.positive(), date })
const cardSchema = z.object({
  id,
  name: text,
  owner: z.enum(['a', 'b', 'shared']),
  limit: cents.positive(),
  closingDay: z.number().int().min(1).max(31),
  dueDay: z.number().int().min(1).max(31),
})
const goalSchema = z.object({
  id,
  name: text,
  target: cents.positive(),
  monthly: cents,
  owner: z.enum(['a', 'b', 'shared']),
  start: month,
})
const planSchema = z.object({ id, goalId: id, month, shares: pair })
const contributionSchema = z.object({ id, goalId: id, person, amount: cents.positive(), date })
const projectSchema = z.object({ id, name: text, budget: cents.positive() })
export const stateSchema = z.object({
  version: z.literal(1),
  revision: z.number().int().min(0),
  startMonth: month,
  generated: z.array(month).max(240),
  household: z.object({
    name: text,
    members: z.tuple([text, text]),
    rule: ruleSchema,
    homeTarget: z.number().int().min(1).max(100),
    opening: z.tuple([signed, signed]),
  }),
  incomes: z.array(incomeSchema).max(20000),
  expenses: z.array(expenseSchema).max(20000),
  series: z.array(seriesSchema).max(2000),
  payments: z.array(paymentSchema).max(50000),
  transfers: z.array(transferSchema).max(20000),
  cards: z.array(cardSchema).max(100),
  goals: z.array(goalSchema).max(100),
  plans: z.array(planSchema).max(24000),
  contributions: z.array(contributionSchema).max(20000),
  projects: z.array(projectSchema).max(100),
})
export type State = z.infer<typeof stateSchema>
export type Income = State['incomes'][number]
export type Expense = State['expenses'][number]
export type Card = State['cards'][number]
export type Goal = State['goals'][number]
export function validateState(input: unknown): State {
  const parsed = stateSchema.safeParse(input)
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path.at(-1)
    const message =
      field === 'amount' || field === 'limit' || field === 'target' || field === 'budget'
        ? 'O montante tem de ser maior que zero e respeitar o limite de 100 milhões de euros.'
        : field === 'due' || field === 'date' || field === 'receivedDate'
          ? 'Indica uma data válida.'
          : 'Revê os campos: nomes e descrições são obrigatórios e os valores têm de ser válidos.'
    throw new Error(message)
  }
  const s = parsed.data
  const expenseIds = new Set(s.expenses.map((e) => e.id)),
    goalIds = new Set(s.goals.map((g) => g.id)),
    cardIds = new Set(s.cards.map((card) => card.id)),
    projectIds = new Set(s.projects.map((project) => project.id)),
    payments = paidByExpense(s)
  for (const records of [
    s.incomes,
    s.expenses,
    s.series,
    s.payments,
    s.transfers,
    s.cards,
    s.goals,
    s.plans,
    s.contributions,
    s.projects,
  ]) {
    if (new Set(records.map((x) => x.id)).size !== records.length)
      throw new Error('O ficheiro contém registos duplicados.')
  }
  if (new Set(s.generated).size !== s.generated.length) throw new Error('Meses duplicados.')
  for (const e of s.expenses) {
    if (
      e.shares[0] + e.shares[1] !== e.amount ||
      (e.scope === 'personal' && e.shares[index(e.owner)] !== e.amount)
    )
      throw new Error('Responsabilidades inconsistentes.')
    if (e.cardId && !cardIds.has(e.cardId)) throw new Error('Cartão em falta.')
    if (e.projectId && !projectIds.has(e.projectId)) throw new Error('Projeto em falta.')
    const paidAmount = payments.get(e.id) ?? 0
    if (paidAmount > e.amount || (e.voided && paidAmount))
      throw new Error('Pagamento incompatível com a despesa.')
  }
  for (const p of s.payments)
    if (!expenseIds.has(p.expenseId)) throw new Error('Pagamento sem despesa.')
  const bankReferences = s.payments.flatMap((p) => (p.bankReference ? [p.bankReference] : []))
  if (new Set(bankReferences).size !== bankReferences.length)
    throw new Error('O ficheiro contém movimentos bancários duplicados.')
  for (const p of [...s.plans, ...s.contributions])
    if (!goalIds.has(p.goalId)) throw new Error('Objetivo em falta.')
  const occurrences = [...s.incomes, ...s.expenses]
    .filter((e) => e.seriesId)
    .map((e) => `${e.seriesId}:${e.due.slice(0, 7)}`)
  if (new Set(occurrences).size !== occurrences.length)
    throw new Error('Ocorrências recorrentes duplicadas.')
  const planKeys = s.plans.map((p) => `${p.goalId}:${p.month}`)
  if (new Set(planKeys).size !== planKeys.length) throw new Error('Planos duplicados.')
  for (const series of s.series)
    if (
      (series.type === 'income' && !series.income) ||
      (series.type === 'expense' && !series.expense)
    )
      throw new Error('Série incompleta.')
  return s
}
export function emptyState(
  names: [string, string] = ['Pessoa A', 'Pessoa B'],
  start = currentMonth(),
): State {
  return {
    version: 1,
    revision: 0,
    startMonth: start,
    generated: [start],
    household: {
      name: 'A nossa casa',
      members: names,
      rule: { kind: 'income', a: 50 },
      homeTarget: 30,
      opening: [0, 0],
    },
    incomes: [],
    expenses: [],
    series: [],
    payments: [],
    transfers: [],
    cards: [],
    goals: [],
    plans: [],
    contributions: [],
    projects: [],
  }
}
export const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
export const activeExpenses = (s: State) => s.expenses.filter((e) => !e.voided)
export const activeIncomes = (s: State) => s.incomes.filter((i) => !i.voided)
export const monthlyIncomes = (s: State, month: string): Pair =>
  persons.map((p) =>
    sum(
      activeIncomes(s)
        .filter((i) => i.person === p && i.due.startsWith(month))
        .map((i) => i.amount),
    ),
  ) as Pair
export function sharesFor(
  s: State,
  amount: number,
  month: string,
  scope: 'shared' | 'personal',
  owner: Person,
  rule: Rule,
): Pair {
  if (scope === 'personal') return owner === 'a' ? [amount, 0] : [0, amount]
  if (rule.kind === 'fixed') {
    if (rule.a > amount) throw new Error('O montante da primeira pessoa não pode exceder o total.')
    return [rule.a, amount - rule.a]
  }
  if (rule.kind === 'percent') {
    if (rule.a > 10000) throw new Error('A percentagem deve estar entre 0 e 100.')
    return allocate(amount, [rule.a, 10000 - rule.a])
  }
  return allocate(amount, rule.kind === 'income' ? monthlyIncomes(s, month) : [1, 1])
}
export function addIncome(
  s: State,
  input: Omit<Income, 'id'>,
  recurring: boolean | 'annual' = false,
): Income {
  const item: Income = { ...input, id: uid() }
  if (recurring) {
    item.seriesId = uid()
    s.series.push({
      id: item.seriesId,
      type: 'income',
      start: item.due.slice(0, 7),
      day: Number(item.due.slice(8)),
      frequency: recurring === 'annual' ? 'annual' : undefined,
      income: { ...item, receivedDate: undefined },
    })
  }
  s.incomes.push(item)
  return item
}
export function addExpense(
  s: State,
  input: Omit<Expense, 'id' | 'shares'>,
  recurring: boolean | 'annual' = false,
): Expense {
  const item: Expense = {
    ...input,
    id: uid(),
    shares: sharesFor(s, input.amount, input.due.slice(0, 7), input.scope, input.owner, input.rule),
  }
  if (recurring) {
    item.seriesId = uid()
    s.series.push({
      id: item.seriesId,
      type: 'expense',
      start: item.due.slice(0, 7),
      day: Number(item.due.slice(8)),
      frequency: recurring === 'annual' ? 'annual' : undefined,
      expense: { ...item },
    })
  }
  s.expenses.push(item)
  return item
}
export function ensureMonth(s: State, selected: string): State {
  if (selected < s.startMonth) return s
  const occurrences = (records: Array<Income | Expense>) =>
    new Set(
      records.flatMap((record) =>
        record.seriesId ? [`${record.seriesId}:${record.due.slice(0, 7)}`] : [],
      ),
    )
  const incomePeriods = occurrences(s.incomes)
  const expensePeriods = occurrences(s.expenses)
  const savingPeriods = new Set(s.plans.map((plan) => `${plan.goalId}:${plan.month}`))
  const generated = new Set(s.generated)
  let m = s.startMonth
  for (let n = 0; m <= selected && n < 120; n++, m = addMonth(m, 1)) {
    const dueSeries = s.series.filter(
      (series) =>
        series.start <= m &&
        (!series.end || series.end >= m) &&
        (series.frequency !== 'annual' || series.start.slice(5) === m.slice(5)),
    )
    // Missing occurrences can be filled after a new recurring item is created, without rewriting any snapshot.
    for (const series of dueSeries.filter((r) => r.type === 'income')) {
      const period = `${series.id}:${m}`
      if (!incomePeriods.has(period)) {
        s.incomes.push({
          ...series.income!,
          id: uid(),
          due: dayIn(m, series.day),
          receivedDate: undefined,
          seriesId: series.id,
        })
        incomePeriods.add(period)
      }
    }
    for (const series of dueSeries.filter((r) => r.type === 'expense')) {
      const period = `${series.id}:${m}`
      if (!expensePeriods.has(period)) {
        const e = series.expense!
        s.expenses.push({
          ...e,
          id: uid(),
          due: dayIn(m, series.day),
          shares: sharesFor(s, e.amount, m, e.scope, e.owner, e.rule),
          seriesId: series.id,
        })
        expensePeriods.add(period)
      }
    }
    for (const goal of s.goals.filter((g) => g.start <= m)) {
      const period = `${goal.id}:${m}`
      if (!savingPeriods.has(period)) {
        s.plans.push({
          id: uid(),
          goalId: goal.id,
          month: m,
          shares:
            goal.owner === 'shared'
              ? allocate(goal.monthly, [1, 1])
              : goal.owner === 'a'
                ? [goal.monthly, 0]
                : [0, goal.monthly],
        })
        savingPeriods.add(period)
      }
    }
    if (!generated.has(m)) s.generated.push(m)
  }
  return s
}
export function stopSeries(s: State, seriesId: string, lastMonth: string) {
  const series = s.series.find((r) => r.id === seriesId)
  if (!series) return
  series.end = lastMonth
  s.incomes
    .filter((i) => i.seriesId === seriesId && i.due.slice(0, 7) > lastMonth && !i.receivedDate)
    .forEach((i) => {
      i.voided = true
    })
  s.expenses
    .filter((e) => e.seriesId === seriesId && e.due.slice(0, 7) > lastMonth && !paid(s, e.id))
    .forEach((e) => {
      e.voided = true
    })
}
export function paid(s: State, expenseId: string, until = '9999-12-31') {
  return s.payments.reduce(
    (total, payment) =>
      payment.expenseId === expenseId && payment.date <= until ? total + payment.amount : total,
    0,
  )
}

export function paidByExpense(s: State, until = '9999-12-31'): Map<string, number> {
  const totals = new Map<string, number>()
  for (const payment of s.payments) {
    if (payment.date <= until)
      totals.set(payment.expenseId, (totals.get(payment.expenseId) ?? 0) + payment.amount)
  }
  return totals
}
export function paymentStatus(s: State, e: Expense, v = paid(s, e.id)) {
  return v === e.amount ? 'paid' : v ? 'partial' : 'pending'
}
export function recordPayment(
  s: State,
  expenseId: string,
  who: Person,
  amount: number,
  date: string,
  groupId?: string,
) {
  const e = s.expenses.find((e) => e.id === expenseId && !e.voided)
  if (!e || amount <= 0 || !Number.isSafeInteger(amount) || amount > e.amount - paid(s, e.id))
    throw new Error('O pagamento deve ser maior que zero e não pode exceder o valor em falta.')
  assertActualDate(s, date)
  const payment: State['payments'][number] = {
    id: uid(),
    expenseId,
    person: who,
    amount,
    date,
    groupId,
  }
  s.payments.push(payment)
  return payment
}
export function assertActualDate(s: State, date: string) {
  if (date > today()) throw new Error('Um movimento realizado não pode ter uma data futura.')
  if (date < `${s.startMonth}-01`)
    throw new Error(
      'O movimento é anterior ao início do agregado. Usa o saldo inicial para valores anteriores.',
    )
}
export function settlement(s: State, until = today()): Pair {
  const credit: Pair = [0, 0]
  for (const e of activeExpenses(s)) {
    const amountPaid = paid(s, e.id, until)
    const paidShares = allocate(amountPaid, e.shares)
    for (const p of s.payments.filter((p) => p.expenseId === e.id && p.date <= until))
      credit[index(p.person)] += p.amount
    credit[0] -= paidShares[0]
    credit[1] -= paidShares[1]
  }
  for (const t of s.transfers.filter((t) => t.date <= until)) {
    credit[index(t.from)] += t.amount
    credit[index(other(t.from))] -= t.amount
  }
  return credit
}
export function recordSettlement(s: State, from: Person, amount: number, date: string) {
  assertActualDate(s, date)
  if (amount <= 0 || amount > -settlement(s, date)[index(from)])
    throw new Error('O montante excede a dívida nessa data. Revê o acerto antes de transferir.')
  s.transfers.push({ id: uid(), from, amount, date })
}
export const valueFor = (pair: Pair, perspective: Perspective) =>
  perspective === 'joint' ? pair[0] + pair[1] : pair[index(perspective)]
export const expenseValue = (e: Expense, p: Perspective) =>
  p === 'joint' ? e.amount : e.shares[index(p)]
export function summarize(
  s: State,
  month: string,
  perspective: Perspective = 'joint',
  asOf = today(),
) {
  const monthEnd = endOf(month)
  const cutoff = asOf < monthEnd ? asOf : monthEnd
  const allExpenses = activeExpenses(s)
  const allIncomes = activeIncomes(s)
  const relevant = allExpenses.filter((e) => e.due.startsWith(month))
  const incomes = allIncomes.filter(
    (i) => i.due.startsWith(month) && (perspective === 'joint' || i.person === perspective),
  )
  const selected = (p: Person) => perspective === 'joint' || perspective === p
  const received = sum(
    allIncomes
      .filter((i) => i.receivedDate && i.receivedDate <= cutoff && selected(i.person))
      .map((i) => i.amount),
  )
  const cashPaid = sum(
    s.payments.filter((p) => p.date <= cutoff && selected(p.person)).map((p) => p.amount),
  )
  const saved = sum(
    s.contributions.filter((p) => p.date <= cutoff && selected(p.person)).map((p) => p.amount),
  )
  const transfers =
    perspective === 'joint'
      ? 0
      : sum(
          s.transfers
            .filter((t) => t.date <= cutoff)
            .map((t) => (t.from === perspective ? -t.amount : t.amount)),
        )
  const available =
    (month >= s.startMonth ? valueFor(s.household.opening, perspective) : 0) +
    received -
    cashPaid -
    saved +
    transfers
  const pendingIncome = sum(
    allIncomes
      .filter(
        (i) =>
          i.due <= monthEnd && (!i.receivedDate || i.receivedDate > cutoff) && selected(i.person),
      )
      .map((i) => i.amount),
  )
  const payments = paidByExpense(s, cutoff)
  const unpaid = sum(
    allExpenses
      .filter((e) => e.due <= monthEnd)
      .map((e) => remainingExpense(e, payments.get(e.id) ?? 0, perspective)),
  )
  const planned = sum(
    s.plans.filter((p) => p.month === month).map((p) => valueFor(p.shares, perspective)),
  )
  const contributions = savingsByPeriod(s, cutoff, perspective)
  const savingRemaining = sum(
    s.plans
      .filter((plan) => plan.month <= month)
      .map((plan) => remainingSavings(plan, contributions, perspective)),
  )
  const credit = perspective === 'joint' ? 0 : valueFor(settlement(s, cutoff), perspective)
  const income = sum(incomes.map((i) => i.amount)),
    shared = sum(
      relevant.filter((e) => e.scope === 'shared').map((e) => expenseValue(e, perspective)),
    ),
    personal = sum(
      relevant.filter((e) => e.scope === 'personal').map((e) => expenseValue(e, perspective)),
    )
  return {
    income,
    shared,
    personal,
    planned,
    available,
    forecast: available + pendingIncome - unpaid - savingRemaining + credit,
    credit,
    received: sum(
      incomes.filter((i) => i.receivedDate && i.receivedDate <= cutoff).map((i) => i.amount),
    ),
    estimated: sum(incomes.filter((i) => i.estimated).map((i) => i.amount)),
    pendingIncome,
    unpaid,
    savingRemaining,
    home: sum(
      relevant
        .filter((e) => ['Habitação', 'Água', 'Energia', 'Internet'].includes(e.category))
        .map((e) => expenseValue(e, perspective)),
    ),
    expenses: shared + personal,
  }
}
export function statementDate(card: Card, purchaseDate: string, installment = 0) {
  const month = purchaseDate.slice(0, 7)
  const closeMonth = purchaseDate <= dayIn(month, card.closingDay) ? month : addMonth(month, 1)
  const closeDate = dayIn(closeMonth, card.closingDay)
  const due = dayIn(closeMonth, card.dueDay)
  return dayIn(addMonth(closeMonth, (due > closeDate ? 0 : 1) + installment), card.dueDay)
}
export function cardUsed(s: State, cardId: string) {
  const payments = paidByExpense(s)
  return sum(
    activeExpenses(s)
      .filter((e) => e.cardId === cardId)
      .map((e) => e.amount - (payments.get(e.id) ?? 0)),
  )
}
export function addPurchase(
  s: State,
  cardId: string,
  description: string,
  total: number,
  purchaseDate: string,
  installments: number,
  category: string,
  scope: 'shared' | 'personal',
  owner: Person,
  rule: Rule,
) {
  const card = s.cards.find((c) => c.id === cardId)
  if (
    !card ||
    total <= 0 ||
    !Number.isSafeInteger(total) ||
    !Number.isInteger(installments) ||
    installments < 1 ||
    installments > 60 ||
    total < installments
  )
    throw new Error('Revê o cartão, o montante e o número de prestações (1 a 60).')
  if (total + cardUsed(s, cardId) > card.limit)
    throw new Error('A compra excede o limite disponível do cartão.')
  if (purchaseDate < `${s.startMonth}-01`)
    throw new Error('A compra é anterior ao início do agregado.')
  const purchaseId = uid(),
    base = Math.floor(total / installments),
    remainder = total % installments
  // A purchase captures the split once, using income in its purchase month. Future installments keep that rule snapshot.
  const totalShares = sharesFor(s, total, purchaseDate.slice(0, 7), scope, owner, rule)
  let allocatedA = 0,
    processed = 0
  for (let i = 0; i < installments; i++) {
    const amount = base + (i < remainder ? 1 : 0)
    processed += amount
    const cumulativeA = allocate(processed, totalShares)[0]
    const shares: Pair = [cumulativeA - allocatedA, amount - (cumulativeA - allocatedA)]
    allocatedA = cumulativeA
    s.expenses.push({
      id: uid(),
      description,
      amount,
      due: statementDate(card, purchaseDate, i),
      category,
      scope,
      owner,
      rule: { ...rule },
      shares,
      estimated: false,
      cardId,
      purchaseId,
      installment: `${i + 1}/${installments}`,
    })
  }
}
export function payStatement(
  s: State,
  cardId: string,
  month: string,
  who: Person,
  amount: number,
  date: string,
) {
  const expenses = activeExpenses(s)
    .filter((e) => e.cardId === cardId && e.due.startsWith(month))
    .sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id))
  const remaining = sum(expenses.map((e) => e.amount - paid(s, e.id)))
  if (amount <= 0 || amount > remaining)
    throw new Error('O pagamento excede o valor em falta na fatura.')
  const groupId = uid()
  let left = amount
  for (const e of expenses) {
    const part = Math.min(left, e.amount - paid(s, e.id))
    if (part) recordPayment(s, e.id, who, part, date, groupId)
    left -= part
  }
}
function remainingExpense(expense: Expense, paidAmount: number, perspective: Perspective) {
  if (perspective === 'joint') return expense.amount - paidAmount
  const applied = allocate(paidAmount, expense.shares)
  return expenseValue(expense, perspective) - valueFor(applied, perspective)
}

function savingsByPeriod(s: State, cutoff: string, perspective: Perspective) {
  const totals = new Map<string, number>()
  for (const item of s.contributions) {
    if (item.date > cutoff || (perspective !== 'joint' && item.person !== perspective)) continue
    const key = `${item.goalId}:${item.date.slice(0, 7)}`
    totals.set(key, (totals.get(key) ?? 0) + item.amount)
  }
  return totals
}

function remainingSavings(
  plan: State['plans'][number],
  contributions: Map<string, number>,
  perspective: Perspective,
) {
  const contributed = contributions.get(`${plan.goalId}:${plan.month}`) ?? 0
  return Math.max(0, valueFor(plan.shares, perspective) - contributed)
}

export type Flow = {
  id: string
  date: string
  description: string
  category: string
  person: Person | 'joint'
  amount: number
  state: 'realized' | 'expected'
  type: string
}
export function cashflow(s: State, month: string, perspective: Perspective): Flow[] {
  const monthEnd = endOf(month)
  const asOf = today()
  const cutoff = asOf < monthEnd ? asOf : monthEnd
  const expenseById = new Map(s.expenses.map((expense) => [expense.id, expense]))
  const paidAmounts = paidByExpense(s, cutoff)
  const flows: Flow[] = [],
    selected = (p: Person) => perspective === 'joint' || p === perspective
  for (const i of activeIncomes(s)) {
    if (!selected(i.person)) continue
    const received = !!i.receivedDate && i.receivedDate <= cutoff
    const date = received ? i.receivedDate! : i.due
    if (date.startsWith(month))
      flows.push({
        id: i.id,
        date,
        description: i.description,
        category: 'Rendimento',
        person: perspective === 'joint' ? 'joint' : i.person,
        amount: i.amount,
        state: received ? 'realized' : 'expected',
        type: 'Rendimento',
      })
  }
  for (const p of s.payments.filter(
    (p) => p.date.startsWith(month) && p.date <= cutoff && selected(p.person),
  )) {
    const e = expenseById.get(p.expenseId)!
    flows.push({
      id: p.id,
      date: p.date,
      description: e.description,
      category: e.category,
      person: perspective === 'joint' ? 'joint' : p.person,
      amount: -p.amount,
      state: 'realized',
      type: e.cardId ? 'Pagamento de cartão' : 'Pagamento',
    })
  }
  for (const e of activeExpenses(s).filter((e) => e.due.startsWith(month))) {
    const amount = remainingExpense(e, paidAmounts.get(e.id) ?? 0, perspective)
    if (amount)
      flows.push({
        id: e.id,
        date: e.due,
        description: e.description,
        category: e.category,
        person: perspective === 'joint' || e.scope === 'shared' ? 'joint' : e.owner,
        amount: -amount,
        state: 'expected',
        type: 'Por pagar',
      })
  }
  if (perspective !== 'joint') {
    for (const t of s.transfers.filter((t) => t.date.startsWith(month) && t.date <= cutoff))
      flows.push({
        id: t.id,
        date: t.date,
        description: `Acerto · ${s.household.members[index(t.from)]} → ${s.household.members[index(other(t.from))]} · ${money(t.amount)}`,
        category: 'Transferência interna',
        person: 'joint',
        amount: t.from === perspective ? -t.amount : t.amount,
        state: 'realized',
        type: 'Acerto',
      })
  }
  for (const c of s.contributions.filter(
    (c) => c.date.startsWith(month) && c.date <= cutoff && selected(c.person),
  ))
    flows.push({
      id: c.id,
      date: c.date,
      description: s.goals.find((g) => g.id === c.goalId)!.name,
      category: 'Poupança',
      person: perspective === 'joint' ? 'joint' : c.person,
      amount: -c.amount,
      state: 'realized',
      type: 'Contribuição',
    })
  const contributions = savingsByPeriod(s, cutoff, perspective)
  for (const p of s.plans.filter((p) => p.month === month)) {
    const amount = remainingSavings(p, contributions, perspective)
    if (amount)
      flows.push({
        id: p.id,
        date: monthEnd,
        description: s.goals.find((g) => g.id === p.goalId)!.name,
        category: 'Poupança',
        person: 'joint',
        amount: -amount,
        state: 'expected',
        type: 'Poupança planeada',
      })
  }
  return flows.sort(
    (a, b) => a.date.localeCompare(b.date) || a.description.localeCompare(b.description),
  )
}
export function toCSV(flows: Flow[], names: [string, string]) {
  const cell = (v: string) => `"${v.replace(/"/g, '""')}"`
  return (
    '\uFEFF' +
    [
      ['Data', 'Descrição', 'Categoria', 'Pessoa', 'Montante EUR', 'Estado', 'Tipo'],
      ...flows.map((f) => [
        dateLabel(f.date),
        f.description,
        f.category,
        f.person === 'joint' ? 'Casal' : names[index(f.person)],
        moneyInput(f.amount),
        f.state === 'realized' ? 'Realizado' : 'Previsto',
        f.type,
      ]),
    ]
      .map((row) =>
        row.map((v, column) => cell(column !== 4 && /^\s*[=+@-]/.test(v) ? `'${v}` : v)).join(';'),
      )
      .join('\r\n')
  )
}

export const demoMembers = ['Vanessa', 'João'] as const

export function demoState(month = currentMonth()): State {
  const s = emptyState([...demoMembers], month)
  s.household.name = 'Casa de nós'
  s.household.opening = [42000, 28000]
  const actual = (day: number) => (dayIn(month, day) <= today() ? dayIn(month, day) : today())
  addIncome(
    s,
    {
      person: 'a',
      description: `Ordenado · ${demoMembers[0]}`,
      amount: 180000,
      due: dayIn(month, 1),
      receivedDate: actual(1),
      estimated: false,
    },
    true,
  )
  addIncome(
    s,
    {
      person: 'b',
      description: `Ordenado · ${demoMembers[1]}`,
      amount: 120000,
      due: dayIn(month, 1),
      receivedDate: actual(1),
      estimated: false,
    },
    true,
  )
  const shared = addExpense(
    s,
    {
      description: 'Renda da casa',
      amount: 100000,
      due: dayIn(month, 5),
      category: 'Habitação',
      scope: 'shared',
      owner: 'a',
      rule: { kind: 'income', a: 50 },
      estimated: false,
    },
    true,
  )
  recordPayment(s, shared.id, 'a', 80000, actual(5))
  recordPayment(s, shared.id, 'b', 20000, actual(5))
  for (const [description, amount, day, category] of [
    ['Eletricidade', 6850, 15, 'Energia'],
    ['Água', 2840, 18, 'Água'],
    ['Internet + televisão', 3990, 22, 'Internet'],
    ['Supermercado', 28000, 25, 'Supermercado'],
  ] as const)
    addExpense(
      s,
      {
        description,
        amount,
        due: dayIn(month, day),
        category,
        scope: 'shared',
        owner: 'a',
        rule: s.household.rule,
        estimated: category === 'Energia' || category === 'Supermercado',
      },
      true,
    )
  addExpense(
    s,
    {
      description: 'Passe de transportes',
      amount: 4000,
      due: dayIn(month, 12),
      category: 'Transportes',
      scope: 'personal',
      owner: 'a',
      rule: { kind: 'equal', a: 50 },
      estimated: false,
    },
    true,
  )
  const card: Card = {
    id: uid(),
    name: 'O nosso cartão',
    owner: 'shared',
    limit: 200000,
    closingDay: 20,
    dueDay: 5,
  }
  s.cards.push(card)
  addPurchase(
    s,
    card.id,
    'Máquina de café',
    24900,
    dayIn(month, 2),
    3,
    'Outros',
    'shared',
    'a',
    s.household.rule,
  )
  const goal: Goal = {
    id: uid(),
    name: 'Fundo de tranquilidade',
    target: 600000,
    monthly: 30000,
    owner: 'shared',
    start: month,
  }
  s.goals.push(goal)
  const project = { id: uid(), name: 'Dar vida à cozinha', budget: 350000 }
  s.projects.push(project)
  addExpense(s, {
    description: 'Projeto e medições',
    amount: 12500,
    due: dayIn(month, 28),
    category: 'Obras',
    scope: 'shared',
    owner: 'a',
    rule: s.household.rule,
    estimated: true,
    projectId: project.id,
  })
  ensureMonth(s, addMonth(month, 2))
  return validateState(s)
}
