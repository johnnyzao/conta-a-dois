import type { BankMovement } from './banking-contract'
import { activeExpenses, addExpense, assertActualDate, ensureMonth, recordPayment } from './domain'
import type { Person, State } from './domain'

export type ImportAction =
  | {
      type: 'new'
      person: Person
      scope: 'shared' | 'personal'
      category: string
      description: string
    }
  | { type: 'expense'; person: Person; expenseId: string }
  | { type: 'payment'; paymentId: string }

export function paymentMatches(state: State, movement: BankMovement) {
  return state.payments.filter(
    (payment) =>
      !payment.bankReference &&
      payment.date === movement.date &&
      payment.amount === movement.amount,
  )
}

export function expensesToPay(state: State, movement: BankMovement) {
  const paidByExpense = new Map<string, number>()
  for (const { expenseId, amount } of state.payments) {
    paidByExpense.set(expenseId, (paidByExpense.get(expenseId) ?? 0) + amount)
  }
  return activeExpenses(state)
    .filter(
      (expense) =>
        !expense.cardId && expense.amount - (paidByExpense.get(expense.id) ?? 0) >= movement.amount,
    )
    .sort((a, b) => {
      const distance = (date: string) => Math.abs(Date.parse(movement.date) - Date.parse(date))
      return distance(a.due) - distance(b.due)
    })
}

export function importBankMovement(state: State, movement: BankMovement, action: ImportAction) {
  if (state.payments.some((payment) => payment.bankReference === movement.reference))
    throw new Error('Este movimento já foi importado.')
  assertActualDate(state, movement.date)
  if (action.type === 'payment') {
    const existing = paymentMatches(state, movement).find(({ id }) => id === action.paymentId)
    if (!existing) throw new Error('O pagamento selecionado já não corresponde a este movimento.')
    existing.bankReference = movement.reference
    return
  }

  if (action.type === 'expense') {
    const expense = state.expenses.find(({ id }) => id === action.expenseId)
    if (!expense || expense.cardId) throw new Error('Escolhe uma despesa disponível.')
    const payment = recordPayment(state, expense.id, action.person, movement.amount, movement.date)
    payment.bankReference = movement.reference
    return
  }

  ensureMonth(state, movement.date.slice(0, 7))
  const newExpense = addExpense(state, {
    description: action.description,
    amount: movement.amount,
    due: movement.date,
    category: action.category,
    scope: action.scope,
    owner: action.person,
    rule: state.household.rule,
    estimated: false,
  })
  const payment = recordPayment(state, newExpense.id, action.person, movement.amount, movement.date)
  payment.bankReference = movement.reference
}
