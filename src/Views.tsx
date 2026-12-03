import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Plus,
  Pencil,
  Trash2,
  Repeat2,
  CalendarDays,
  Zap,
  Droplets,
  Wifi,
  House,
  ShoppingBasket,
  CreditCard,
  Coffee,
  ArrowLeftRight,
  Target,
  Hammer,
  ChevronRight,
  Wallet,
  Landmark,
  CheckCheck,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { State, Perspective, Expense, Pair } from './domain'
import {
  activeExpenses,
  activeIncomes,
  addMonth,
  cardUsed,
  cashflow,
  dateLabel,
  endOf,
  expenseValue,
  index,
  money,
  monthLabel,
  paid,
  paidByExpense,
  paymentStatus,
  persons,
  ruleNames,
  settlement,
  sum,
  summarize,
  today,
  toCSV,
  valueFor,
} from './domain'
import {
  Amount,
  Avatar,
  Badge,
  Button,
  Empty,
  EndLink,
  ExportButton,
  IconButton,
  Panel,
  Progress,
  SelectField,
  Stat,
  TableFrame,
  TextAction,
} from './components'
import type { DialogState } from './Forms'
import { downloadFile } from './storage'

export type ViewProps = {
  state: State
  month: string
  perspective: Perspective
  open: (d: DialogState) => void
  navigate: (view: string) => void
  search: string
  motion?: boolean
  focusCard?: string
  onCardOpen?: (id: string) => void
}
const categoryIcons: Record<string, LucideIcon> = {
  Habitação: House,
  Água: Droplets,
  Energia: Zap,
  Internet: Wifi,
  Supermercado: ShoppingBasket,
  Obras: Hammer,
  Lazer: Coffee,
  Transportes: ArrowUpRight,
}
export function CategoryIcon({ category }: { category: string }) {
  const I = categoryIcons[category] || Wallet
  return (
    <span className={`category-icon cat-${category}`}>
      <I size={18} strokeWidth={1.8} />
    </span>
  )
}
const statusLabels = { paid: 'Paga', partial: 'Parcial', pending: 'Pendente' }
export function ExpenseBadge({
  state: s,
  expense: e,
  paidAmount,
}: {
  state: State
  expense: Expense
  paidAmount?: number
}) {
  const status = paymentStatus(s, e, paidAmount)
  const overdue = status === 'pending' && e.due < today()
  return (
    <Badge
      tone={
        status === 'paid' ? 'green' : status === 'partial' ? 'blue' : overdue ? 'red' : 'neutral'
      }
    >
      {overdue ? 'Em atraso' : statusLabels[status]}
    </Badge>
  )
}
const hasPerspective = (s: State, e: Expense, p: Perspective) =>
  p === 'joint' ||
  e.shares[index(p)] > 0 ||
  s.payments.some((x) => x.expenseId === e.id && x.person === p)
