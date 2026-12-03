import { useState } from 'react'
import { Plus, RotateCcw } from 'lucide-react'
import {
  Amount,
  Avatar,
  Badge,
  Button,
  Choice,
  Disclosure,
  Empty,
  FormField,
  IconButton,
  Metric,
  Modal,
  Notice,
  Pagination,
  Panel,
  Progress,
  Segmented,
  SelectField,
  Skeleton,
  Table,
  Tabs,
} from '../../src/components'
import { activeExpenses, demoState, parseMoney } from '../../src/domain'

const lightChoices = [
  { id: 'marfim', label: 'Marfim' },
  { id: 'espresso', label: 'Espresso' },
] as const
const perspectiveChoices = [
  { id: 'joint', label: 'O casal' },
  { id: 'a', label: 'Vanessa' },
  { id: 'b', label: 'João' },
] as const
const fixtures = activeExpenses(demoState()).slice(0, 6)

export function Catalog() {
  const [tone, setTone] = useState<'marfim' | 'espresso'>('espresso')
  const [selection, setSelection] = useState<'joint' | 'a' | 'b'>('joint')
  const [title, setTitle] = useState('')
  const [amount, setAmount] = useState('38,50')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [messageVersion, setMessageVersion] = useState(0)
  const [dialog, setDialog] = useState(false)
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)

  function announce(text: string) {
    setMessage(text)
    setMessageVersion((version) => version + 1)
  }

  return (
    <main className="em-comum-ui" data-tone={tone}>
      <div className="catalog">
        <header className="catalog-heading">
          <div>
            <h1>Componentes Em comum</h1>
            <p>Experimenta os controlos que a app pode reutilizar.</p>
          </div>
          <Segmented
            label="Superfície"
            choices={lightChoices}
            selection={tone}
            onSelect={setTone}
          />
        </header>
        <nav className="catalog-index" aria-label="Famílias de componentes">
          <a href="#acoes">Ações e escolhas</a>
          <a href="#formularios">Formulários</a>
          <a href="#feedback">Feedback</a>
          <a href="#informacao">Informação e dados</a>
        </nav>
        <div className="catalog-grid">
          <div className="catalog-card" id="acoes" data-ec-reveal="first">
            <Panel title="Ações e escolhas">
              <div className="catalog-examples">
                <div className="catalog-row">
                  <Button onClick={() => announce('Pronto para criar um registo.')}>
                    <Plus size={16} /> Adicionar
                  </Button>
                  <Button variant="secondary" onClick={() => setDialog(true)}>
                    Abrir janela
                  </Button>
                  <Button variant="ghost" disabled>
                    Exportar
                  </Button>
                  <IconButton label="Limpar aviso" onClick={() => setMessage('')}>
                    <RotateCcw size={15} />
                  </IconButton>
                </div>
                <Segmented
                  label="Perspetiva"
                  choices={perspectiveChoices}
                  selection={selection}
                  onSelect={setSelection}
                />
                <div className="catalog-row">
                  <Choice label="Apenas por pagar" />
                  <Choice label="Recorrente" mode="switch" defaultChecked />
                  <Choice label="Partilhada" mode="radio" name="scope" defaultChecked />
                  <Choice label="Pessoal" mode="radio" name="scope" />
                </div>
              </div>
            </Panel>
          </div>
          <div className="catalog-card" id="formularios" data-ec-reveal="second">
            <Panel title="Formulários">
              <form
                className="catalog-fields"
                onSubmit={(event) => {
                  event.preventDefault()
                  try {
                    const cents = parseMoney(amount)
                    if (cents <= 0) throw new Error('Indica um montante superior a zero.')
                    setError('')
                    announce(`Rascunho de «${title.trim()}» validado.`)
                  } catch (failure) {
                    setError((failure as Error).message)
                  }
                }}
              >
                <FormField label="Descrição">
                  {(attrs) => (
                    <input
                      {...attrs}
                      value={title}
                      onChange={(e) => setTitle(e.currentTarget.value)}
                      placeholder="Ex. Internet"
                      required
                    />
                  )}
                </FormField>
                <FormField label="Montante (€)" error={error}>
                  {(attrs) => (
                    <input
                      {...attrs}
                      inputMode="decimal"
                      value={amount}
                      onChange={(e) => {
                        setAmount(e.currentTarget.value)
                        setError('')
                      }}
                      required
                    />
                  )}
                </FormField>
                <FormField label="Categoria">
                  {(attrs) => (
                    <SelectField {...attrs} name="category">
                      <option>Habitação</option>
                      <option>Energia</option>
                      <option>Internet</option>
                    </SelectField>
                  )}
                </FormField>
                <FormField label="Nota" hint="Opcional">
                  {(attrs) => <textarea {...attrs} rows={2} />}
                </FormField>
                <Button type="submit">Validar rascunho</Button>
              </form>
            </Panel>
          </div>
          <div className="catalog-card" id="feedback" data-ec-reveal="third">
            <Panel title="Feedback e estados">
              <div className="catalog-examples">
                <div className="catalog-row">
                  <Avatar name="Vanessa" person="a" />
                  <Avatar name="João" person="b" />
                  <Badge tone="success">Pago</Badge>
                  <Badge tone="warning">Parcial</Badge>
                  <Badge tone="danger">Em atraso</Badge>
                </div>
                {message ? (
                  <Notice key={messageVersion} tone="success" onDismiss={() => setMessage('')}>
                    {message}
                  </Notice>
                ) : (
                  <Notice>Os exemplos desta galeria ficam na página.</Notice>
                )}
                <Button
                  variant="secondary"
                  onClick={() => announce('Rascunho de exemplo validado.')}
                >
                  Mostrar confirmação
                </Button>
                <Progress label="Limite utilizado" value={520} total={1400} />
                <Choice
                  label="Mostrar carregamento"
                  mode="switch"
                  checked={loading}
                  onChange={(e) => setLoading(e.currentTarget.checked)}
                />
                {loading ? (
                  <Skeleton label="A carregar despesas" />
                ) : (
                  <Empty
                    title="Sem despesas por pagar"
                    text="Quando houver uma conta pendente, aparece aqui."
                  />
                )}
              </div>
            </Panel>
          </div>
          <div className="catalog-card" id="informacao" data-ec-reveal="fourth">
            <Panel title="Informação e dados">
              <div className="catalog-examples">
                <Metric
                  label="Saldo previsto"
                  cents={203874}
                  detail="Depois dos compromissos do mês"
                />
                <Tabs
                  label="Informação da casa"
                  items={[
                    {
                      id: 'movimentos',
                      label: 'Movimentos',
                      content: (
                        <>
                          <Table
                            label="Exemplos de despesas"
                            rows={fixtures.slice((page - 1) * 3, page * 3)}
                            rowKey={(row) => row.id}
                            columns={[
                              { key: 'name', label: 'Despesa', cell: (row) => row.description },
                              {
                                key: 'amount',
                                label: 'Montante',
                                align: 'end',
                                cell: (row) => <Amount cents={row.amount} />,
                              },
                            ]}
                          />
                          <Pagination page={page} pages={2} onPage={setPage} />
                        </>
                      ),
                    },
                    {
                      id: 'regras',
                      label: 'Regras',
                      content: (
                        <Disclosure label="Como se calcula o saldo previsto?">
                          Parte do saldo disponível e inclui entradas pendentes, despesas por pagar
                          e a poupança planeada.
                        </Disclosure>
                      ),
                    },
                  ]}
                />
              </div>
            </Panel>
          </div>
        </div>
        {dialog && (
          <Modal
            title="Limpar rascunho?"
            subtitle="Os campos deste exemplo voltam aos valores iniciais."
            onClose={() => setDialog(false)}
          >
            <div className="catalog-dialog-actions">
              <Button variant="secondary" onClick={() => setDialog(false)}>
                Cancelar
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setTitle('')
                  setAmount('38,50')
                  setError('')
                  setDialog(false)
                  announce('Rascunho limpo.')
                }}
              >
                Limpar rascunho
              </Button>
            </div>
          </Modal>
        )}
      </div>
    </main>
  )
}
