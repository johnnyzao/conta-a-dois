import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { Panel, Progress } from '../ui'
import { Amount } from './Amount'
import { Metric } from './data'

export function BalanceSummary({
  forecast,
  available,
  unpaid,
  testId,
}: {
  forecast: number
  available: number
  unpaid: number
  testId?: string
}) {
  return (
    <section
      className="ec-balance"
      aria-label="Resumo financeiro"
      data-ec-reveal="first"
      data-ec-shine
    >
      <div className="ec-balance-label">
        <span>Saldo previsto</span>
      </div>
      <strong className={forecast < 0 ? 'ec-balance-negative' : undefined}>
        <Amount cents={forecast} testId={testId} />
      </strong>
      <div className="ec-balance-details">
        <Metric label="Disponível" cents={available} />
        <Metric label="Despesas pendentes" cents={unpaid} />
      </div>
    </section>
  )
}

export function MoneyFlow({
  income,
  expenses,
  received,
  spent,
}: {
  income: number
  expenses: number
  received?: number
  spent?: number
}) {
  const total = Math.max(income, expenses, 1)
  return (
    <Panel title="Entradas e despesas">
      <div className="ec-money-flow">
        <div className="ec-money-flow-item">
          <span>
            <ArrowDownLeft size={15} aria-hidden="true" /> Rendimentos previstos
          </span>
          <Amount cents={income} />
          <Progress
            value={income}
            total={total}
            label="Rendimentos previstos do mês"
            color="green"
          />
          {received !== undefined && (
            <small>
              Recebido <Amount cents={received} />
            </small>
          )}
        </div>
        <div className="ec-money-flow-item">
          <span>
            <ArrowUpRight size={15} aria-hidden="true" /> Despesas previstas
          </span>
          <Amount cents={expenses} />
          <Progress value={expenses} total={total} label="Despesas previstas do mês" />
          {spent !== undefined && (
            <small>
              Registado <Amount cents={spent} />
            </small>
          )}
        </div>
      </div>
    </Panel>
  )
}
