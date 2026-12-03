import { useState } from 'react'
import { ArrowUpRight, CreditCard, Plus } from 'lucide-react'
import type { ViewProps } from './Views'
import { CardArt } from './Views'
import { activeExpenses, addMonth, cardUsed, index, monthLabel, paid, sum } from './domain'
import { Amount, Button, Progress, SelectField } from './components'

export function CardPreview({
  state: s,
  month,
  perspective,
  open,
  navigate,
  onCardOpen,
}: ViewProps) {
  const cards = s.cards.filter(
    (c) => perspective === 'joint' || c.owner === 'shared' || c.owner === perspective,
  )
  const [selected, setSelected] = useState(cards[0]?.id || '')
  const card = cards.find((c) => c.id === selected) || cards[0]
  const expenses = card ? activeExpenses(s).filter((e) => e.cardId === card.id) : []
  const current = expenses.filter((e) => e.due.startsWith(month)),
    total = sum(current.map((e) => e.amount)),
    remaining = sum(current.map((e) => e.amount - paid(s, e.id)))
  return (
    <section className="dashboard-cards dash-reveal" aria-label="Cartões e fatura">
      <header>
        <h2>
          <CreditCard size={14} />
          Cartões
        </h2>
        {card && cards.length > 1 ? (
          <div className="preview-card-select">
            <SelectField
              aria-label="Cartão na visão geral"
              value={card.id}
              onChange={(e) => setSelected(e.target.value)}
            >
              {cards.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectField>
          </div>
        ) : (
          <span>
            {cards.length} {cards.length === 1 ? 'cartão' : 'cartões'}
          </span>
        )}
      </header>
      {card ? (
        <>
          <div className="overview-card-art" data-ec-shine>
            <CardArt
              name={card.name}
              owner={
                card.owner === 'shared'
                  ? s.household.members.join(' & ')
                  : s.household.members[index(card.owner)]
              }
              limit={card.limit - cardUsed(s, card.id)}
              small
            />
          </div>
          <div className="preview-invoice">
            <div>
              <span>Fatura de {monthLabel(month, true)}</span>
              <strong>
                <Amount cents={total} />
              </strong>
            </div>
            <button
              aria-label={`Ver fatura de ${card.name}`}
              onClick={() => (onCardOpen ? onCardOpen(card.id) : navigate('cards'))}
            >
              <ArrowUpRight size={17} />
            </button>
          </div>
          <p className="preview-invoice-status">
            {total ? (
              <>
                <Amount cents={remaining} /> por pagar
              </>
            ) : (
              'Sem compras a vencer neste mês'
            )}
          </p>
          <div className="preview-limit">
            <Progress
              value={cardUsed(s, card.id)}
              total={card.limit}
              label="Limite utilizado do cartão"
            />
            <span>
              <span>
                <Amount cents={cardUsed(s, card.id)} /> utilizados
              </span>
              <b>
                de <Amount cents={card.limit} />
              </b>
            </span>
          </div>
          <div className="preview-future" aria-label="Próximas faturas">
            {[1, 2, 3].map((n) => {
              const m = addMonth(month, n)
              return (
                <div key={m}>
                  <span>{monthLabel(m, true)}</span>
                  <strong>
                    <Amount
                      cents={sum(expenses.filter((e) => e.due.startsWith(m)).map((e) => e.amount))}
                    />
                  </strong>
                </div>
              )
            })}
          </div>
          <div className="preview-card-actions">
            <Button
              variant="secondary"
              onClick={() => (onCardOpen ? onCardOpen(card.id) : navigate('cards'))}
            >
              Ver fatura
              <ArrowUpRight size={13} />
            </Button>
            <Button variant="ghost" onClick={() => open({ kind: 'purchase', cardId: card.id })}>
              <Plus size={13} />
              Compra
            </Button>
          </div>
        </>
      ) : (
        <div className="preview-card-empty">
          <p>Adiciona um cartão para acompanhar o limite e as próximas faturas.</p>
          <Button variant="secondary" onClick={() => open({ kind: 'card' })}>
            Adicionar cartão
            <Plus size={14} />
          </Button>
        </div>
      )}
    </section>
  )
}
