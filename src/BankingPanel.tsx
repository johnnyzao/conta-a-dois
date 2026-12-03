import { useEffect, useState } from 'react'
import { Landmark, Link2, Unlink } from 'lucide-react'
import { z } from 'zod'
import { bankMovements, bankStatus } from './banking-contract'
import type { BankMovement } from './banking-contract'
import { expensesToPay, importBankMovement, paymentMatches } from './banking-import'
import type { ImportAction } from './banking-import'
import {
  Amount,
  Button,
  DataForm,
  FormField,
  Modal,
  Notice,
  Pagination,
  Panel,
  SelectField,
  Table,
} from './components'
import { categories, currentMonth, dateLabel, index, money, monthLabel } from './domain'
import type { State } from './domain'
import type { Field } from './ui'
import './banking.css'

type Status = z.infer<typeof bankStatus>
type Movements = z.infer<typeof bankMovements>
type Commit = (change: (next: State) => void, message?: string) => Promise<void>

class BankRequestError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function bankRequest<T>(path: string, schema: z.ZodType<T>, method: 'GET' | 'POST' = 'POST') {
  const response = await fetch('/api/banking/' + path, {
    method,
    cache: 'no-store',
    headers: { 'X-Conta-a-Dois': 'banking' },
  })
  const data: unknown = await response.json().catch(() => undefined)
  if (!response.ok) {
    const message = z.object({ message: z.string() }).safeParse(data).data?.message
    throw new BankRequestError(
      message ?? 'Não foi possível concluir o pedido bancário.',
      response.status,
    )
  }
  const parsed = schema.safeParse(data)
  if (!parsed.success) throw new Error('Não foi possível ler a resposta do serviço bancário local.')
  return parsed.data
}

const returnMessage: Record<string, string> = {
  expired: 'O pedido de autorização expirou. Volta a ligar o Santander.',
  cancelled: 'A autorização foi cancelada.',
  failed:
    'Não foi possível concluir a autorização. Confirma se a conta está associada no Enable Banking e tenta novamente.',
}
const pageSize = 15

