import { useMemo, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  LayoutDashboard,
} from 'lucide-react'
import {
  Amount,
  BalanceSummary,
  Avatar,
  Badge,
  Button,
  Choice,
  Empty,
  IconButton,
  Metric,
  Modal,
  MoneyFlow,
  Panel,
  Progress,
  Segmented,
  Table,
} from '../../src/components'
import {
  activeExpenses,
  addMonth,
  cardUsed,
  dateLabel,
  demoState,
  endOf,
  ensureMonth,
  expenseValue,
  index,
  monthLabel,
  paid,
  settlement,
  summarize,
  today,
} from '../../src/domain'
import type { Expense, Perspective, State } from '../../src/domain'
import { CardArt } from '../../src/Views'

function ExpenseStatus({
  expense,
  payment,
  cutoff,
}: {
  expense: Expense
  payment: number
  cutoff: string
}) {
  if (payment >= expense.amount) return <Badge tone="success">Pago</Badge>
  if (expense.due < cutoff) return <Badge tone="danger">Em atraso</Badge>
  if (payment > 0) return <Badge tone="warning">Parcial</Badge>
  return <Badge>Por pagar</Badge>
}

function SettlementSummary({ state, cutoff }: { state: State; cutoff: string }) {
  const amount = settlement(state, cutoff)[0]
  const from = amount > 0 ? 'b' : 'a'
  const to = from === 'a' ? 'b' : 'a'
  return (
    <Panel title="Acerto a dois">
      {amount === 0 ? (
        <p className="study-muted">Tudo acertado até {dateLabel(cutoff)}.</p>
      ) : (
        <div className="study-settlement">
          <div className="study-people">
            <Avatar name={state.household.members[index(from)]} person={from} />
            <ArrowRight size={14} aria-hidden="true" />
            <Avatar name={state.household.members[index(to)]} person={to} />
          </div>
          <div className="study-settlement-amount">
            <strong>
              <Amount cents={Math.abs(amount)} />
            </strong>
            <span>
              {state.household.members[index(from)]} → {state.household.members[index(to)]}
            </span>
          </div>
        </div>
      )}
    </Panel>
  )
}

function BankSummary({ state, perspective }: { state: State; perspective: Perspective }) {
  const card = state.cards.find(
    (item) => perspective === 'joint' || item.owner === 'shared' || item.owner === perspective,
  )
  if (!card)
    return (
      <Panel title="Cartões">
        <Empty text="Os cartões desta perspetiva aparecem aqui." />
      </Panel>
    )
  const used = cardUsed(state, card.id)
  const limit = card.limit - used
  return (
    <Panel title="Cartões">
      <div className="study-card">
        <div className="study-card-art" data-ec-shine>
          <CardArt
            name={card.name}
            owner={
              card.owner === 'shared'
                ? state.household.members.join(' & ')
                : state.household.members[index(card.owner)]
            }
            limit={limit}
            small
          />
        </div>
        <div className="study-card-usage">
          <span>Limite utilizado</span>
          <b>
            <Amount cents={used} />
          </b>
          <Progress value={used} total={card.limit} label="Limite utilizado do cartão" />
        </div>
      </div>
    </Panel>
  )
}