export function WalletArt() {
  return (
    <div className="wallet-art" aria-hidden="true">
      <div className="wallet-card wc-a" />
      <div className="wallet-card wc-b" />
      <div className="wallet-body">
        <span>
          c<span>2</span>
        </span>
        <i>
          <b />
        </i>
      </div>
      <span className="wallet-spark spark-one">✦</span>
      <span className="wallet-spark spark-two">✦</span>
    </div>
  )
}
export function CardArt({
  name,
  owner,
  limit,
  small = false,
}: {
  name: string
  owner: string
  limit: number
  small?: boolean
}) {
  return (
    <div className={`bank-card ${small ? 'compact' : ''}`}>
      <div className="bank-card-top">
        <span>
          conta<span>dois</span>
        </span>
        <CreditCard size={22} />
      </div>
      <div className="card-chip">
        <i />
        <i />
        <i />
      </div>
      <div className="bank-card-name">{name}</div>
      <div className="bank-card-bottom">
        <span>
          <small>TITULAR</small>
          {owner}
        </span>
        <span>
          <small>LIMITE LIVRE</small>
          <Amount cents={limit} />
        </span>
      </div>
      <span className="card-orbit" />
      <span className="card-orbit second" />
    </div>
  )
}
export function SettlementCard({
  state: s,
  month,
  open,
}: {
  state: State
  month: string
  open: (d: DialogState) => void
}) {
  const cutoff = today() < endOf(month) ? today() : endOf(month),
    credit = settlement(s, cutoff)
  const from = credit[0] < 0 ? 'a' : 'b',
    to = from === 'a' ? 'b' : 'a',
    amount = Math.abs(credit[0])
  return (
    <div className={`settlement ${amount ? '' : 'settled'}`}>
      <span className="settlement-icon">
        {amount ? <ArrowLeftRight size={20} /> : <CheckCheck size={20} />}
      </span>
      <div>
        <small>ACERTO ACUMULADO ATÉ {dateLabel(cutoff)}</small>
        {amount ? (
          <strong>
            {s.household.members[index(from)]} deve{' '}
            <b>
              <Amount cents={amount} />
            </b>{' '}
            a {s.household.members[index(to)]}
          </strong>
        ) : (
          <strong>As contas entre os dois estão certas.</strong>
        )}
      </div>
      <Button
        variant={amount ? 'primary' : 'ghost'}
        disabled={!amount}
        onClick={() => open({ kind: 'transfer' })}
      >
        {amount ? 'Registar acerto' : 'Tudo em dia'}
        {amount && <ArrowRight size={14} />}
      </Button>
    </div>
  )
}
export function Overview(props: ViewProps) {
  const { state: s, month, perspective: p, open, navigate } = props,
    stats = summarize(s, month, p),
    expenses = activeExpenses(s).filter((e) => e.due.startsWith(month))
  const responsibility: Pair = persons.map((w) =>
    sum(expenses.filter((e) => e.scope === 'shared').map((e) => e.shares[index(w)])),
  ) as Pair
  const upcoming = activeExpenses(s)
    .filter((e) => e.due <= endOf(month) && paid(s, e.id) < e.amount && hasPerspective(s, e, p))
    .sort((a, b) => a.due.localeCompare(b.due))
  const [selectedDay, setSelectedDay] = useState('all'),
    days = [...new Set(upcoming.map((e) => e.due))].slice(0, 4)
  const slices = [
    { name: 'Casa e partilhadas', value: stats.shared, color: 'blue' },
    { name: 'Pessoais', value: stats.personal, color: 'coral' },
    { name: 'Poupança planeada', value: stats.planned, color: 'lilac' },
    {
      name: 'Livre no mês',
      value: Math.max(0, stats.income - stats.expenses - stats.planned),
      color: 'green',
    },
  ]
  const distributionTotal = Math.max(stats.income, stats.expenses + stats.planned, 1)
  const card = s.cards.find((c) => p === 'joint' || c.owner === 'shared' || c.owner === p),
    cardTotal = card
      ? sum(expenses.filter((e) => e.cardId === card.id).map((e) => expenseValue(e, p)))
      : 0
  const homeRatio = stats.income ? (stats.home / stats.income) * 100 : 0
  return (
    <div className="overview-grid">
      {!s.incomes.length && !s.expenses.length && (
        <div className="onboarding-strip">
          <span className="onboarding-icon">
            <House size={23} />
          </span>
          <div>
            <strong>A vossa casa começa aqui.</strong>
            <p>Adicionem rendimentos, registem a primeira conta e indiquem quem pagou.</p>
          </div>
          <Button onClick={() => open({ kind: 'income' })}>
            Adicionar rendimento
            <Plus size={16} />
          </Button>
        </div>
      )}
      <Panel className="balance-panel">
        <div className="balance-top">
          <div>
            <span className="balance-label">Saldo previsto no fim do mês</span>
            <div className="hero-number" data-testid="forecast">
              <Amount cents={stats.forecast} />
            </div>
            <div className="balance-context">
              <span className={`trend-chip ${stats.forecast < 0 ? 'negative' : ''}`}>
                <ArrowUpRight size={13} />
                {stats.forecast >= 0
                  ? 'Há espaço para os vossos planos'
                  : 'Vamos rever o orçamento'}
              </span>
              <small>Após contas, poupança e acertos</small>
            </div>
          </div>
          <WalletArt />
        </div>
        <div className="distribution-bar" aria-label="Distribuição do rendimento">
          {slices.map((slice) => (
            <span
              key={slice.name}
              className={slice.color}
              style={{ width: `${(slice.value / distributionTotal) * 100}%` }}
              title={`${slice.name}: ${money(slice.value)}`}
            />
          ))}
        </div>
        <div className="distribution-labels">
          {slices.map((slice) => (
            <div key={slice.name}>
              <span>
                <i className={slice.color} />
                {slice.name}
              </span>
              <strong>
                <Amount cents={slice.value} />
              </strong>
            </div>
          ))}
        </div>
        <div className="balance-note">
          {stats.estimated > 0 ? 'Inclui rendimentos estimados. ' : ''}
          {expenses.some((e) => e.estimated) ? 'Inclui despesas estimadas. ' : ''}Previsão acumulada
          desde {monthLabel(s.startMonth)}.
        </div>
      </Panel>
      <Panel
        title="Próximas contas"
        className="upcoming-panel"
        action={<span className="count-pill">{upcoming.length}</span>}
      >
        <span className="muted small-text">Total por pagar até ao fim deste mês</span>
        <strong className="upcoming-total">
          <Amount cents={sum(upcoming.map((e) => e.amount - paid(s, e.id)))} />
        </strong>
        <div className="due-days">
          <button
            className={selectedDay === 'all' ? 'active' : ''}
            onClick={() => setSelectedDay('all')}
          >
            <CalendarDays size={16} />
            <small>Todas</small>
          </button>
          {days.map((day) => (
            <button
              key={day}
              className={selectedDay === day ? 'active' : ''}
              onClick={() => setSelectedDay(day)}
            >
              <strong>{day.slice(8)}</strong>
              <small>
                {new Intl.DateTimeFormat('pt-PT', { month: 'short' })
                  .format(new Date(`${day}T12:00:00`))
                  .replace('.', '')}
              </small>
            </button>
          ))}
        </div>
        <div className="upcoming-list">
          {upcoming
            .filter((e) => selectedDay === 'all' || e.due === selectedDay)
            .slice(0, 5)
            .map((e) => (
              <button
                className="upcoming-row"
                key={e.id}
                onClick={() => open({ kind: 'payment', target: e.id })}
              >
                <CategoryIcon category={e.category} />
                <span>
                  <strong>{e.description}</strong>
                  <small className={e.due < today() ? 'overdue' : ''}>
                    {e.due < today() ? 'Em atraso · ' : ''}
                    {dateLabel(e.due)}
                  </small>
                </span>
                <b>
                  <Amount cents={e.amount - paid(s, e.id)} />
                </b>
                <ChevronRight size={14} />
              </button>
            ))}
          {!upcoming.length && (
            <div className="all-paid">
              <CheckCheck size={25} />
              <strong>Um descanso: tudo em dia.</strong>
              <p>As próximas contas aparecem aqui.</p>
            </div>
          )}
        </div>
        <EndLink onClick={() => navigate('bills')}>Ver todas as contas</EndLink>
      </Panel>
      <div className="quick-stats">
        <Stat
          label="Já disponível"
          value={stats.available}
          detail="Apenas movimentos realizados"
          positive={stats.available >= 0}
        />
        <Stat
          label="Rendimentos do mês"
          value={stats.income}
          detail={`${money(stats.received)} já recebidos`}
        />
        <Stat
          label="Poupança planeada"
          value={stats.planned}
          detail="Um lugar para os vossos planos"
        />
      </div>
      <Panel
        title="A casa é dos dois"
        className="split-panel"
        action={
          <span className="panel-icon">
            <ArrowLeftRight size={19} />
          </span>
        }
      >
        <div className="split-heading">
          <div>
            <span className="muted small-text">Despesas partilhadas do mês</span>
            <strong>
              <Amount
                cents={sum(expenses.filter((e) => e.scope === 'shared').map((e) => e.amount))}
              />
            </strong>
          </div>
          <Badge tone="blue">{ruleNames[s.household.rule.kind]}</Badge>
        </div>
        <div className="person-split">
          {persons.map((who, i) => (
            <div key={who}>
              <Avatar name={s.household.members[i]} person={who} />
              <span>
                <small>{s.household.members[i]}</small>
                <strong>
                  <Amount cents={responsibility[i]} />
                </strong>
              </span>
              <b>
                {sum(responsibility)
                  ? Math.round((responsibility[i] / sum(responsibility)) * 100)
                  : 50}
                %
              </b>
            </div>
          ))}
        </div>
        <div className="duo-bar">
          <span
            style={{
              width: `${sum(responsibility) ? (responsibility[0] / sum(responsibility)) * 100 : 50}%`,
            }}
          />
          <span />
        </div>
        <div className="split-expenses">
          {expenses
            .filter((e) => e.scope === 'shared')
            .slice(0, 4)
            .map((e) => (
              <div key={e.id}>
                <span>
                  <CategoryIcon category={e.category} />
                  {e.description}
                </span>
                <strong>
                  <Amount cents={e.amount} />
                </strong>
              </div>
            ))}
        </div>
        <SettlementCard state={s} month={month} open={open} />
      </Panel>
      <Panel
        title="Cartões, sem surpresas"
        className="dashboard-card-panel"
        action={
          <IconButton label="Abrir cartões" onClick={() => navigate('cards')}>
            <ArrowUpRight size={18} />
          </IconButton>
        }
      >
        {card ? (
          <>
            <div className="invoice-heading">
              <div>
                <span className="muted small-text">Fatura de {monthLabel(month, true)}</span>
                <strong>
                  <Amount cents={cardTotal} />
                </strong>
              </div>
              <Badge tone="blue">{card.name}</Badge>
            </div>
            <CardArt
              name={card.name}
              owner={
                card.owner === 'shared' ? 'A nossa casa' : s.household.members[index(card.owner)]
              }
              limit={Math.max(0, card.limit - cardUsed(s, card.id))}
              small
            />
            <div className="future-invoices">
              {[0, 1, 2].map((offset) => {
                const m = addMonth(month, offset),
                  total = sum(
                    activeExpenses(s)
                      .filter((e) => e.cardId === card.id && e.due.startsWith(m))
                      .map((e) => expenseValue(e, p)),
                  )
                return (
                  <div key={m} className={offset === 0 ? 'selected' : ''}>
                    <small>{monthLabel(m, true)}</small>
                    <strong>
                      <Amount cents={total} />
                    </strong>
                    <span>{offset === 0 ? 'Este mês' : 'Previsto'}</span>
                  </div>
                )
              })}
            </div>
          </>
        ) : (
          <Empty
            title="O primeiro cartão da casa."
            text="Acompanhem faturas, prestações e o limite livre."
            action={
              <Button variant="secondary" onClick={() => open({ kind: 'card' })}>
                <Plus size={16} />
                Adicionar cartão
              </Button>
            }
          />
        )}
      </Panel>
      <Panel
        title="O peso da nossa casa"
        className="home-panel"
        action={
          <span className="home-mini">
            <House size={25} />
          </span>
        }
      >
        <span className="muted small-text">Habitação, água, energia e internet</span>
        <div className="home-total">
          <Amount cents={stats.home} />
          <span>/ mês</span>
        </div>
        <div className="home-meter">
          <Progress
            value={stats.home}
            total={stats.income || 1}
            color={homeRatio > s.household.homeTarget ? 'coral' : 'green'}
            label="Peso da habitação no rendimento"
          />
          <span className="target-marker" style={{ left: `${s.household.homeTarget}%` }} />
        </div>
        <div className="home-meter-label">
          <strong className={homeRatio > s.household.homeTarget ? 'overdue' : 'positive'}>
            {stats.income ? `${homeRatio.toFixed(1).replace('.', ',')}%` : '—'} do rendimento
          </strong>
          <span>Meta: {s.household.homeTarget}%</span>
        </div>
        <p>
          {stats.income
            ? homeRatio <= s.household.homeTarget
              ? 'A casa cabe na meta que definiram.'
              : 'Os custos da casa ultrapassam a meta definida.'
            : 'Adicionem rendimentos para conhecer esta proporção.'}
        </p>
        <EndLink onClick={() => navigate('home')}>Olhar para a nossa casa</EndLink>
      </Panel>
      <Panel title="O próximo capítulo" className="goal-preview" action={<Target size={20} />}>
        {s.goals[0] ? (
          (() => {
            const goal = s.goals[0],
              saved = sum(
                s.contributions
                  .filter((c) => c.goalId === goal.id && c.date <= today())
                  .map((c) => c.amount),
              )
            return (
              <>
                <div className="goal-preview-top">
                  <div>
                    <span>{goal.name}</span>
                    <strong>
                      <Amount cents={saved} />{' '}
                      <small>
                        de <Amount cents={goal.target} />
                      </small>
                    </strong>
                  </div>
                  <span className="goal-percent">{Math.round((saved / goal.target) * 100)}%</span>
                </div>
                <Progress value={saved} total={goal.target} label={goal.name} />
                <EndLink onClick={() => navigate('savings')}>Dar mais um passo</EndLink>
              </>
            )
          })()
        ) : (
          <div className="goal-empty">
            <p>Qual é o próximo plano dos dois?</p>
            <TextAction onClick={() => open({ kind: 'goal' })}>
              Criar o primeiro objetivo
            </TextAction>
          </div>
        )}
      </Panel>
    </div>
  )
}