export function BankingPanel({
  state,
  month,
  commit,
  callbackResult,
}: {
  state: State
  month: string
  commit: Commit
  callbackResult: string
}) {
  const [status, setStatus] = useState<Status>()
  const [account, setAccount] = useState('')
  const [results, setResults] = useState<Movements>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(() =>
    Object.hasOwn(returnMessage, callbackResult) ? returnMessage[callbackResult] : '',
  )
  const [movement, setMovement] = useState<BankMovement>()
  const [disconnecting, setDisconnecting] = useState(false)
  const [page, setPage] = useState(1)

  useEffect(() => {
    let active = true
    bankRequest('status', bankStatus, 'GET').then(
      (value) => {
        if (active) setStatus(value)
      },
      (error: Error) => {
        if (active) setError(error.message)
      },
    )
    return () => {
      active = false
    }
  }, [])

  const accountId = account || status?.accounts?.[0]?.id || ''
  const imported = new Set(state.payments.map((payment) => payment.bankReference))
  const pending = results?.movements.filter((item) => !imported.has(item.reference)) ?? []
  const pages = Math.max(1, Math.ceil(pending.length / pageSize))
  const visiblePage = Math.min(page, pages)
  const visible = pending.slice((visiblePage - 1) * pageSize, visiblePage * pageSize)

  async function perform(action: 'start' | 'disconnect' | 'movements') {
    setBusy(true)
    setError('')
    let navigating = false
    try {
      if (action === 'start') {
        const { authorization } = await bankRequest('start', z.object({ authorization: z.url() }))
        const target = new URL(authorization)
        if (
          target.origin !== 'https://auth.enablebanking.com' ||
          !target.pathname.startsWith('/ais/')
        )
          throw new Error('Não foi possível confirmar o endereço de autorização.')
        window.location.assign(authorization)
        navigating = true
      } else if (action === 'disconnect') {
        setStatus(await bankRequest('disconnect', bankStatus))
        setAccount('')
        setResults(undefined)
        setDisconnecting(false)
      } else {
        const query = new URLSearchParams({ account: accountId, month })
        setResults(await bankRequest(`movements?${query}`, bankMovements))
        setPage(1)
      }
    } catch (error) {
      if (action === 'movements' && error instanceof BankRequestError && error.status === 410) {
        setStatus({ status: 'expired' })
        setAccount('')
        setResults(undefined)
      }
      setError(
        error instanceof Error ? error.message : 'Não foi possível concluir o pedido bancário.',
      )
    } finally {
      if (!navigating) setBusy(false)
    }
  }

  const connected = status?.status === 'connected'
  const setup = status?.status === 'setup'
  return (
    <Panel title="Santander" className="banking-panel">
      <p>
        {setup
          ? 'Configura o Enable Banking neste computador para ligares a tua conta.'
          : connected
            ? 'Ligação ativa para consultar saídas contabilizadas em euros.'
            : status?.status === 'expired'
              ? 'A autorização terminou. Volta a ligar a conta para consultar os movimentos.'
              : 'Liga a tua conta para importar movimentos em modo de leitura.'}
      </p>
      {error && !disconnecting && (
        <Notice tone="error" onDismiss={() => setError('')}>
          {error}
        </Notice>
      )}
      {connected ? (
        <>
          <div className="banking-actions">
            <FormField label="Conta bancária">
              {(props) => (
                <SelectField
                  {...props}
                  value={accountId}
                  disabled={busy}
                  onChange={(event) => {
                    setAccount(event.target.value)
                    setResults(undefined)
                    setError('')
                  }}
                >
                  {status.accounts?.map(({ id, label }) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </SelectField>
              )}
            </FormField>
            <div className="inline-actions">
              <Button
                disabled={busy || !accountId || month > currentMonth()}
                onClick={() => void perform('movements')}
              >
                <Landmark size={16} aria-hidden="true" />
                {busy && !disconnecting ? 'A consultar…' : 'Importar movimentos'}
              </Button>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setError('')
                  setDisconnecting(true)
                }}
              >
                <Unlink size={16} aria-hidden="true" />
                Desligar
              </Button>
            </div>
          </div>
          <small className="banking-period">Período selecionado · {monthLabel(month)}</small>
        </>
      ) : (
        status &&
        !setup && (
          <Button disabled={busy} onClick={() => void perform('start')}>
            <Link2 size={16} aria-hidden="true" />
            {busy ? 'A abrir Santander…' : 'Ligar Santander'}
          </Button>
        )
      )}
      {results && (
        <section className="banking-results" aria-label="Movimentos do Santander">
          {results.skipped > 0 && (
            <Notice>Há movimentos num formato que a Conta a Dois não consegue importar.</Notice>
          )}
          {pending.length ? (
            <>
              <Table
                label="Movimentos por rever"
                rows={visible}
                rowKey={(item) => item.reference}
                columns={[
                  {
                    key: 'description',
                    label: 'Movimento',
                    cell: (item) => (
                      <div className="banking-movement">
                        <strong>{item.description}</strong>
                        <time dateTime={item.date}>{dateLabel(item.date)}</time>
                      </div>
                    ),
                  },
                  {
                    key: 'amount',
                    label: 'Valor',
                    align: 'end',
                    cell: (item) => <Amount cents={item.amount} />,
                  },
                  {
                    key: 'action',
                    label: 'Rever',
                    align: 'end',
                    cell: (item) => (
                      <Button
                        variant="secondary"
                        onClick={() => setMovement(item)}
                        title={`Rever ${item.description}`}
                      >
                        Rever
                      </Button>
                    ),
                  },
                ]}
              />
              {pages > 1 && <Pagination page={visiblePage} pages={pages} onPage={setPage} />}
            </>
          ) : (
            <p role="status">Sem movimentos novos para rever neste mês.</p>
          )}
        </section>
      )}
      {movement && (
        <ReviewMovement
          movement={movement}
          state={state}
          commit={commit}
          onClose={() => setMovement(undefined)}
        />
      )}
      {disconnecting && (
        <Modal
          title="Desligar o Santander?"
          subtitle="A Conta a Dois deixa de consultar novos movimentos. Os registos que já guardaste continuam na aplicação."
          onClose={() => {
            if (!busy) setDisconnecting(false)
          }}
        >
          {error && <Notice tone="error">{error}</Notice>}
          <div className="form-actions">
            <Button disabled={busy} variant="secondary" onClick={() => setDisconnecting(false)}>
              Cancelar
            </Button>
            <Button disabled={busy} onClick={() => void perform('disconnect')}>
              {busy ? 'A desligar…' : 'Desligar Santander'}
            </Button>
          </div>
        </Modal>
      )}
    </Panel>
  )
}

