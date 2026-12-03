import type { State } from './domain'
import {
  addExpense,
  addIncome,
  addMonth,
  addPurchase,
  allocate,
  assertActualDate,
  dayIn,
  ensureMonth,
  money,
  moneyInput,
  monthLabel,
  paid,
  parseMoney,
  payStatement,
  recordPayment,
  stopSeries,
  today,
  uid,
  categories,
  activeExpenses,
} from './domain'
import { DataForm, Modal } from './components'
import type { Field } from './ui'

export type DialogState = { kind: string; id?: string; cardId?: string; target?: string }
type Props = {
  dialog: DialogState
  state: State
  month: string
  commit: (fn: (s: State) => void, message?: string) => Promise<void>
  onClose: () => void
}
const option = (value: string, label: string) => ({ value, label })
export function Forms({ dialog: d, state: s, month, commit, onClose }: Props) {
  const actualDate = today(),
    scheduledDate = dayIn(month, Math.min(28, Number(today().slice(8))))
  const dateField = (value = scheduledDate, name = 'due', label = 'Data prevista'): Field => ({
    name,
    label,
    type: 'date',
    value,
    min: `${s.startMonth}-01`,
  })
  const amountField = (value = '', name = 'amount', label = 'Montante (€)'): Field => ({
    name,
    label,
    type: 'money',
    value,
  })
  const recurring: Field = {
    name: 'recurring',
    label: 'Frequência',
    type: 'select',
    value: 'once',
    options: [option('once', 'Pontual'), option('monthly', 'Mensal'), option('annual', 'Anual')],
    wide: true,
  }
  const frequency = (value: string) => (value === 'annual' ? 'annual' : value === 'monthly')
  const estimated: Field = {
    name: 'estimated',
    label: 'Este valor é uma estimativa',
    type: 'checkbox',
    value: 'false',
    wide: true,
  }
  let fields: Field[] = [],
    title = '',
    subtitle = '',
    submit = 'Guardar',
    onSubmit: (v: Record<string, string>) => Promise<void>
  const finish = async (fn: (s: State) => void, message = 'Registo guardado.') => {
    await commit(fn, message)
    onClose()
  }
  if (d.kind === 'income') {
    const i = s.incomes.find((i) => i.id === d.id)
    title = i ? 'Editar rendimento' : 'Adicionar rendimento'
    subtitle = i
      ? 'Esta alteração afeta apenas esta ocorrência.'
      : 'Indica a origem do rendimento e quando entra na conta conjunta.'
    fields = [
      { name: 'description', label: 'Descrição', value: i?.description || 'Ordenado', wide: true },
      amountField(i ? moneyInput(i.amount) : ''),
      dateField(i?.due),
      {
        name: 'received',
        label: 'Já foi recebido',
        type: 'checkbox',
        value: String(!!i?.receivedDate),
      },
      {
        ...dateField(i?.receivedDate || actualDate, 'receivedDate', 'Data de recebimento'),
        max: today(),
        when: (v) => v.received === 'true',
      },
      { ...estimated, value: String(i?.estimated || false) },
      ...(!i ? [recurring] : []),
    ]
    onSubmit = (v) =>
      finish(
        (n) => {
          const input = {
            description: v.description.trim(),
            person: i?.person || ('a' as const),
            amount: parseMoney(v.amount),
            due: v.due,
            receivedDate: v.received === 'true' ? v.receivedDate : undefined,
            estimated: v.estimated === 'true',
          }
          if (input.receivedDate) assertActualDate(n, input.receivedDate)
          if (i)
            Object.assign(
              n.incomes.find((x) => x.id === i.id)!,
              input,
            )
          else addIncome(n, input, frequency(v.recurring))
        },
        v.received === 'true'
          ? 'Rendimento recebido e guardado.'
          : 'Rendimento planeado e guardado.',
      )
  } else if (d.kind === 'expense') {
    const e = s.expenses.find((e) => e.id === d.id)
    title = e ? 'Editar despesa' : 'Adicionar despesa'
    subtitle = e
      ? 'Esta alteração afeta apenas esta ocorrência.'
      : 'Regista um gasto pontual ou uma despesa fixa da casa.'
    fields = [
      { name: 'description', label: 'Descrição', value: e?.description || '', wide: true },
      amountField(e ? moneyInput(e.amount) : ''),
      dateField(e?.due, 'due', 'Data prevista'),
      {
        name: 'category',
        label: 'Categoria',
        type: 'select',
        value: e?.category || 'Habitação',
        options: categories.map((c) => option(c, c)),
      },
      {
        name: 'project',
        label: 'Projeto de obras',
        type: 'select',
        required: false,
        value: e?.projectId || d.target || '',
        options: [option('', 'Sem projeto'), ...s.projects.map((p) => option(p.id, p.name))],
        wide: true,
      },
      { ...estimated, value: String(e?.estimated || false) },
      ...(!e
        ? [
            recurring,
            {
              name: 'alreadyPaid',
              label: 'Já saiu da conta',
              type: 'checkbox',
              wide: true,
            },
            {
              ...dateField(actualDate, 'paidDate', 'Data da saída'),
              max: today(),
              wide: true,
              when: (v: Record<string, string>) => v.alreadyPaid === 'true',
            },
          ]
        : []),
    ]
    onSubmit = (v) =>
      finish((n) => {
        const input = {
          description: v.description.trim(),
          amount: parseMoney(v.amount),
          due: v.due,
          category: v.category,
          scope: e?.scope ?? ('shared' as const),
          owner: e?.owner ?? ('a' as const),
          rule: e?.rule ?? { kind: 'equal' as const, a: 0 },
          estimated: v.estimated === 'true',
          projectId: v.project || undefined,
        }
        if (e) {
          const next = n.expenses.find((x) => x.id === e.id)!
          if (input.amount < paid(n, e.id))
            throw new Error(
              'O total não pode ficar abaixo do que já foi pago. Corrige primeiro os pagamentos.',
            )
          Object.assign(next, input, { shares: allocate(input.amount, e.shares) })
        } else {
          const expense = addExpense(n, input, frequency(v.recurring))
          if (v.alreadyPaid === 'true')
            recordPayment(n, expense.id, 'a', expense.amount, v.paidDate)
        }
      })
  } else if (d.kind === 'payment') {
    const payment = s.payments.find((p) => p.id === d.id),
      e = s.expenses.find((e) => e.id === (payment?.expenseId || d.target))
    if (!e) return null
    title = payment ? 'Corrigir pagamento' : 'Registar pagamento'
    subtitle = `${e.description} · ${money(e.amount - paid(s, e.id))} por pagar. Pagar não cria outra despesa.`
    fields = [
      amountField(moneyInput(payment?.amount || e.amount - paid(s, e.id))),
      {
        ...dateField(payment?.date || actualDate, 'date', 'Data do pagamento'),
        max: today(),
        wide: true,
      },
    ]
    onSubmit = (v) =>
      finish((n) => {
        if (payment) n.payments = n.payments.filter((p) => p.id !== payment.id)
        const corrected = recordPayment(
          n,
          e.id,
          payment?.person || 'a',
          parseMoney(v.amount),
          v.date,
        )
        if (payment?.bankReference) corrected.bankReference = payment.bankReference
      }, 'Pagamento registado. O saldo já foi atualizado.')
  } else if (d.kind === 'card') {
    const c = s.cards.find((c) => c.id === d.id)
    title = c ? 'Editar cartão' : 'Adicionar cartão'
    subtitle = 'Só identificação e condições. Não guardamos números de cartão.'
    fields = [
      { name: 'name', label: 'Nome do cartão', value: c?.name || '', wide: true },
      amountField(c ? moneyInput(c.limit) : '', 'limit', 'Limite (€)'),
      {
        name: 'closingDay',
        label: 'Dia de fecho',
        type: 'number',
        value: String(c?.closingDay || 20),
        min: '1',
        max: '31',
      },
      {
        name: 'dueDay',
        label: 'Dia de vencimento',
        type: 'number',
        value: String(c?.dueDay || 5),
        min: '1',
        max: '31',
      },
    ]
    onSubmit = (v) =>
      finish((n) => {
        const value = {
          name: v.name.trim(),
          owner: c?.owner ?? ('shared' as const),
          limit: parseMoney(v.limit),
          closingDay: Number(v.closingDay),
          dueDay: Number(v.dueDay),
        }
        if (c) {
          const used = activeExpenses(n)
            .filter((e) => e.cardId === c.id)
            .reduce((a, e) => a + e.amount - paid(n, e.id), 0)
          if (value.limit < used)
            throw new Error('O limite não pode ser inferior ao montante utilizado.')
          Object.assign(
            n.cards.find((x) => x.id === c.id)!,
            value,
          )
        } else n.cards.push({ id: uid(), ...value })
      })
  } else if (d.kind === 'purchase') {
    title = 'Registar compra com cartão'
    subtitle =
      'Cada prestação entra uma única vez, no mês em que a fatura vence. Sem cálculo automático de juros.'
    const card = s.cards.find((c) => c.id === d.cardId) || s.cards[0]
    fields = [
      {
        name: 'card',
        label: 'Cartão',
        type: 'select',
        value: card?.id,
        options: s.cards.map((c) => option(c.id, c.name)),
        wide: true,
      },
      { name: 'description', label: 'Descrição da compra', wide: true },
      amountField(),
      { ...dateField(actualDate, 'date', 'Data da compra'), max: today() },
      {
        name: 'installments',
        label: 'Número de prestações',
        type: 'number',
        value: '1',
        min: '1',
        max: '60',
      },
      {
        name: 'category',
        label: 'Categoria',
        type: 'select',
        value: 'Outros',
        options: categories.map((c) => option(c, c)),
      },
    ]
    onSubmit = (v) =>
      finish((n) => {
        ensureMonth(n, v.date.slice(0, 7))
        addPurchase(
          n,
          v.card,
          v.description.trim(),
          parseMoney(v.amount),
          v.date,
          Number(v.installments),
          v.category,
          'shared',
          'a',
          { kind: 'equal', a: 0 },
        )
      }, 'Compra registada e prestações distribuídas pelas faturas.')
  } else if (d.kind === 'statement') {
    const c = s.cards.find((c) => c.id === d.cardId)
    if (!c) return null
    const remaining = activeExpenses(s)
      .filter((e) => e.cardId === c.id && e.due.startsWith(month))
      .reduce((a, e) => a + e.amount - paid(s, e.id), 0)
    title = 'Registar pagamento da fatura'
    subtitle = `${c.name} · ${money(remaining)} por pagar. O pagamento é aplicado às compras desta fatura.`
    fields = [
      amountField(moneyInput(remaining)),
      { ...dateField(actualDate, 'date', 'Data do pagamento'), max: today(), wide: true },
    ]
    onSubmit = (v) =>
      finish(
        (n) => payStatement(n, c.id, month, 'a', parseMoney(v.amount), v.date),
        'Pagamento da fatura registado sem duplicar despesas.',
      )
  } else if (d.kind === 'goal') {
    const g = s.goals.find((g) => g.id === d.id)
    title = g ? 'Editar objetivo' : 'Criar objetivo de poupança'
    subtitle =
      'A contribuição planeada reduz a previsão; só a transferência realizada reduz o disponível.'
    fields = [
      { name: 'name', label: 'Para que estão a poupar?', value: g?.name || '', wide: true },
      amountField(g ? moneyInput(g.target) : '', 'target', 'Valor-alvo (€)'),
      amountField(g ? moneyInput(g.monthly) : '', 'monthly', 'Plano mensal (€)'),
    ]
    onSubmit = (v) =>
      finish(
        (n) => {
          const value = {
            name: v.name.trim(),
            target: parseMoney(v.target),
            monthly: parseMoney(v.monthly),
            owner: g?.owner ?? ('shared' as const),
          }
          if (g)
            Object.assign(
              n.goals.find((x) => x.id === g.id)!,
              value,
            )
          else n.goals.push({ id: uid(), ...value, start: month })
        },
        g
          ? 'Objetivo atualizado. Planos de meses já criados mantidos.'
          : 'Objetivo criado. O primeiro plano está pronto.',
      )
  } else if (d.kind === 'plan') {
    const p = s.plans.find((p) => p.id === d.id)
    if (!p) return null
    title = 'Ajustar plano deste mês'
    subtitle = 'Altera só este mês; o histórico e as transferências realizadas mantêm-se.'
    fields = [{ ...amountField(moneyInput(p.shares[0] + p.shares[1]), 'amount'), wide: true }]
    onSubmit = (v) =>
      finish((n) => {
        n.plans.find((x) => x.id === p.id)!.shares = [parseMoney(v.amount), 0]
      })
  } else if (d.kind === 'contribution') {
    const c = s.contributions.find((c) => c.id === d.id)
    title = c ? 'Corrigir contribuição' : 'Registar contribuição'
    subtitle = 'Regista a transferência já feita para a poupança. Não é uma nova despesa.'
    fields = [
      {
        name: 'goal',
        label: 'Objetivo',
        type: 'select',
        value: c?.goalId || d.target || s.goals[0]?.id,
        options: s.goals.map((g) => option(g.id, g.name)),
        wide: true,
      },
      amountField(c ? moneyInput(c.amount) : ''),
      {
        ...dateField(c?.date || actualDate, 'date', 'Data da transferência'),
        max: today(),
        wide: true,
      },
    ]
    onSubmit = (v) =>
      finish((n) => {
        assertActualDate(n, v.date)
        const data = {
          goalId: v.goal,
          person: c?.person || ('a' as const),
          amount: parseMoney(v.amount),
          date: v.date,
        }
        if (c)
          Object.assign(
            n.contributions.find((x) => x.id === c.id)!,
            data,
          )
        else n.contributions.push({ id: uid(), ...data })
      }, 'Contribuição registada no objetivo.')
  } else if (d.kind === 'project') {
    const p = s.projects.find((p) => p.id === d.id)
    title = p ? 'Editar projeto de obras' : 'Criar projeto de obras'
    subtitle = 'Um orçamento próprio, com despesas ligadas ao orçamento da casa.'
    fields = [
      { name: 'name', label: 'Nome do projeto', value: p?.name || '', wide: true },
      { ...amountField(p ? moneyInput(p.budget) : '', 'budget', 'Orçamento (€)'), wide: true },
    ]
    onSubmit = (v) =>
      finish((n) => {
        const data = { name: v.name.trim(), budget: parseMoney(v.budget) }
        if (p)
          Object.assign(
            n.projects.find((x) => x.id === p.id)!,
            data,
          )
        else n.projects.push({ id: uid(), ...data })
      })
  } else if (d.kind === 'settings') {
    title = 'A nossa casa'
    subtitle = 'Atualiza os nomes e a meta dos custos de habitação.'
    fields = [
      { name: 'name', label: 'Nome do agregado', value: s.household.name, wide: true },
      { name: 'a', label: 'Primeira pessoa', value: s.household.members[0] },
      { name: 'b', label: 'Segunda pessoa', value: s.household.members[1] },
      {
        name: 'homeTarget',
        label: 'Meta para custos de habitação (% do rendimento)',
        type: 'number',
        value: String(s.household.homeTarget),
        min: '1',
        max: '100',
        wide: true,
      },
    ]
    onSubmit = (v) =>
      finish((n) => {
        n.household = {
          ...n.household,
          name: v.name.trim(),
          members: [v.a.trim(), v.b.trim()],
          homeTarget: Number(v.homeTarget),
        }
      })
  } else if (d.kind === 'opening') {
    title = 'Saldo no início'
    subtitle = `Dinheiro disponível em 01/${s.startMonth.slice(5)}/${s.startMonth.slice(0, 4)}, antes dos movimentos registados. Este valor é o ponto de partida acumulado.`
    fields = [
      {
        ...amountField(
          moneyInput(s.household.opening[0] + s.household.opening[1]),
          'opening',
          'Saldo conjunto (€)',
        ),
        wide: true,
      },
    ]
    onSubmit = (v) =>
      finish((n) => {
        n.household.opening = [parseMoney(v.opening, true), 0]
      })
  } else if (d.kind === 'delete') {
    const labels: Record<string, string> = {
      series: 'Terminar recorrência?',
      income: 'Remover rendimento?',
      expense: 'Remover despesa?',
      purchase: 'Remover compra e prestações?',
      payment: 'Desfazer pagamento?',
      contribution: 'Desfazer contribuição?',
      card: 'Remover cartão?',
    }
    title = labels[d.target || ''] || 'Remover registo?'
    subtitle =
      d.target === 'series'
        ? 'Terminar a série a partir do próximo mês? Ocorrências anteriores e pagamentos ficam guardados.'
        : 'Queres remover este registo? Os saldos serão recalculados.'
    return (
      <Modal title={title} subtitle={subtitle} onClose={onClose}>
        <div className="confirm-content">
          <p>
            {d.target === 'expense'
              ? 'Uma despesa com pagamentos não pode ser removida. Corrige ou desfaz primeiro os pagamentos.'
              : ''}
          </p>
          <DataForm
            fields={[]}
            onCancel={onClose}
            submit={d.target === 'series' ? 'Terminar série' : 'Remover registo'}
            onSubmit={() =>
              finish((n) => {
                if (d.target === 'series') stopSeries(n, d.id!, month)
                if (d.target === 'income') {
                  const i = n.incomes.find((x) => x.id === d.id)!
                  i.voided = true
                }
                if (d.target === 'expense') {
                  const e = n.expenses.find((x) => x.id === d.id)!
                  if (paid(n, e.id))
                    throw new Error('Esta despesa tem pagamentos. Desfaz primeiro os pagamentos.')
                  if (e.cardId) throw new Error('Remove a compra na área Cartões.')
                  e.voided = true
                }
                if (d.target === 'purchase') {
                  const es = n.expenses.filter((e) => e.purchaseId === d.id)
                  if (es.some((e) => paid(n, e.id)))
                    throw new Error(
                      'A compra tem pagamentos. Desfaz primeiro os pagamentos das prestações.',
                    )
                  es.forEach((e) => {
                    e.voided = true
                  })
                }
                if (d.target === 'payment') n.payments = n.payments.filter((p) => p.id !== d.id)
                if (d.target === 'contribution')
                  n.contributions = n.contributions.filter((p) => p.id !== d.id)
                if (d.target === 'card') {
                  if (n.expenses.some((e) => e.cardId === d.id))
                    throw new Error('Este cartão tem histórico e deve ser conservado.')
                  n.cards = n.cards.filter((c) => c.id !== d.id)
                }
              }, 'Alteração guardada e saldos recalculados.')
            }
          />
        </div>
      </Modal>
    )
  } else return null
  return (
    <Modal title={title} subtitle={subtitle} onClose={onClose}>
      <DataForm fields={fields} onSubmit={onSubmit} onCancel={onClose} submit={submit} />
    </Modal>
  )
}

export function Onboarding({
  onSave,
  onClose,
}: {
  onSave: (v: Record<string, string>) => Promise<void>
  onClose: () => void
}) {
  const current = today().slice(0, 7)
  const startMonths = []
  for (let month = current; month >= '2020-01'; month = addMonth(month, -1)) {
    startMonths.push(option(month, monthLabel(month)))
  }
  return (
    <Modal
      className="onboarding-modal"
      title="Configurar a nossa casa"
      subtitle="Indica os dois membros, o mês inicial e o saldo da conta conjunta."
      onClose={onClose}
    >
      <DataForm
        submit="Criar a nossa casa"
        onCancel={onClose}
        onSubmit={onSave}
        fields={[
          { name: 'name', label: 'Nome da vossa casa', value: 'A nossa casa', wide: true },
          { name: 'a', label: 'Primeira pessoa' },
          { name: 'b', label: 'Segunda pessoa' },
          {
            name: 'month',
            label: 'Começar a registar a partir de',
            type: 'select',
            value: current,
            options: startMonths,
            wide: true,
          },
          {
            name: 'opening',
            label: 'Saldo inicial da conta conjunta (€)',
            type: 'money',
            value: '0',
            wide: true,
          },
        ]}
      />
    </Modal>
  )
}
