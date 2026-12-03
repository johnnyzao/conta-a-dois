import { describe, it, expect } from 'vitest'
import {
  emptyState,
  addIncome,
  addExpense,
  recordPayment,
  recordSettlement,
  settlement,
  summarize,
  allocate,
  ensureMonth,
  addMonth,
  parseMoney,
  statementDate,
  addPurchase,
  payStatement,
  cardUsed,
  stopSeries,
  validateState,
  cashflow,
  toCSV,
} from './domain'
import type { Card } from './domain'

function fixture() {
  const s = emptyState(['A', 'B'], '2026-01')
  addIncome(
    s,
    {
      person: 'a',
      description: 'A',
      amount: 180000,
      due: '2026-01-01',
      receivedDate: '2026-01-01',
      estimated: false,
    },
    true,
  )
  addIncome(
    s,
    {
      person: 'b',
      description: 'B',
      amount: 120000,
      due: '2026-01-01',
      receivedDate: '2026-01-01',
      estimated: false,
    },
    true,
  )
  const e = addExpense(
    s,
    {
      description: 'Casa',
      amount: 100000,
      due: '2026-01-05',
      category: 'Habitação',
      scope: 'shared',
      owner: 'a',
      rule: { kind: 'income', a: 50 },
      estimated: false,
    },
    true,
  )
  return { s, e }
}
describe('precisão e responsabilidades', () => {
  it('valida o exemplo obrigatório antes e depois do acerto sem duplicar despesa', () => {
    const { s, e } = fixture()
    expect(e.shares).toEqual([60000, 40000])
    recordPayment(s, e.id, 'a', 80000, '2026-01-05')
    recordPayment(s, e.id, 'b', 20000, '2026-01-05')
    expect(settlement(s)).toEqual([20000, -20000])
    expect(summarize(s, '2026-01').forecast).toBe(200000)
    expect(summarize(s, '2026-01', 'a').forecast).toBe(120000)
    recordSettlement(s, 'b', 20000, '2026-01-06')
    expect(settlement(s)).toEqual([0, 0])
    expect(summarize(s, '2026-01').expenses).toBe(100000)
    expect(summarize(s, '2026-01').available).toBe(200000)
    expect(summarize(s, '2026-01', 'a').available).toBe(120000)
  })
  it('distribui o último cêntimo e preserva somas em divisões extremas', () => {
    for (const total of [1, 2, 101, 9999999999])
      for (const weights of [
        [1, 1],
        [180000, 120000],
        [0, 0],
        [0, 1],
        [9999999999, 1],
      ]) {
        const shares = allocate(total, weights as [number, number])
        expect(shares[0] + shares[1]).toBe(total)
        expect(shares.every((v) => Number.isInteger(v) && v >= 0)).toBe(true)
      }
  })
  it('lê euros exatos, vírgula, ponto decimal e separadores portugueses', () => {
    expect(parseMoney('1.234,56 €')).toBe(123456)
    expect(parseMoney('0.29')).toBe(29)
    expect(() => parseMoney('1,234')).toThrow()
    expect(() => parseMoney('-1')).toThrow()
    expect(parseMoney('-1,23', true)).toBe(-123)
  })
  it('acerta só a parte paga e não volta a descontá-la no previsto', () => {
    const { s, e } = fixture()
    recordPayment(s, e.id, 'a', 50000, '2026-01-05')
    expect(settlement(s)).toEqual([20000, -20000])
    expect(summarize(s, '2026-01', 'a').forecast).toBe(120000)
    expect(summarize(s, '2026-01').forecast).toBe(200000)
    expect(() => recordPayment(s, e.id, 'b', 50001, '2026-01-05')).toThrow()
  })
  it('aplica percentagens, montantes fixos e despesas pessoais', () => {
    const { s } = fixture()
    const base = {
      description: 'Teste',
      amount: 101,
      due: '2026-01-10',
      category: 'Outros',
      scope: 'shared' as const,
      owner: 'a' as const,
      estimated: false,
    }
    expect(addExpense(s, { ...base, rule: { kind: 'percent', a: 2500 } }).shares).toEqual([25, 76])
    expect(addExpense(s, { ...base, rule: { kind: 'fixed', a: 70 } }).shares).toEqual([70, 31])
    expect(
      addExpense(s, { ...base, scope: 'personal', owner: 'b', rule: { kind: 'equal', a: 0 } })
        .shares,
    ).toEqual([0, 101])
  })
})
describe('histórico e recorrência', () => {
  it('gera sem duplicados, limita dia ao mês e mantém snapshots', () => {
    const { s, e } = fixture()
    const shares = [...e.shares]
    ensureMonth(s, '2026-03')
    ensureMonth(s, '2026-03')
    expect(s.expenses).toHaveLength(3)
    s.household.rule = { kind: 'equal', a: 0 }
    s.incomes[0].amount = 500000
    ensureMonth(s, '2026-03')
    expect(e.shares).toEqual(shares)
    expect(s.expenses.find((x) => x.due === '2026-02-05')?.shares).toEqual([60000, 40000])
    expect(addMonth('2026-12', 1)).toBe('2027-01')
    validateState(s)
  })
  it('termina recorrência preservando histórico e pagamentos', () => {
    const { s, e } = fixture()
    ensureMonth(s, '2026-04')
    stopSeries(s, e.seriesId!, '2026-01')
    ensureMonth(s, '2026-05')
    expect(s.expenses.filter((e) => !e.voided)).toHaveLength(1)
    validateState(s)
  })
  it('regista pagamentos tardios no mês de caixa e conserva a previsão anterior', () => {
    const { s, e } = fixture()
    recordPayment(s, e.id, 'a', 100000, '2026-02-05')
    expect(summarize(s, '2026-01').available).toBe(300000)
    expect(summarize(s, '2026-01').forecast).toBe(200000)
    expect(summarize(s, '2026-02').available).toBe(200000)
    expect(cashflow(s, '2026-01', 'joint').find((f) => f.id === e.id)?.amount).toBe(-100000)
    expect(cashflow(s, '2026-02', 'joint').filter((f) => f.type === 'Pagamento')[0].amount).toBe(
      -100000,
    )
  })
  it('preserva o rendimento previsto antes de um recebimento tardio', () => {
    const { s } = fixture()
    s.incomes[0].receivedDate = '2026-02-02'
    expect(cashflow(s, '2026-01', 'joint').find((f) => f.id === s.incomes[0].id)?.state).toBe(
      'expected',
    )
    expect(cashflow(s, '2026-02', 'joint').find((f) => f.id === s.incomes[0].id)?.state).toBe(
      'realized',
    )
  })
})
describe('cartões e poupança', () => {
  it('determina fechos e vencimentos, incluindo fevereiro', () => {
    const c: Card = {
      id: 'c',
      name: 'C',
      owner: 'shared',
      limit: 100000,
      closingDay: 20,
      dueDay: 5,
    }
    expect(statementDate(c, '2026-01-20')).toBe('2026-02-05')
    expect(statementDate(c, '2026-01-21')).toBe('2026-03-05')
    expect(statementDate({ ...c, dueDay: 28 }, '2026-01-20')).toBe('2026-01-28')
    expect(statementDate({ ...c, closingDay: 31, dueDay: 31 }, '2026-02-28')).toBe('2026-03-31')
  })
  it('prestações somam compra e responsabilidades; fatura não duplica custo', () => {
    const { s } = fixture()
    s.cards.push({ id: 'c', name: 'C', owner: 'shared', limit: 100000, closingDay: 20, dueDay: 25 })
    addPurchase(s, 'c', 'Compra', 10001, '2026-01-05', 3, 'Outros', 'shared', 'a', {
      kind: 'income',
      a: 0,
    })
    const installments = s.expenses.filter((e) => e.cardId)
    expect(installments.map((e) => e.amount)).toEqual([3334, 3334, 3333])
    expect(installments.reduce((a, e) => a + e.shares[0], 0)).toBe(6001)
    expect(cardUsed(s, 'c')).toBe(10001)
    payStatement(s, 'c', '2026-01', 'b', 3334, '2026-01-25')
    expect(cardUsed(s, 'c')).toBe(6667)
    expect(s.expenses.filter((e) => e.cardId)).toHaveLength(3)
    expect(() =>
      addPurchase(s, 'c', 'Grande', 100000, '2026-01-05', 1, 'Outros', 'shared', 'a', {
        kind: 'equal',
        a: 0,
      }),
    ).toThrow()
    validateState(s)
  })
  it('poupança planeada e efetiva não são despesas nem descontadas duas vezes', () => {
    const { s } = fixture()
    s.goals.push({
      id: 'g',
      name: 'Reserva',
      target: 100000,
      monthly: 10000,
      owner: 'shared',
      start: '2026-01',
    })
    ensureMonth(s, '2026-01')
    expect(summarize(s, '2026-01').forecast).toBe(190000)
    s.contributions.push({ id: 'x', goalId: 'g', person: 'a', amount: 5000, date: '2026-01-06' })
    expect(summarize(s, '2026-01').forecast).toBe(190000)
    expect(summarize(s, '2026-01').available).toBe(295000)
    expect(summarize(s, '2026-01').expenses).toBe(100000)
  })
  it('rejeita backups inconsistentes e neutraliza fórmulas CSV', () => {
    const { s, e } = fixture()
    const broken = structuredClone(s)
    broken.expenses[0].shares = [0, 0]
    expect(() => validateState(broken)).toThrow()
    e.description = '=HYPERLINK("evil")'
    const csv = toCSV(cashflow(s, '2026-01', 'joint'), s.household.members)
    expect(csv).toContain("'=HYPERLINK")
    expect(() => validateState({ ...s, version: 2 })).toThrow()
  })
})
