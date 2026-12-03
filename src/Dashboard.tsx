import { ArrowDownLeft, ArrowUpRight, List, Target } from 'lucide-react'
import type { ViewProps } from './Views'
import { activeIncomes, summarize, sum } from './domain'
import { BalanceSummary, MoneyFlow } from './components'

export function Dashboard({ state, month, navigate }: ViewProps) {
  const balance = summarize(state, month)
  const received = sum(
    activeIncomes(state)
      .filter((income) => income.receivedDate?.startsWith(month))
      .map((income) => income.amount),
  )
  const spent = sum(
    state.payments
      .filter((payment) => payment.date.startsWith(month))
      .map((payment) => payment.amount),
  )
  const shortcuts = [
    { view: 'incomes', label: 'Rendimentos', icon: ArrowDownLeft },
    { view: 'bills', label: 'Despesas', icon: ArrowUpRight },
    { view: 'history', label: 'Fluxo de caixa', icon: List },
    { view: 'savings', label: 'Poupança', icon: Target },
  ]
  return (
    <div className="financial-dashboard espresso-dashboard">
      <div className="overview-board">
        <BalanceSummary {...balance} testId="forecast" />
        <div data-ec-reveal="second">
          <MoneyFlow
            income={balance.income}
            expenses={balance.expenses}
            received={received}
            spent={spent}
          />
        </div>
      </div>
      <nav className="overview-shortcuts" aria-label="Detalhes da conta" data-ec-reveal="third">
        {shortcuts.map(({ view, label, icon: Icon }) => (
          <button key={view} type="button" onClick={() => navigate(view)}>
            <Icon size={16} aria-hidden="true" /> {label}
          </button>
        ))}
      </nav>
    </div>
  )
}