function frequencyLabel(state: State, seriesId?: string) {
  if (!seriesId) return 'Pontual'
  return state.series.find((series) => series.id === seriesId)?.frequency === 'annual'
    ? 'Anual'
    : 'Mensal'
}

export function Incomes({ state: s, month, open, search }: ViewProps) {
  const rows = activeIncomes(s).filter(
    (i) =>
      i.due.startsWith(month) &&
      i.description.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
  )
  return (
    <Panel className={rows.length ? 'table-panel' : undefined}>
      {rows.length ? (
        <TableFrame label="Rendimentos" className="table-scroll">
          <thead>
            <tr>
              <th scope="col">Rendimento</th>
              <th scope="col">Data prevista</th>
              <th scope="col">Montante</th>
              <th scope="col">Estado</th>
              <th scope="col">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((i) => (
              <tr key={i.id}>
                <td>
                  <div className="cell-title">
                    <span className="category-icon income-icon">
                      <Landmark size={18} />
                    </span>
                    <span>
                      <strong>{i.description}</strong>
                      <small>
                        {frequencyLabel(s, i.seriesId)}
                        {i.estimated ? ' · Estimativa' : ' · Confirmado'}
                      </small>
                    </span>
                  </div>
                </td>
                <td>{dateLabel(i.due)}</td>
                <td className="amount-cell positive">
                  <Amount cents={i.amount} />
                </td>
                <td>
                  <Badge tone={i.receivedDate ? 'green' : 'neutral'}>
                    {i.receivedDate ? `Recebido · ${dateLabel(i.receivedDate)}` : 'Por receber'}
                  </Badge>
                </td>
                <td>
                  <div className="row-actions">
                    <IconButton
                      label={`Editar ${i.description}`}
                      onClick={() => open({ kind: 'income', id: i.id })}
                    >
                      <Pencil size={15} />
                    </IconButton>
                    {i.seriesId && (
                      <IconButton
                        label={`Terminar recorrência de ${i.description}`}
                        onClick={() => open({ kind: 'delete', id: i.seriesId, target: 'series' })}
                      >
                        <Repeat2 size={15} />
                      </IconButton>
                    )}
                    <IconButton
                      label={`Remover ${i.description}`}
                      onClick={() => open({ kind: 'delete', id: i.id, target: 'income' })}
                    >
                      <Trash2 size={15} />
                    </IconButton>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
      ) : (
        <Empty
          title={search ? 'Nenhum rendimento encontrado' : 'Sem rendimentos neste mês'}
          text={
            search
              ? 'Experimenta outro termo ou limpa a pesquisa.'
              : 'Regista o valor e a data prevista de cada entrada.'
          }
        />
      )}
    </Panel>
  )
}

export function Bills({ state: s, month, open, search }: ViewProps) {
  const [category, setCategory] = useState('all'),
    [status, setStatus] = useState('all'),
    [period, setPeriod] = useState('month')
  const expenses = activeExpenses(s)
  const payments = paidByExpense(s)
  const monthEnd = endOf(month)
  const asOf = today()
  const term = search.toLocaleLowerCase()
  const rows = expenses
    .filter((e) => {
      if (category !== 'all' && e.category !== category) return false
      if (!e.description.toLocaleLowerCase().includes(term)) return false
      const amount = payments.get(e.id) ?? 0
      if (period === 'month' ? !e.due.startsWith(month) : e.due > monthEnd || amount >= e.amount)
        return false
      const state = paymentStatus(s, e, amount)
      return (
        status === 'all' ||
        state === status ||
        (status === 'late' && e.due < asOf && state !== 'paid')
      )
    })
    .sort((a, b) => a.due.localeCompare(b.due))
  const byDate = new Map<string, Expense[]>()
  for (const expense of rows) {
    const group = byDate.get(expense.due)
    if (group) group.push(expense)
    else byDate.set(expense.due, [expense])
  }
  return (
    <>
      <div className="filter-bar">
        <SelectField
          aria-label="Período das despesas"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
        >
          <option value="month">Só este mês</option>
          <option value="pending">Pendentes até este mês</option>
        </SelectField>
        <SelectField
          aria-label="Filtrar por categoria"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="all">Todas as categorias</option>
          {[...new Set(expenses.map((e) => e.category))].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </SelectField>
        <SelectField
          aria-label="Filtrar por estado"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="all">Todos os estados</option>
          <option value="pending">Pendentes</option>
          <option value="partial">Parcialmente pagas</option>
          <option value="paid">Pagas</option>
          <option value="late">Em atraso</option>
        </SelectField>
        <span>
          {rows.length} {rows.length === 1 ? 'despesa' : 'despesas'} ·{' '}
          <Amount cents={sum(rows.map((e) => e.amount))} />
        </span>
      </div>
      {rows.length ? (
        Array.from(byDate, ([date, group]) => (
          <div className="bill-day" key={date}>
            <div className="day-heading">
              <span>{date.slice(8)}</span>
              <div>
                <strong>{dateLabel(date)}</strong>
                <small>
                  {group.length} {group.length === 1 ? 'despesa' : 'despesas'}
                </small>
              </div>
              <i />
            </div>
            <Panel className="table-panel bills-table-panel">
              <TableFrame label={`Despesas de ${dateLabel(date)}`} className="table-scroll">
                <thead>
                  <tr>
                    <th scope="col">Despesa</th>
                    <th scope="col">Valor</th>
                    <th scope="col">Pago / Estado</th>
                    <th scope="col">
                      <span className="sr-only">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {group.map((e) => {
                    const paidAmount = payments.get(e.id) ?? 0
                    return (
                      <tr key={e.id} role="row">
                        <td className="bill-title-cell" role="cell">
                          <div className="cell-title">
                            <CategoryIcon category={e.category} />
                            <span>
                              <strong>{e.description}</strong>
                              <small>
                                {e.category}
                                {e.cardId
                                  ? ` · Cartão ${e.installment}`
                                  : ' · ' + frequencyLabel(s, e.seriesId)}
                                {e.estimated ? ' · Estimativa' : ''}
                              </small>
                            </span>
                          </div>
                        </td>
                        <td className="amount-cell" role="cell">
                          <Amount cents={e.amount} />
                        </td>
                        <td className="bill-paid-cell" role="cell">
                          <button
                            className="payment-detail-button"
                            onClick={() => open({ kind: 'details', id: e.id })}
                          >
                            <small>
                              <Amount cents={paidAmount} /> pagos
                            </small>
                            <ExpenseBadge state={s} expense={e} paidAmount={paidAmount} />
                          </button>
                        </td>
                        <td className="bill-actions-cell" role="cell">
                          <div className="row-actions">
                            {paidAmount < e.amount && (
                              <Button
                                variant="secondary"
                                onClick={() => open({ kind: 'payment', target: e.id })}
                              >
                                <Check size={14} />
                                Registar saída
                              </Button>
                            )}
                            {!e.cardId && (
                              <IconButton
                                label={`Editar ${e.description}`}
                                onClick={() => open({ kind: 'expense', id: e.id })}
                              >
                                <Pencil size={15} />
                              </IconButton>
                            )}
                            {e.seriesId && (
                              <IconButton
                                label={`Terminar recorrência de ${e.description}`}
                                onClick={() =>
                                  open({ kind: 'delete', id: e.seriesId, target: 'series' })
                                }
                              >
                                <Repeat2 size={15} />
                              </IconButton>
                            )}
                            {!e.cardId && (
                              <IconButton
                                label={`Remover ${e.description}`}
                                onClick={() =>
                                  open({ kind: 'delete', id: e.id, target: 'expense' })
                                }
                              >
                                <Trash2 size={15} />
                              </IconButton>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </TableFrame>
            </Panel>
          </div>
        ))
      ) : (
        <Panel>
          <Empty
            title="Nenhuma despesa nesta seleção"
            text={
              search || category !== 'all' || status !== 'all' || period !== 'month'
                ? 'Ajusta os filtros ou limpa a pesquisa.'
                : 'Aqui aparecem as despesas previstas e registadas para este mês.'
            }
          />
        </Panel>
      )}
    </>
  )
}

export function Cards({ state: s, month, perspective: p, open, search, focusCard }: ViewProps) {
  const [selected, setSelected] = useState(focusCard || s.cards[0]?.id || '')
  const term = search.toLocaleLowerCase()
  const payments = paidByExpense(s)
  const cards = s.cards.filter(
      (c) =>
        (p === 'joint' || c.owner === 'shared' || c.owner === p) &&
        c.name.toLocaleLowerCase().includes(term),
    ),
    card = cards.find((c) => c.id === selected) || cards[0],
    expenses = card ? activeExpenses(s).filter((e) => e.cardId === card.id) : [],
    current = expenses.filter((e) => e.due.startsWith(month)),
    total = sum(current.map((e) => e.amount)),
    balance = (e: Expense) => e.amount - (payments.get(e.id) ?? 0),
    remaining = sum(current.map(balance)),
    used = sum(expenses.map(balance))
  return (
    <>
      {!cards.length ? (
        <Panel>
          <Empty
            title={search ? 'Nenhum cartão com esta pesquisa' : 'Ainda não há cartões'}
            text={
              search
                ? 'Experimenta outro nome ou limpa a pesquisa.'
                : 'Regista um cartão para acompanhar faturas e prestações.'
            }
          />
        </Panel>
      ) : (
        <>
          <div className="card-tabs">
            {cards.map((c) => (
              <button
                className={c.id === card.id ? 'active' : ''}
                key={c.id}
                onClick={() => setSelected(c.id)}
              >
                <CreditCard size={17} />
                <span className="card-tab-name">{c.name}</span>
                <small>{s.household.name}</small>
              </button>
            ))}
          </div>
          <div className="cards-layout">
            <Panel>
              <CardArt name={card.name} owner={s.household.name} limit={card.limit - used} />
              <div className="card-limit">
                <Progress value={used} total={card.limit} label="Limite utilizado" />
                <div>
                  <span>
                    Utilizado{' '}
                    <b>
                      <Amount cents={used} />
                    </b>
                  </span>
                  <span>
                    Limite{' '}
                    <b>
                      <Amount cents={card.limit} />
                    </b>
                  </span>
                </div>
              </div>
              <div className="card-dates">
                <span>
                  Fecho <strong>Dia {card.closingDay}</strong>
                </span>
                <span>
                  Vencimento <strong>Dia {card.dueDay}</strong>
                </span>
              </div>
              <div className="inline-actions">
                <Button variant="secondary" onClick={() => open({ kind: 'card', id: card.id })}>
                  <Pencil size={15} />
                  Editar cartão
                </Button>
                <IconButton
                  label="Remover cartão"
                  onClick={() => open({ kind: 'delete', id: card.id, target: 'card' })}
                >
                  <Trash2 size={16} />
                </IconButton>
              </div>
            </Panel>
            <Panel
              title={`Fatura de ${monthLabel(month)}`}
              action={
                <Badge tone={!total ? 'neutral' : remaining ? 'blue' : 'green'}>
                  {!total ? 'Sem compras' : remaining ? 'Por liquidar' : 'Liquidada'}
                </Badge>
              }
            >
              <div className="statement-amount">
                <Amount cents={total} />
              </div>
              <p className="muted">
                <Amount cents={total - remaining} /> pagos · <Amount cents={remaining} /> em falta
              </p>
              <div className="statement-actions">
                <Button
                  onClick={() => open({ kind: 'statement', cardId: card.id })}
                  disabled={!remaining}
                >
                  Registar pagamento
                  <Check size={16} />
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => open({ kind: 'purchase', cardId: card.id })}
                >
                  Adicionar compra
                  <Plus size={16} />
                </Button>
              </div>
              <div className="future-invoices expanded">
                {[0, 1, 2, 3].map((n) => {
                  const m = addMonth(month, n)
                  return (
                    <div key={m} className={n === 0 ? 'selected' : ''}>
                      <small>{monthLabel(m, true)}</small>
                      <strong>
                        <Amount
                          cents={sum(
                            expenses.filter((e) => e.due.startsWith(m)).map((e) => e.amount),
                          )}
                        />
                      </strong>
                      <span>{n === 0 ? 'Este mês' : 'Previsto'}</span>
                    </div>
                  )
                })}
              </div>
              <p className="note">
                Limite usado inclui todas as prestações futuras por pagar. Os valores da fatura são
                do cartão completo.
              </p>
            </Panel>
          </div>
          <Panel
            title="Compras desta fatura"
            action={<span className="muted small-text">{current.length} prestações</span>}
            className={current.length ? 'table-panel headed-table' : undefined}
          >
            {current.length ? (
              <TableFrame label="Compras desta fatura" className="table-scroll">
                <thead>
                  <tr>
                    <th scope="col">Compra</th>
                    <th scope="col">Prestação</th>
                    <th scope="col">Vencimento</th>
                    <th scope="col">Montante</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {current.map((e) => (
                    <tr key={e.id}>
                      <td>
                        <strong>{e.description}</strong>
                      </td>
                      <td>{e.installment}</td>
                      <td>{dateLabel(e.due)}</td>
                      <td className="amount-cell">
                        <Amount cents={e.amount} />
                      </td>
                      <td>
                        <ExpenseBadge state={s} expense={e} paidAmount={payments.get(e.id) ?? 0} />
                      </td>
                      <td>
                        <div className="row-actions">
                          <Button
                            variant="ghost"
                            onClick={() => open({ kind: 'details', id: e.id })}
                          >
                            Pagamentos
                          </Button>
                          <IconButton
                            label={`Remover compra ${e.description} e prestações`}
                            onClick={() =>
                              open({ kind: 'delete', id: e.purchaseId, target: 'purchase' })
                            }
                          >
                            <Trash2 size={15} />
                          </IconButton>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableFrame>
            ) : (
              <Empty
                title="Sem compras nesta fatura"
                text="As prestações futuras aparecem abaixo, com os respetivos vencimentos."
              />
            )}
          </Panel>
          <Panel title="Prestações futuras">
            <div className="future-purchase-list">
              {expenses
                .filter((e) => e.due.slice(0, 7) > month)
                .sort((a, b) => a.due.localeCompare(b.due))
                .map((e) => (
                  <div key={e.id}>
                    <span>
                      <strong>{e.description}</strong>
                      <small>
                        {dateLabel(e.due)} · Prestação {e.installment}
                      </small>
                    </span>
                    <b>
                      <Amount cents={e.amount} />
                    </b>
                    <IconButton
                      label={`Remover compra ${e.description}`}
                      onClick={() => open({ kind: 'delete', id: e.purchaseId, target: 'purchase' })}
                    >
                      <Trash2 size={14} />
                    </IconButton>
                  </div>
                ))}
              {!expenses.some((e) => e.due.slice(0, 7) > month) && (
                <p className="muted">Sem prestações futuras registadas.</p>
              )}
            </div>
          </Panel>
        </>
      )}
    </>
  )
}

export function HomeView(props: ViewProps) {
  const { state: s, month, perspective: p, open, navigate, search } = props,
    stats = summarize(s, month, p),
    homeCategories = ['Habitação', 'Água', 'Energia', 'Internet'],
    rows = activeExpenses(s).filter(
      (e) =>
        e.due.startsWith(month) && homeCategories.includes(e.category) && hasPerspective(s, e, p),
    ),
    ratio = stats.income ? (stats.home / stats.income) * 100 : 0
  const visibleRows = rows.filter((e) =>
    `${e.description} ${e.category}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
  )
  return (
    <>
      <div className="home-layout">
        <Panel title="Total mensal">
          <div className="home-big-value">
            <Amount cents={stats.home} />
            <small>/ mês</small>
          </div>
          {stats.income > 0 && (
            <>
              <div className="home-meter">
                <Progress
                  value={stats.home}
                  total={stats.income || 1}
                  color={ratio > s.household.homeTarget ? 'coral' : 'green'}
                  label="Peso dos custos da casa"
                />
                <span className="target-marker" style={{ left: `${s.household.homeTarget}%` }} />
              </div>
              <div className="home-meter-label">
                <strong>{ratio.toFixed(1).replace('.', ',')}% do rendimento</strong>
                <span>Meta {s.household.homeTarget}%</span>
              </div>
            </>
          )}
          {!stats.income && (
            <p className="note">
              Adiciona rendimentos para calcular o peso da casa e comparar com a meta de{' '}
              {s.household.homeTarget}%.
            </p>
          )}
          <p className="note">
            A perspetiva individual usa a responsabilidade dessa pessoa e o seu rendimento mensal.
          </p>
          <TextAction onClick={() => open({ kind: 'settings' })}>Ajustar a meta da casa</TextAction>
        </Panel>
        <Panel title="Distribuição por categoria">
          {homeCategories.map((c) => (
            <div className="home-category-row" key={c}>
              <CategoryIcon category={c} />
              <span>{c}</span>
              <strong>
                <Amount
                  cents={sum(rows.filter((e) => e.category === c).map((e) => expenseValue(e, p)))}
                />
              </strong>
            </div>
          ))}
        </Panel>
      </div>
      <Panel
        title="Contas da casa"
        action={<TextAction onClick={() => navigate('bills')}>Ver despesas</TextAction>}
      >
        {visibleRows.length ? (
          visibleRows.map((e) => (
            <div className="home-bill-row" key={e.id}>
              <CategoryIcon category={e.category} />
              <span>
                <strong>{e.description}</strong>
                <small>
                  Vence a {dateLabel(e.due)} · {e.estimated ? 'Estimativa' : 'Confirmado'}
                </small>
              </span>
              <b>
                <Amount cents={expenseValue(e, p)} />
              </b>
              <ExpenseBadge state={s} expense={e} />
              <IconButton
                label={`Editar ${e.description}`}
                onClick={() => open({ kind: 'expense', id: e.id })}
              >
                <Pencil size={15} />
              </IconButton>
            </div>
          ))
        ) : (
          <Empty
            title={search ? 'Nenhuma conta com esta pesquisa' : 'Sem custos de habitação'}
            text={
              search
                ? 'Pesquisa pela descrição ou categoria.'
                : 'Adiciona a renda ou prestação, condomínio, água, energia ou internet.'
            }
          />
        )}
      </Panel>
    </>
  )
}

export function Savings({ state: s, month, perspective: p, open, search }: ViewProps) {
  const goals = s.goals.filter(
    (g) =>
      (p === 'joint' || g.owner === 'shared' || g.owner === p) &&
      g.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
  )
  const contributions = s.contributions.filter(
    (c) =>
      c.date.startsWith(month) &&
      (p === 'joint' || c.person === p) &&
      `${s.goals.find((g) => g.id === c.goalId)?.name}`
        .toLocaleLowerCase()
        .includes(search.toLocaleLowerCase()),
  )
  return (
    <>
      <div className="goals-grid">
        {goals.map((g) => {
          const saved = sum(
              s.contributions
                .filter((c) => c.goalId === g.id && c.date <= today())
                .map((c) => c.amount),
            ),
            plan = s.plans.find((pl) => pl.goalId === g.id && pl.month === month)
          return (
            <Panel key={g.id}>
              <div className="goal-card-heading">
                <span className="goal-icon">
                  <Target size={23} />
                </span>
                <IconButton
                  label={`Editar objetivo ${g.name}`}
                  onClick={() => open({ kind: 'goal', id: g.id })}
                >
                  <Pencil size={16} />
                </IconButton>
              </div>
              <h3>{g.name}</h3>
              <div className="goal-card-value">
                <Amount cents={saved} />{' '}
                <small>
                  de <Amount cents={g.target} />
                </small>
              </div>
              <Progress value={saved} total={g.target} label={g.name} />
              <div className="goal-plan">
                <span>Planeado em {monthLabel(month, true)}</span>
                <strong>
                  <Amount cents={plan ? valueFor(plan.shares, p) : 0} />
                </strong>
              </div>
              <div className="inline-actions">
                <Button onClick={() => open({ kind: 'contribution', target: g.id })}>
                  Registar contribuição
                  <Plus size={16} />
                </Button>
                {plan && (
                  <Button variant="ghost" onClick={() => open({ kind: 'plan', id: plan.id })}>
                    Ajustar este mês
                  </Button>
                )}
              </div>
            </Panel>
          )
        })}
      </div>
      {!goals.length && (
        <Panel>
          <Empty
            title={search ? 'Nenhum objetivo com esta pesquisa' : 'Ainda não há objetivos'}
            text={
              search
                ? 'Tenta outro nome ou limpa a pesquisa no topo.'
                : 'Define um valor-alvo e quanto querem contribuir por mês.'
            }
          />
        </Panel>
      )}
      <Panel title="Contribuições realizadas">
        <div className="contribution-list">
          {contributions
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((c) => (
              <div key={c.id}>
                <Target size={18} aria-hidden="true" />
                <span>
                  <strong>{s.goals.find((g) => g.id === c.goalId)?.name}</strong>
                  <small>{dateLabel(c.date)}</small>
                </span>
                <b>
                  <Amount cents={c.amount} />
                </b>
                <IconButton
                  label="Corrigir contribuição"
                  onClick={() => open({ kind: 'contribution', id: c.id })}
                >
                  <Pencil size={15} />
                </IconButton>
                <IconButton
                  label="Desfazer contribuição"
                  onClick={() => open({ kind: 'delete', target: 'contribution', id: c.id })}
                >
                  <Trash2 size={15} />
                </IconButton>
              </div>
            ))}
        </div>
        {!contributions.length && (
          <Empty
            title="Ainda sem contribuições este mês."
            text="Quando transferirem o dinheiro, registem aqui. O progresso só avança com contribuições realizadas."
          />
        )}
      </Panel>
    </>
  )
}

export function Projects({ state: s, open, search }: ViewProps) {
  const term = search.toLocaleLowerCase()
  const projects = s.projects.filter((p) => p.name.toLocaleLowerCase().includes(term))
  const payments = paidByExpense(s)
  const byProject = new Map<string, Expense[]>()
  for (const expense of activeExpenses(s)) {
    if (!expense.projectId) continue
    const group = byProject.get(expense.projectId)
    if (group) group.push(expense)
    else byProject.set(expense.projectId, [expense])
  }
  return (
    <>
      {projects.map((project) => {
        const rows = byProject.get(project.id) ?? [],
          committed = sum(rows.map((e) => e.amount)),
          realized = sum(rows.map((e) => payments.get(e.id) ?? 0))
        return (
          <Panel
            title={project.name}
            key={project.id}
            action={
              <IconButton
                label={`Editar ${project.name}`}
                onClick={() => open({ kind: 'project', id: project.id })}
              >
                <Pencil size={16} />
              </IconButton>
            }
          >
            <div className="project-stats">
              <Stat label="Orçamento" value={project.budget} />
              <Stat label="Despesas previstas" value={committed} />
              <Stat label="Efetivamente pago" value={realized} />
              <Stat
                label="Margem do projeto"
                value={project.budget - committed}
                positive={committed <= project.budget}
              />
            </div>
            <Progress
              value={committed}
              total={project.budget}
              color={committed > project.budget ? 'coral' : 'blue'}
              label="Orçamento comprometido"
            />
            <div className="project-rows">
              {rows.map((e) => (
                <div key={e.id}>
                  <span>
                    <strong>{e.description}</strong>
                    <small>
                      {dateLabel(e.due)} · {e.estimated ? 'Estimativa' : 'Confirmado'}
                    </small>
                  </span>
                  <b>
                    <Amount cents={e.amount} />
                  </b>
                  <ExpenseBadge state={s} expense={e} paidAmount={payments.get(e.id) ?? 0} />
                  {(payments.get(e.id) ?? 0) < e.amount && (
                    <Button
                      variant="secondary"
                      onClick={() => open({ kind: 'payment', target: e.id })}
                    >
                      Registar pagamento
                    </Button>
                  )}
                </div>
              ))}
            </div>
            <Button
              variant="secondary"
              onClick={() => open({ kind: 'expense', target: project.id })}
            >
              Adicionar despesa ao projeto
              <Plus size={16} />
            </Button>
          </Panel>
        )
      })}
      {!projects.length && (
        <Panel>
          <Empty
            title={search ? 'Nenhum projeto com esta pesquisa' : 'Ainda não há projetos'}
            text={
              search
                ? 'Experimenta outro nome ou limpa a pesquisa.'
                : 'Define um orçamento para a obra e regista as despesas no projeto.'
            }
          />
        </Panel>
      )}
    </>
  )
}

export function History({ state: s, month, search }: ViewProps) {
  const [status, setStatus] = useState('all'),
    [category, setCategory] = useState('all')
  const term = search.toLocaleLowerCase()
  const all = cashflow(s, month, 'joint'),
    rows = all.filter(
      (f) =>
        (status === 'all' || f.state === status) &&
        (category === 'all' || f.category === category) &&
        `${f.description} ${f.category}`.toLocaleLowerCase().includes(term),
    )
  const days = Number(endOf(month).slice(8))
  const values = Array<number>(days + 1).fill(0)
  let inflow = 0
  let outflow = 0
  for (const row of rows) {
    values[Number(row.date.slice(8))] += row.amount
    if (row.amount > 0) inflow += row.amount
    else outflow -= row.amount
  }
  for (let day = 1; day <= days; day++) values[day] += values[day - 1]
  const net = inflow - outflow
  const min = Math.min(...values),
    max = Math.max(...values),
    range = max - min || 1,
    points = values
      .map((v, i) => `${(i / days) * 1000},${150 - ((v - min) / range) * 140}`)
      .join(' ')
  return (
    <>
      <div className="history-actions">
        <div className="filter-bar">
          <SelectField
            aria-label="Estado do movimento"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="all">Realizados e previstos</option>
            <option value="realized">Realizados</option>
            <option value="expected">Previstos</option>
          </SelectField>
          <SelectField
            aria-label="Categoria do movimento"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="all">Todas as categorias</option>
            {[...new Set(all.map((f) => f.category))].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </SelectField>
        </div>
        <ExportButton
          variant="secondary"
          label="Exportar CSV"
          onExport={() =>
            downloadFile(
              `conta-a-dois-${month}.csv`,
              toCSV(rows, s.household.members),
              'text/csv;charset=utf-8',
            )
          }
        />
      </div>
      {rows.length ? (
        <>
          <Panel
            title="Variação acumulada na seleção"
            action={
              <Badge tone="neutral">
                {status === 'all'
                  ? 'Realizado + previsto'
                  : status === 'realized'
                    ? 'Realizado'
                    : 'Previsto'}
              </Badge>
            }
          >
            <div className={`cash-history-chart ${net < 0 ? 'negative' : ''}`}>
              <div className="cash-history-scale" aria-hidden="true">
                <span>
                  <Amount cents={max} />
                </span>
                <span>
                  <Amount cents={Math.round((max + min) / 2)} />
                </span>
                <span>
                  <Amount cents={min} />
                </span>
              </div>
              <div className="cash-history-plot">
                <svg
                  viewBox="0 0 1000 160"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label={`Variação líquida na seleção: ${money(net)}`}
                >
                  <defs>
                    <linearGradient id="cash-history-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="currentColor" stopOpacity=".12" />
                      <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {[10, 80, 150].map((y) => (
                    <line key={y} x1="0" x2="1000" y1={y} y2={y} />
                  ))}
                  <line
                    className="flow-zero"
                    x1="0"
                    x2="1000"
                    y1={150 - ((0 - min) / range) * 140}
                    y2={150 - ((0 - min) / range) * 140}
                  />
                  <polygon points={`0,160 ${points} 1000,160`} fill="url(#cash-history-fill)" />
                  <polyline points={points} vectorEffect="non-scaling-stroke" />
                </svg>
                <div className="cash-history-dates">
                  <span>01/{month.slice(5)}</span>
                  <span>15/{month.slice(5)}</span>
                  <span>
                    {days}/{month.slice(5)}
                  </span>
                </div>
              </div>
            </div>
            <div className="flow-totals">
              <span>
                Entradas{' '}
                <b className={`positive ${money(inflow).length > 13 ? 'wide-amount' : ''}`}>
                  <Amount cents={inflow} />
                </b>
              </span>
              <span>
                Saídas{' '}
                <b>
                  <Amount cents={outflow} />
                </b>
              </span>
              <span>
                Variação líquida{' '}
                <b className={money(net).length > 13 ? 'wide-amount' : ''}>
                  <Amount cents={net} />
                </b>
              </span>
            </div>
            <p className="note">
              Valores acumulados por dia, em euros, sem saldo inicial. Os filtros aplicam-se ao
              gráfico, à lista e ao CSV.
            </p>
          </Panel>
          <Panel className="table-panel">
            <TableFrame label="Movimentos de caixa" className="table-scroll">
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Movimento</th>
                  <th scope="col">Montante</th>
                  <th scope="col">Estado</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((f) => (
                  <tr key={f.id}>
                    <td>{dateLabel(f.date)}</td>
                    <td>
                      <strong>{f.description}</strong>
                      <small>
                        {f.category} · {f.type}
                      </small>
                    </td>
                    <td className={`amount-cell ${f.amount > 0 ? 'positive' : ''}`}>
                      <Amount cents={f.amount} />
                    </td>
                    <td>
                      <Badge tone={f.state === 'realized' ? 'green' : 'neutral'}>
                        {f.state === 'realized' ? 'Realizado' : 'Previsto'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableFrame>
          </Panel>
        </>
      ) : (
        <Panel>
          <Empty
            title={all.length ? 'Nenhum movimento nesta seleção' : 'Sem movimentos neste mês'}
            text={
              all.length
                ? 'Ajusta os filtros ou limpa a pesquisa.'
                : 'As entradas e saídas aparecem aqui à medida que forem registadas.'
            }
          />
        </Panel>
      )}
    </>
  )
}