function ReviewMovement({
  movement,
  state,
  commit,
  onClose,
}: {
  movement: BankMovement
  state: State
  commit: Commit
  onClose: () => void
}) {
  const payments = paymentMatches(state, movement)
  const expenses = expensesToPay(state, movement)
  const expenseById = new Map(state.expenses.map((expense) => [expense.id, expense]))
  const option = (value: string, label = value) => ({ value, label })
  const fields: Field[] = [
    {
      name: 'action',
      label: 'O que queres registar?',
      type: 'select',
      wide: true,
      options: [
        option('', 'Escolher ação'),
        ...(payments.length ? [option('payment', 'Associar a pagamento já registado')] : []),
        ...(expenses.length ? [option('expense', 'Pagar uma despesa existente')] : []),
        option('new', 'Criar uma despesa já paga'),
      ],
    },
    {
      name: 'payment',
      label: 'Pagamento',
      type: 'select',
      wide: true,
      when: (values) => values.action === 'payment',
      options: [
        option('', 'Escolher pagamento'),
        ...payments.map((payment) =>
          option(
            payment.id,
            `${expenseById.get(payment.expenseId)?.description} · ${state.household.members[index(payment.person)]}`,
          ),
        ),
      ],
    },
    {
      name: 'expense',
      label: 'Despesa',
      type: 'select',
      wide: true,
      when: (values) => values.action === 'expense',
      options: [
        option('', 'Escolher despesa'),
        ...expenses.map((expense) =>
          option(
            expense.id,
            `${expense.description} · ${dateLabel(expense.due)} · ${money(expense.amount)}`,
          ),
        ),
      ],
    },
    {
      name: 'description',
      label: 'Descrição',
      value: movement.description,
      wide: true,
      when: (values) => values.action === 'new',
    },
    {
      name: 'scope',
      label: 'Tipo de despesa',
      type: 'select',
      when: (values) => values.action === 'new',
      options: [
        option('', 'Escolher tipo'),
        option('shared', 'Partilhada'),
        option('personal', 'Pessoal'),
      ],
    },
    {
      name: 'category',
      label: 'Categoria',
      type: 'select',
      value: 'Outros',
      when: (values) => values.action === 'new',
      options: categories.map((name) => option(name)),
    },
    {
      name: 'person',
      label: 'Quem pagou?',
      type: 'select',
      wide: true,
      when: (values) => values.action === 'new' || values.action === 'expense',
      options: [
        option('', 'Escolher pessoa'),
        option('a', state.household.members[0]),
        option('b', state.household.members[1]),
      ],
    },
  ]
  return (
    <Modal
      title="Rever movimento"
      subtitle={`${dateLabel(movement.date)} · ${money(movement.amount)} · ${movement.description}`}
      onClose={onClose}
    >
      <DataForm
        fields={fields}
        onCancel={onClose}
        submit="Confirmar movimento"
        onSubmit={async (values) => {
          let action: ImportAction
          if (values.action === 'payment') action = { type: 'payment', paymentId: values.payment }
          else {
            const person = values.person
            if (person !== 'a' && person !== 'b') throw new Error('Escolhe quem pagou.')
            if (values.action === 'expense')
              action = { type: 'expense', person, expenseId: values.expense }
            else {
              const scope = values.scope
              if (values.action !== 'new' || (scope !== 'shared' && scope !== 'personal'))
                throw new Error('Escolhe como queres registar o movimento.')
              action = {
                type: 'new',
                person,
                scope,
                description: values.description,
                category: values.category,
              }
            }
          }
          await commit(
            (next) => importBankMovement(next, movement, action),
            action.type === 'payment'
              ? 'Movimento associado ao pagamento.'
              : 'Movimento importado.',
          )
          onClose()
        }}
      />
    </Modal>
  )
}
