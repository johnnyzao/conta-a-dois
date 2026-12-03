import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  House,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  X,
} from 'lucide-react'
import { EntryWordmark } from '../../src/Entry'
import { Dashboard } from '../../src/Dashboard'
import { Bills, Cards, History, HomeView, Incomes, Projects, Savings } from '../../src/Views'
import { Forms } from '../../src/Forms'
import type { DialogState } from '../../src/Forms'
import { Amount, Avatar, Button, Modal, Segmented } from '../../src/components'
import { addMonth, demoState, ensureMonth, monthLabel, paid, validateState } from '../../src/domain'
import type { Perspective, State } from '../../src/domain'
import { downloadFile } from '../../src/storage'
import { navItems } from '../../src/workspace-nav'
import portrait from '../../src/assets/entrada/retrato-a-dois.jpeg'
import type { NavigationVariant } from './main'

const views = {
  bills: Bills,
  history: History,
  incomes: Incomes,
  cards: Cards,
  home: HomeView,
  savings: Savings,
  projects: Projects,
}
type OpenPopup = 'search' | 'profile' | null

export function WorkspaceStudy({
  variant,
  openSettings = false,
}: {
  variant: NavigationVariant
  openSettings?: boolean
}) {
  const [state, setState] = useState(() => {
    const result = demoState()
    result.household.name = 'A nossa casa'
    return result
  })
  const [month, setMonth] = useState(state.startMonth)
  const [view, setView] = useState('overview')
  const [person, setPerson] = useState<Perspective>('joint')
  const [search, setSearch] = useState('')
  const [popup, setPopup] = useState<OpenPopup>(null)
  const [menu, setMenu] = useState(false)
  const [dialog, open] = useState<DialogState | null>(openSettings ? { kind: 'settings' } : null)
  const [toast, notify] = useState('')
  const [signedOut, setSignedOut] = useState(false)
  const [focusCard, setFocusCard] = useState<string>()
  const searchInput = useRef<HTMLInputElement>(null)
  const profileButton = useRef<HTMLButtonElement>(null)
  const searchButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!popup && !menu) return
    if (popup === 'search') searchInput.current?.focus()
    function dismiss(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (popup || menu) {
        setPopup(null)
        setMenu(false)
        if (popup === 'search') searchButton.current?.focus()
        else if (popup === 'profile') profileButton.current?.focus()
      }
    }
    function outside(event: PointerEvent) {
      if (popup && event.target instanceof Element && !event.target.closest('[data-study-popup]'))
        setPopup(null)
    }
    window.addEventListener('keydown', dismiss)
    window.addEventListener('pointerdown', outside)
    return () => {
      window.removeEventListener('keydown', dismiss)
      window.removeEventListener('pointerdown', outside)
    }
  }, [popup, menu])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => notify(''), 3200)
    return () => clearTimeout(timer)
  }, [toast])

  const current = navItems.find((item) => item.id === view) ?? navItems[0]
  const CurrentArea = views[view as keyof typeof views]
  const names = state.household.members.join(' & ')

  function navigate(next: string) {
    setView(next)
    setSearch('')
    setMenu(false)
    setPopup(null)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  function loadMonth(next: string) {
    setState((data) => ensureMonth(structuredClone(data), next))
    setMonth(next)
  }

  function commit(action: (next: State) => void, message = 'Alteração guardada na amostra.') {
    const next = structuredClone(state)
    action(next)
    setState(validateState(ensureMonth(next, month)))
    notify(message)
  }

  function refresh() {
    setState((data) => validateState(ensureMonth(structuredClone(data), month)))
    notify('Vista atualizada.')
  }

  function openSettingsPanel() {
    setPopup(null)
    open({ kind: 'settings' })
  }

  function exportBackup() {
    downloadFile('conta-a-dois-amostra.json', JSON.stringify(state, null, 2), 'application/json')
    setPopup(null)
  }

  const searchControl = (
    <div className="study-search-anchor" data-study-popup>
      <button
        type="button"
        className="study-icon-button study-search-button"
        aria-label="Pesquisar"
        aria-expanded={popup === 'search'}
        aria-controls="study-search"
        data-filtered={!!search || undefined}
        ref={searchButton}
        title="Pesquisar"
        onClick={() => setPopup((value) => (value === 'search' ? null : 'search'))}
      >
        <Search size={18} aria-hidden="true" />
        {variant === 'casa' && <span>Pesquisar</span>}
      </button>
      {popup === 'search' && (
        <form
          className="study-popover study-search"
          id="study-search"
          role="search"
          onSubmit={(event) => {
            event.preventDefault()
            setPopup(null)
            searchButton.current?.focus()
          }}
        >
          <label htmlFor="study-search-input">Pesquisar em {current.label}</label>
          <div>
            <Search size={16} aria-hidden="true" />
            <input
              ref={searchInput}
              id="study-search-input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Pesquisar registos…"
            />
            <button
              type="button"
              aria-label="Fechar pesquisa"
              onClick={() => {
                setPopup(null)
                searchButton.current?.focus()
              }}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </form>
      )}
    </div>
  )

  if (signedOut) {
    return (
      <div className="study-exit em-comum-ui" data-tone="espresso">
        <EntryWordmark />
        <Button onClick={() => setSignedOut(false)}>
          <ArrowLeft size={16} /> Voltar à amostra
        </Button>
      </div>
    )
  }

  const props = {
    state,
    month,
    perspective: person,
    open,
    navigate,
    search,
    motion: false,
    focusCard,
    onCardOpen: (id: string) => {
      setFocusCard(id)
      navigate('cards')
    },
  }
  const details =
    dialog?.kind === 'details' ? state.expenses.find((expense) => expense.id === dialog.id) : null

  return (
    <div
      className="em-comum-ui app-shell graphite study-workspace"
      data-tone="espresso"
      data-ec-motion="reduced"
      data-variant={variant}
    >
      {menu && (
        <button
          className="study-menu-backdrop"
          onClick={() => setMenu(false)}
          aria-label="Fechar menu"
        />
      )}
      <aside className="study-sidebar" data-open={menu || undefined}>
        <div className="study-sidebar-brand">
          <EntryWordmark />
          <button
            type="button"
            className="study-icon-button study-menu-close"
            aria-label="Fechar menu lateral"
            onClick={() => setMenu(false)}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {variant === 'area' && (
          <div className="study-sidebar-house">
            <House size={16} aria-hidden="true" />
            {state.household.name}
          </div>
        )}
        <nav aria-label="Menu lateral">
          {['Finanças', 'Casa e objetivos'].map((group) => (
            <section key={group} aria-label={group}>
              <span className="study-nav-group">{group}</span>
              {navItems
                .filter((item) => item.group === group)
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    aria-label={item.label}
                    aria-current={view === item.id ? 'page' : undefined}
                    onClick={() => navigate(item.id)}
                  >
                    <item.icon size={19} strokeWidth={1.65} aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                ))}
            </section>
          ))}
        </nav>
      </aside>
      <div className="study-app-content">
        <header className="study-topbar">
          <div className="study-topbar-context">
            <button
              className="study-icon-button study-menu-trigger"
              type="button"
              aria-label="Abrir menu"
              aria-expanded={menu}
              onClick={() => setMenu(true)}
            >
              <Menu size={20} aria-hidden="true" />
            </button>
            {variant === 'area' ? (
              <div>
                <small>{current.group}</small>
                <b>{current.label}</b>
              </div>
            ) : variant === 'casa' ? (
              <div className="study-topbar-house">
                <House size={17} aria-hidden="true" />
                <b>{state.household.name}</b>
              </div>
            ) : (
              <div className="study-breadcrumb">
                <span>{current.group}</span>
                <ChevronRight size={13} aria-hidden="true" />
                <b>{current.label}</b>
              </div>
            )}
          </div>
          {variant === 'casa' && <div className="study-topbar-center">{searchControl}</div>}
          <div className="study-topbar-actions">
            {variant !== 'casa' && searchControl}
            <button
              type="button"
              className="study-icon-button"
              aria-label="Atualizar vista"
              title="Atualizar vista"
              onClick={refresh}
            >
              <RefreshCw size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="study-icon-button"
              aria-label="Definições"
              title="Definições"
              onClick={openSettingsPanel}
            >
              <Settings2 size={18} aria-hidden="true" />
            </button>
            <div className="study-profile-anchor" data-study-popup>
              <button
                type="button"
                className="study-profile-trigger"
                aria-label="Abrir perfil"
                aria-expanded={popup === 'profile'}
                aria-controls="study-profile"
                ref={profileButton}
                onClick={() => setPopup((value) => (value === 'profile' ? null : 'profile'))}
              >
                <span className="study-profile-image">
                  <img src={portrait} alt="" />
                </span>
                <span className="study-profile-label">{names}</span>
                <ChevronDown size={14} aria-hidden="true" />
              </button>
              {popup === 'profile' && (
                <div
                  className="study-popover study-profile"
                  id="study-profile"
                  aria-label="Perfil do agregado"
                >
                  <div className="study-profile-house">
                    <strong>{names}</strong>
                    <small>{state.household.name}</small>
                  </div>
                  {(['a', 'b'] as const).map((id, index) => (
                    <button
                      type="button"
                      key={id}
                      onClick={() => {
                        setPerson(id)
                        setPopup(null)
                      }}
                    >
                      <Avatar person={id} name={state.household.members[index]} size="tiny" />
                      Ver como {state.household.members[index]}
                    </button>
                  ))}
                  <span className="study-storage">
                    <ShieldCheck size={15} aria-hidden="true" /> Dados de demonstração
                  </span>
                  <button type="button" onClick={exportBackup}>
                    <Download size={16} aria-hidden="true" /> Exportar backup
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPopup(null)
                      setSignedOut(true)
                    }}
                  >
                    <LogOut size={16} aria-hidden="true" /> Sair da amostra
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="study-app-main">
          <div className="study-page-heading">
            <h1>{current.label}</h1>
            <div className="study-heading-actions">
              <div className="study-month">
                <button
                  type="button"
                  aria-label="Mês anterior"
                  disabled={month === state.startMonth}
                  onClick={() => loadMonth(addMonth(month, -1))}
                >
                  <ChevronLeft size={15} />
                </button>
                <span>{monthLabel(month)}</span>
                <button
                  type="button"
                  aria-label="Mês seguinte"
                  onClick={() => loadMonth(addMonth(month, 1))}
                >
                  <ChevronRight size={15} />
                </button>
              </div>
              <Button onClick={() => open({ kind: 'expense' })}>
                <Plus size={15} aria-hidden="true" /> Adicionar
              </Button>
            </div>
          </div>
          <div className="study-perspective">
            <Segmented
              label="Ver por pessoa"
              choices={[
                { id: 'joint', label: 'O casal' },
                { id: 'a', label: state.household.members[0] },
                { id: 'b', label: state.household.members[1] },
              ]}
              selection={person}
              onSelect={setPerson}
            />
            {search && (
              <button className="study-clear-search" type="button" onClick={() => setSearch('')}>
                {search}
                <X size={14} aria-label="Limpar pesquisa" />
              </button>
            )}
          </div>
          {CurrentArea ? <CurrentArea {...props} /> : <Dashboard {...props} />}
        </main>
      </div>
      {details && (
        <Modal title={details.description} onClose={() => open(null)}>
          <div className="study-detail">
            <Amount cents={details.amount} />
            {paid(state, details.id) < details.amount && (
              <Button onClick={() => open({ kind: 'payment', target: details.id })}>
                Registar pagamento <ArrowRight size={14} />
              </Button>
            )}
          </div>
        </Modal>
      )}
      {dialog && !details && (
        <Forms
          dialog={dialog}
          state={state}
          month={month}
          commit={commit}
          onClose={() => open(null)}
        />
      )}
      {toast && (
        <div className="study-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}