export function DashboardStudy({ layout }: { layout: 'saldo' | 'agenda' | 'em-comum' }) {
  const [sample] = useState(demoState)
  const [month, setMonth] = useState(sample.startMonth)
  const [perspective, setPerspective] = useState<Perspective>('joint')
  const [pendingOnly, setPendingOnly] = useState(layout === 'agenda')
  const [detail, setDetail] = useState<Expense | null>(null)
  const state = useMemo(() => ensureMonth(structuredClone(sample), month), [sample, month])
  const stats = summarize(state, month, perspective)
  const cutoff = today() < endOf(month) ? today() : endOf(month)
  const expenses = activeExpenses(state)
    .filter((expense) => expense.due.startsWith(month) && expenseValue(expense, perspective) > 0)
    .sort((a, b) => a.due.localeCompare(b.due))
  const rows = expenses.filter(
    (expense) => !pendingOnly || paid(state, expense.id, cutoff) < expense.amount,
  )
  const choices: { id: Perspective; label: string }[] = [
    { id: 'joint', label: 'O casal' },
    { id: 'a', label: state.household.members[0] },
    { id: 'b', label: state.household.members[1] },
  ]
  const agenda = layout === 'agenda'
  const maximum = addMonth(sample.startMonth, 3)
  const payments = (expense: Expense) => paid(state, expense.id, cutoff)
  const expenseList = (
    <ol className="study-agenda-list">
      {rows.map((row) => (
        <li key={row.id}>
          <button type="button" onClick={() => setDetail(row)}>
            <time dateTime={row.due}>{dateLabel(row.due).slice(0, 5)}</time>
            <span className="study-expense-name">
              <strong>{row.description}</strong>
              <small>{row.category}</small>
            </span>
            <span className="study-expense-value">
              <Amount cents={expenseValue(row, perspective)} />
              <ExpenseStatus expense={row} payment={payments(row)} cutoff={cutoff} />
            </span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ol>
  )
  const entries = (
    <div id="despesas" data-ec-reveal="third">
      <Panel title={agenda ? 'Calendário de despesas' : 'Despesas do mês'}>
        <div className="study-expense-filter">
          <Choice
            label="Só por pagar"
            mode="switch"
            checked={pendingOnly}
            onChange={(e) => setPendingOnly(e.currentTarget.checked)}
          />
          <span className="study-muted">
            {rows.length} {rows.length === 1 ? 'despesa' : 'despesas'}
          </span>
        </div>
        {rows.length === 0 ? (
          <Empty
            title="Sem despesas nesta seleção"
            text={
              pendingOnly
                ? 'Mostra todas as despesas para ver as que já foram pagas.'
                : 'Experimenta outro mês ou outra perspetiva.'
            }
          />
        ) : agenda ? (
          expenseList
        ) : (
          <>
            <div className="study-saldo-table">
              <Table
                label="Despesas do mês"
                rows={rows}
                rowKey={(row) => row.id}
                columns={[
                  { key: 'date', label: 'Vencimento', cell: (row) => dateLabel(row.due) },
                  {
                    key: 'name',
                    label: 'Descrição',
                    cell: (row) => (
                      <button
                        className="study-table-link"
                        type="button"
                        onClick={() => setDetail(row)}
                      >
                        {row.description}
                      </button>
                    ),
                  },
                  {
                    key: 'status',
                    label: 'Estado',
                    cell: (row) => (
                      <ExpenseStatus expense={row} payment={payments(row)} cutoff={cutoff} />
                    ),
                  },
                  {
                    key: 'amount',
                    label: 'Montante',
                    align: 'end',
                    cell: (row) => <Amount cents={expenseValue(row, perspective)} />,
                  },
                ]}
              />
            </div>
            <div className="study-saldo-list">{expenseList}</div>
          </>
        )}
      </Panel>
    </div>
  )

  return (
    <div
      className={`em-comum-ui study-shell ${agenda ? 'study-agenda' : 'study-saldo'} ${layout === 'em-comum' ? 'study-em-comum' : ''}`}
      data-tone={layout === 'saldo' ? 'marfim' : 'espresso'}
    >
      {agenda && (
        <nav className="study-rail" aria-label="Secções da agenda">
          <a href="#resumo">
            <LayoutDashboard size={18} aria-hidden="true" /> Visão geral
          </a>
          <a href="#despesas">
            <CalendarDays size={18} aria-hidden="true" /> Despesas
          </a>
          <a href="#cartoes">
            <CreditCard size={18} aria-hidden="true" /> Cartões
          </a>
        </nav>
      )}
      <main className="study-main" id="resumo">
        <header className="study-heading">
          <div>
            <h1>{agenda ? 'Agenda da casa' : 'Visão geral'}</h1>
            <p>{state.household.members.join(' e ')} · Dados de exemplo</p>
          </div>
          <div className="study-period" aria-label="Mês de referência">
            <IconButton
              label="Mês anterior"
              onClick={() => setMonth(addMonth(month, -1))}
              disabled={month === sample.startMonth}
            >
              <ChevronLeft size={17} />
            </IconButton>
            <span aria-live="polite">{monthLabel(month)}</span>
            <IconButton
              label="Mês seguinte"
              onClick={() => setMonth(addMonth(month, 1))}
              disabled={month === maximum}
            >
              <ChevronRight size={17} />
            </IconButton>
          </div>
        </header>
        <div className="study-perspective">
          <Segmented
            label="Perspetiva"
            choices={choices}
            selection={perspective}
            onSelect={setPerspective}
          />
        </div>
        <div className="study-board">
          <div className="study-primary">
            {agenda ? (
              <>
                {entries}
                <MoneyFlow income={stats.income} expenses={stats.expenses} />
              </>
            ) : (
              <>
                <BalanceSummary {...stats} />
                {entries}
              </>
            )}
          </div>
          <aside className="study-secondary" aria-label="Resumo complementar">
            {agenda ? (
              <BalanceSummary {...stats} />
            ) : (
              <div data-ec-reveal="second">
                <MoneyFlow income={stats.income} expenses={stats.expenses} />
              </div>
            )}
            <div data-ec-reveal="third">
              <SettlementSummary state={state} cutoff={cutoff} />
            </div>
            <div id="cartoes" data-ec-reveal="fourth">
              <BankSummary state={state} perspective={perspective} />
            </div>
          </aside>
        </div>
        {detail && (
          <Modal
            title={detail.description}
            subtitle={`${detail.category} · Vence a ${dateLabel(detail.due)}`}
            onClose={() => setDetail(null)}
          >
            <div className="study-dialog-data">
              <Metric label="Montante da despesa" cents={detail.amount} />
              <Metric label="Pago" cents={payments(detail)} />
              <Metric
                label="Responsabilidade nesta perspetiva"
                cents={expenseValue(detail, perspective)}
              />
            </div>
            <div className="catalog-dialog-actions">
              <Button onClick={() => setDetail(null)}>Fechar detalhe</Button>
            </div>
          </Modal>
        )}
      </main>
    </div>
  )
}
