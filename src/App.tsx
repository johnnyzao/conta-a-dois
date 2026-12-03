import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import {
  CalendarDays,
  Landmark,
  ChevronRight,
  Plus,
  Upload,
  X,
  Check,
  Pencil,
  Trash2,
  ArrowRight,
} from 'lucide-react'
import type { Perspective, State } from './domain'
import {
  addMonth,
  currentMonth,
  dateLabel,
  emptyState,
  ensureMonth,
  money,
  monthLabel,
  paid,
  parseMoney,
  demoState,
  validateState,
} from './domain'
import {
  downloadFile,
  nativeStorage,
  readSnapshot,
  readState,
  saveState,
  storageKey,
} from './storage'
import type { Space } from './storage'
import { captureEntry, playEntry } from './entry-transition'
import {
  Amount,
  Avatar,
  Button,
  Choice,
  Empty,
  ExportButton,
  IconButton,
  Modal,
  Notice,
  Panel,
} from './components'
import { exportMessages } from './components/ExportButton'
import { syncAmountCount } from './components/amount-motion'
import { Forms, Onboarding } from './Forms'
import type { DialogState } from './Forms'
import { Bills, Cards, History, HomeView, Incomes, Projects, Savings } from './Views'
import { Dashboard } from './Dashboard'
import { useDashboardEntrance } from './dashboard-motion'
import { MonthPicker } from './MonthPicker'
import { MobileNavigation } from './MobileNavigation'
import { useMonthMotion } from './month-motion'
import { EntryLanding, EntryLogin } from './Entry'
import { navItems } from './workspace-nav'
import { WorkspaceSidebar } from './WorkspaceSidebar'
import { WorkspaceTopbar } from './WorkspaceTopbar'
import './navigation.css'

const pageTitles: Record<
  string,
  {
    title: string
    subtitle: string
    action?: { kind: DialogState['kind']; label: string }
  }
> = {
  overview: {
    title: 'Visão geral',
    subtitle: 'Rendimentos, despesas e compromissos do mês.',
  },
  bills: {
    title: 'Despesas',
    subtitle: 'Gastos previstos e registados na conta conjunta.',
    action: { kind: 'expense', label: 'Adicionar despesa' },
  },
  history: {
    title: 'Fluxo de caixa',
    subtitle: 'Entradas e saídas realizadas e previstas.',
  },
  incomes: {
    title: 'Rendimentos',
    subtitle: 'Ordenados e outras entradas da conta conjunta.',
    action: { kind: 'income', label: 'Adicionar rendimento' },
  },
  cards: {
    title: 'Cartões',
    subtitle: 'Faturas, prestações e limite disponível.',
    action: { kind: 'card', label: 'Adicionar cartão' },
  },
  home: {
    title: 'A nossa casa',
    subtitle: 'Custos de habitação e peso no rendimento.',
    action: { kind: 'expense', label: 'Adicionar custo' },
  },
  savings: {
    title: 'Poupança',
    subtitle: 'Objetivos, planos mensais e contribuições realizadas.',
    action: { kind: 'goal', label: 'Criar objetivo' },
  },
  projects: {
    title: 'Obras e projetos',
    subtitle: 'Orçamentos, despesas e pagamentos por projeto.',
    action: { kind: 'project', label: 'Novo projeto' },
  },
  settings: {
    title: 'Definições',
    subtitle: 'Dados da casa, preferências e cópias de segurança.',
  },
}
const motionPreference = 'conta-a-dois:motion-preference'
const getMotion = () => localStorage.getItem(motionPreference) !== 'reduced'
const perspective: Perspective = 'joint'
const showStudies = import.meta.env.DEV && !nativeStorage
const BankingPanel =
  import.meta.env.MODE === 'app'
    ? null
    : lazy(async () => ({
        default: (await import('./BankingPanel')).BankingPanel,
      }))

function lastMonth(start: string) {
  const end = addMonth(start, 119)
  return end < '2099-12' ? end : '2099-12'
}

function availableMonth(month: string, start: string) {
  const end = lastMonth(start)
  return month < start ? start : month > end ? end : month
}

function prepareMonth(state: State, month: string) {
  // Materializing a month only appends to these collections.
  const next = ensureMonth(
    {
      ...state,
      incomes: [...state.incomes],
      expenses: [...state.expenses],
      plans: [...state.plans],
      generated: [...state.generated],
    },
    month,
  )
  return next.incomes.length !== state.incomes.length ||
    next.expenses.length !== state.expenses.length ||
    next.plans.length !== state.plans.length ||
    next.generated.length !== state.generated.length
    ? next
    : state
}

export default function App({ initialHasReal }: { initialHasReal: boolean }) {
  const [space, setSpace] = useState<Space>('real'),
    [state, setState] = useState<State | null>(null),
    [view, setView] = useState('overview'),
    [month, setMonth] = useState(currentMonth()),
    [selectingMonth, setSelectingMonth] = useState(false),
    [dialog, setDialog] = useState<DialogState | null>(null),
    [onboarding, setOnboarding] = useState(false),
    [error, setError] = useState(''),
    [toast, setToast] = useState(''),
    [search, setSearch] = useState(''),
    [menu, setMenu] = useState(false),
    [expanded, setExpanded] = useState(() => localStorage.getItem('conta-a-dois:menu') === 'casa'),
    [isLogin, setIsLogin] = useState(() => location.hash === '#login'),
    [motion, setMotion] = useState(getMotion),
    [backup, setBackup] = useState<State | null>(null),
    [hasReal, setHasReal] = useState(initialHasReal)
  const importRef = useRef<HTMLInputElement>(null),
    stageRef = useRef<HTMLDivElement>(null),
    surfaceRef = useRef<HTMLDivElement>(null),
    headingRef = useRef<HTMLHeadingElement>(null),
    toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const entryTransition = useRef(false)
  const openAttempt = useRef(0)
  const monthInFlight = useRef(false)
  const menuTrigger = useRef<HTMLButtonElement | null>(null)
  const previewEntry = showStudies && new URLSearchParams(location.search).get('transicao') === '1'
  const [replay, setReplay] = useState(0)
  const [bankReturn, setBankReturn] = useState('')
  const showBanking =
    BankingPanel !== null &&
    !nativeStorage &&
    space === 'real' &&
    location.origin === 'http://127.0.0.1:5178'
  const hasOpenHousehold = !!state
  function openMobileMenu() {
    const trigger = document.activeElement
    menuTrigger.current = trigger instanceof HTMLButtonElement ? trigger : null
    setMenu(true)
  }
  const closeMobileMenu = useCallback(() => {
    setMenu(false)
    requestAnimationFrame(() => {
      const trigger = menuTrigger.current?.isConnected
        ? menuTrigger.current
        : document.querySelector<HTMLButtonElement>('.workspace-menu-mobile')
      trigger?.focus({ preventScroll: true })
    })
  }, [])
  useEffect(() => {
    if (!menu) return
    const current = document.querySelector<HTMLButtonElement>(
      '#workspace-menu [aria-current="page"]',
    )
    const closeButton = document.querySelector<HTMLButtonElement>('.workspace-drawer-toggle')
    const focusTarget = current ?? closeButton
    focusTarget?.focus({ preventScroll: true })
    function close(event: KeyboardEvent) {
      if (event.key === 'Escape') closeMobileMenu()
    }
    const mobile = matchMedia('(max-width: 700px)')
    function resize() {
      if (!mobile.matches) closeMobileMenu()
    }
    window.addEventListener('keydown', close)
    mobile.addEventListener('change', resize)
    return () => {
      window.removeEventListener('keydown', close)
      mobile.removeEventListener('change', resize)
    }
  }, [menu, closeMobileMenu])
  useDashboardEntrance(stageRef, `${view}:${perspective}:${!!state}:${replay}`, motion)
  useMonthMotion(stageRef, month, motion && hasOpenHousehold)
  function replayEntrance() {
    const surface = surfaceRef.current
    if (!surface || !motion) return
    surface.dataset.ecMotion = 'reduced'
    surface.getBoundingClientRect()
    surface.dataset.ecMotion = 'full'
    surface.getAnimations({ subtree: true }).forEach(syncAmountCount)
    setReplay((count) => count + 1)
  }
  useEffect(() => {
    document.documentElement.dataset.surface = hasOpenHousehold ? 'app' : 'landing'
  }, [hasOpenHousehold])
  function showToast(message: string) {
    setToast(message)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 4200)
  }
  useEffect(() => () => clearTimeout(toastTimer.current), [])
  async function load(target: Space) {
    const attempt = ++openAttempt.current
    if (!showStudies && target === 'demo') {
      history.replaceState(null, '', '#login')
      setIsLogin(true)
      setState(null)
      setDialog(null)
      setOnboarding(false)
      return
    }
    try {
      let next = await readState(target)
      if (attempt !== openAttempt.current) return
      if (!next) {
        if (target === 'real') {
          setOnboarding(true)
          return
        }
        if (!import.meta.env.DEV) return
        next = await saveState('demo', demoState(), null)
      }
      const selected = availableMonth(currentMonth(), next.startMonth)
      const updated = prepareMonth(next, selected)
      if (updated !== next) next = await saveState(target, updated, next.revision)
      if (attempt !== openAttempt.current) return
      setState(next)
      setSpace(target)
      setMonth(selected)
      const url = new URL(location.href)
      const bankResult = target === 'real' ? url.searchParams.get('santander') : null
      setBankReturn(bankResult ?? '')
      setView(bankResult ? 'settings' : 'overview')
      if (bankResult) {
        url.searchParams.delete('santander')
        history.replaceState(null, '', url)
      }
      setSearch('')
      setError('')
      setMenu(false)
      if (location.hash !== `#app/${target}`) history.pushState(null, '', `#app/${target}`)
    } catch (e) {
      if (attempt !== openAttempt.current) return
      setError(e instanceof Error ? e.message : 'Não foi possível abrir os dados.')
      setState(null)
    }
  }
  useEffect(() => {
    function cancelOpening() {
      ++openAttempt.current
    }
    function route() {
      const login = location.hash === '#login'
      setIsLogin(login)
      const target = location.hash.match(/^#app\/(real|demo)$/)?.[1] as Space | undefined
      if (target) void load(target)
      else {
        cancelOpening()
        setState(null)
        setOnboarding(false)
        if (login) window.scrollTo({ top: 0, behavior: 'instant' })
      }
    }
    route()
    window.addEventListener('hashchange', route)
    return () => {
      cancelOpening()
      window.removeEventListener('hashchange', route)
    }
  }, [])
  useEffect(() => {
    function changed(e: StorageEvent) {
      if (e.key === storageKey(space) && state)
        setError('Os dados foram alterados noutra janela. Recarrega a página antes de continuar.')
    }
    window.addEventListener('storage', changed)
    return () => window.removeEventListener('storage', changed)
  }, [space, state])
  useLayoutEffect(() => {
    document.documentElement.dataset.motion = motion ? 'full' : 'reduced'
    if (motion) surfaceRef.current?.getAnimations({ subtree: true }).forEach(syncAmountCount)
  }, [motion])
  function toggleMotion() {
    localStorage.setItem(motionPreference, motion ? 'reduced' : 'full')
    setMotion(!motion)
  }
  function enterLogin(event: MouseEvent<HTMLAnchorElement>) {
    if (
      (!motion && !previewEntry) ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return

    event.preventDefault()
    void animateLogin()
  }
  async function animateLogin() {
    if (entryTransition.current) return
    entryTransition.current = true
    const from = location.href
    const root = document.documentElement
    const shared = captureEntry()
    let entered = false
    const showLogin = () => {
      if (location.href !== from) return
      history.pushState(null, '', '#login')
      window.scrollTo({ top: 0, behavior: 'instant' })
      flushSync(() => setIsLogin(true))
      entered = true
    }
    try {
      if (document.startViewTransition && !('ContaADoisNative' in window)) {
        root.dataset.entryTransition = 'login'
        let transition: ViewTransition | undefined
        try {
          transition = document.startViewTransition(showLogin)
        } catch {
          // Some WebViews expose the API without supporting snapshots in this view.
        }
        if (transition) {
          const finished = transition.finished.catch(() => {})
          const ready = await transition.ready.then(
            () => true,
            () => false,
          )
          if (ready) {
            await finished
            return
          }
          await transition.updateCallbackDone.catch(() => {})
        }
      }
      if (!entered) showLogin()
      delete root.dataset.entryTransition
      if (entered && location.hash === '#login') await playEntry(shared)
    } finally {
      entryTransition.current = false
      delete root.dataset.entryTransition
    }
  }
  async function commit(fn: (next: State) => void, message = 'Registo guardado.') {
    if (!state) throw new Error('Abre primeiro o agregado.')
    const attempt = openAttempt.current
    const next = structuredClone(state)
    fn(next)
    const latest = [...next.generated].sort().at(-1) || month
    ensureMonth(next, latest > month ? latest : month)
    const saved = await saveState(space, next, state.revision)
    if (attempt !== openAttempt.current) return
    setState(saved)
    showToast(message)
  }
  function navigate(next: string) {
    if (next !== 'settings') setBankReturn('')
    setView(next)
    setSearch('')
    setMenu(false)
    window.scrollTo({ top: 0, behavior: 'instant' })
    if (menu) requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }))
  }
  function toggleMenu() {
    const next = !expanded
    setExpanded(next)
    localStorage.setItem('conta-a-dois:menu', next ? 'casa' : 'compacta')
  }
  async function refresh() {
    const attempt = openAttempt.current
    try {
      const latest = await readState(space)
      if (attempt !== openAttempt.current) return
      if (!latest) throw new Error('Não foi possível abrir os dados guardados.')
      const selected = availableMonth(month, latest.startMonth)
      const next = prepareMonth(latest, selected)
      const saved = next === latest ? latest : await saveState(space, next, latest.revision)
      if (attempt !== openAttempt.current) return
      setState(saved)
      setMonth(selected)
      setError('')
      replayEntrance()
      showToast('Vista atualizada.')
    } catch (error) {
      if (attempt !== openAttempt.current) return
      setError(error instanceof Error ? error.message : 'Não foi possível atualizar a vista.')
    }
  }
  async function selectMonth(next: string) {
    if (
      !state ||
      monthInFlight.current ||
      next === month ||
      next !== availableMonth(next, state.startMonth)
    )
      return
    const attempt = openAttempt.current
    try {
      const updated = prepareMonth(state, next)
      if (updated !== state) {
        monthInFlight.current = true
        setSelectingMonth(true)
        const saved = await saveState(space, updated, state.revision)
        if (attempt !== openAttempt.current) return
        setState(saved)
      }
      setMonth(next)
      setSearch('')
    } catch (e) {
      if (attempt !== openAttempt.current) return
      setError((e as Error).message)
    } finally {
      monthInFlight.current = false
      setSelectingMonth(false)
    }
  }
  async function createHouse(v: Record<string, string>) {
    const next = emptyState([v.a.trim(), v.b.trim()], v.month)
    next.household.name = v.name.trim()
    next.household.opening = [parseMoney(v.opening, true), 0]
    const selected = availableMonth(currentMonth(), next.startMonth)
    ensureMonth(next, selected)
    const saved = await saveState('real', next, null)
    setOnboarding(false)
    setState(saved)
    setSpace('real')
    setMonth(selected)
    setHasReal(true)
    if (location.hash !== '#app/real') history.pushState(null, '', '#app/real')
    showToast('Casa configurada. Podes adicionar os rendimentos.')
  }
  function exit() {
    ++openAttempt.current
    setState(null)
    setIsLogin(false)
    setDialog(null)
    setMenu(false)
    history.pushState(null, '', location.pathname + location.search)
    window.scrollTo(0, 0)
  }
  async function importBackup(file: File) {
    try {
      if (file.size > 10_000_000) throw new Error('O ficheiro excede 10 MB.')
      setBackup(validateState(JSON.parse(await file.text())))
      setDialog({ kind: 'restore' })
    } catch (e) {
      setError(`Backup inválido: ${(e as Error).message}`)
    } finally {
      if (importRef.current) importRef.current.value = ''
    }
  }
  const open = (d: DialogState) => setDialog(d)
  const exportBackup = async () => {
    if (!state) return 'canceled' as const
    return downloadFile(
      `conta-a-dois-${space}-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(state, null, 2),
      'application/json',
    )
  }
  const exportFromProfile = async () => {
    try {
      const result = await exportBackup()
      if (result !== 'canceled') showToast(exportMessages[result])
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível exportar o ficheiro.')
    }
  }
  const currentTitle = pageTitles[view] || pageTitles.overview
  const primaryAction = currentTitle.action
  const props = state
    ? {
        state,
        month,
        perspective,
        open,
        navigate,
        search,
        motion,
      }
    : null
  return (
    <div
      ref={surfaceRef}
      className={state || onboarding ? 'em-comum-ui' : undefined}
      data-tone={state || onboarding ? 'espresso' : undefined}
      data-ec-motion={(state || onboarding) && motion ? 'full' : 'reduced'}
    >
      {!state ? (
        <>
          {isLogin ? (
            <EntryLogin hasReal={hasReal} motion={motion} onContinue={() => load('real')} />
          ) : (
            <EntryLanding
              motion={motion}
              onEnter={enterLogin}
              onPlayTransition={
                showStudies && !motion && !previewEntry ? () => void animateLogin() : undefined
              }
            />
          )}
          {error && (
            <div className="landing-error" role="alert">
              <strong>Não foi possível abrir os dados.</strong>
              <p>{error}</p>
              <ExportButton
                variant="secondary"
                label="Descarregar dados para recuperação"
                onExport={async () =>
                  downloadFile(
                    'conta-a-dois-recuperacao.json',
                    (await readSnapshot('real')) || '{}',
                    'application/json',
                  )
                }
              />
              <IconButton label="Fechar erro" onClick={() => setError('')}>
                <X size={17} />
              </IconButton>
            </div>
          )}
        </>
      ) : (
        <div className="app-shell graphite workspace-shell" data-menu-expanded={expanded}>
          {menu && (
            <button
              className="sidebar-backdrop"
              aria-hidden="true"
              tabIndex={-1}
              onClick={closeMobileMenu}
            />
          )}
          <WorkspaceSidebar
            view={view}
            expanded={expanded}
            motion={motion}
            mobileOpen={menu}
            onNavigate={navigate}
            onToggle={toggleMenu}
            onCloseMobile={closeMobileMenu}
            onExit={exit}
          />
          <div className="app-content" inert={menu}>
            <WorkspaceTopbar
              household={state.household}
              group={navItems.find((item) => item.id === view)?.group ?? state.household.name}
              title={currentTitle.title}
              view={view}
              demo={space === 'demo'}
              motion={motion}
              mobileOpen={menu}
              search={search}
              onSearch={setSearch}
              onMenu={openMobileMenu}
              onRefresh={refresh}
              onSettings={() => navigate('settings')}
              onConfigure={() => open({ kind: 'settings' })}
              onReplay={showStudies ? replayEntrance : undefined}
              onBackup={() => void exportFromProfile()}
              onExit={exit}
            />
            {import.meta.env.DEV && space === 'demo' && (
              <div className="demo-banner">
                <span>
                  <span />
                  Estás na demonstração. Estes dados são fictícios e estão separados dos teus.
                </span>
                <button onClick={() => (hasReal ? load('real') : setOnboarding(true))}>
                  {hasReal ? 'Abrir a nossa casa' : 'Criar a nossa casa'}
                  <ArrowRight size={14} />
                </button>
              </div>
            )}
            <main className="app-main">
              <div className="page-heading">
                <div>
                  <h1 ref={headingRef} tabIndex={-1}>
                    {currentTitle.title}
                  </h1>
                  <p>{currentTitle.subtitle}</p>
                </div>
                {(view !== 'settings' || showBanking) && (
                  <div className="page-actions">
                    <MonthPicker
                      value={month}
                      min={state.startMonth}
                      max={lastMonth(state.startMonth)}
                      disabled={selectingMonth}
                      motion={motion}
                      onChange={selectMonth}
                    />
                    {primaryAction ? (
                      <Button
                        className="page-primary"
                        onClick={() => open({ kind: primaryAction.kind })}
                      >
                        <Plus size={17} aria-hidden="true" />
                        {primaryAction.label}
                      </Button>
                    ) : (
                      view !== 'settings' && (
                        <Button className="quick-add" onClick={() => open({ kind: 'quick' })}>
                          <Plus size={17} aria-hidden="true" />
                          Adicionar
                        </Button>
                      )
                    )}
                  </div>
                )}
              </div>
              {error && (
                <div className="error-banner" role="alert">
                  <span>{error}</span>
                  <Button variant="secondary" onClick={() => location.reload()}>
                    Recarregar
                  </Button>
                  <IconButton label="Fechar aviso" onClick={() => setError('')}>
                    <X size={17} />
                  </IconButton>
                </div>
              )}
              <div ref={stageRef} className="view-content" key={view}>
                {props &&
                  (view === 'overview' ? (
                    <Dashboard {...props} />
                  ) : view === 'bills' ? (
                    <Bills {...props} />
                  ) : view === 'incomes' ? (
                    <Incomes {...props} />
                  ) : view === 'cards' ? (
                    <Cards {...props} />
                  ) : view === 'home' ? (
                    <HomeView {...props} />
                  ) : view === 'savings' ? (
                    <Savings {...props} />
                  ) : view === 'projects' ? (
                    <Projects {...props} />
                  ) : view === 'history' ? (
                    <History {...props} />
                  ) : (
                    <>
                      <div className="settings-grid">
                        <Panel title="Membros da casa">
                          <div className="settings-people">
                            {state.household.members.map((name, i) => (
                              <div key={i}>
                                <Avatar person={i ? 'b' : 'a'} name={name} />
                                <strong>{name}</strong>
                              </div>
                            ))}
                          </div>
                          <Button variant="secondary" onClick={() => open({ kind: 'settings' })}>
                            Editar a nossa casa
                            <Pencil size={15} />
                          </Button>
                        </Panel>
                        <Panel title="Saldo inicial">
                          <strong className="settings-opening">
                            <Amount
                              cents={state.household.opening[0] + state.household.opening[1]}
                            />
                          </strong>
                          <p>
                            Saldo disponível no início de {monthLabel(state.startMonth)}, antes dos
                            primeiros movimentos.
                          </p>
                          <Button variant="secondary" onClick={() => open({ kind: 'opening' })}>
                            Ajustar saldo inicial
                            <Pencil size={15} />
                          </Button>
                        </Panel>
                        <Panel title="Cópias de segurança">
                          <p>
                            {nativeStorage
                              ? 'Os registos são guardados neste dispositivo.'
                              : 'Os registos ficam no armazenamento deste navegador.'}{' '}
                            Guarda uma cópia JSON para recuperar os dados ou mudar de dispositivo.
                          </p>
                          <div className="inline-actions">
                            <ExportButton label="Exportar backup" onExport={exportBackup} />
                            <Button variant="secondary" onClick={() => importRef.current?.click()}>
                              <Upload size={16} />
                              Restaurar backup
                            </Button>
                          </div>
                          <input
                            className="sr-only"
                            aria-label="Ficheiro JSON de backup"
                            type="file"
                            accept=".json,application/json"
                            ref={importRef}
                            onChange={(e) => {
                              if (e.target.files?.[0]) void importBackup(e.target.files[0])
                            }}
                          />
                        </Panel>
                        <Panel title="Preferências">
                          <Choice
                            mode="switch"
                            label="Animações da interface"
                            checked={motion}
                            onChange={toggleMotion}
                          />
                        </Panel>
                      </div>
                      {showBanking && BankingPanel && (
                        <Suspense fallback={<p role="status">A abrir a ligação ao Santander…</p>}>
                          <BankingPanel
                            key={month}
                            state={state}
                            month={month}
                            commit={commit}
                            callbackResult={bankReturn}
                          />
                        </Suspense>
                      )}
                      {showStudies && (
                        <Panel title="Demonstração separada">
                          <p>
                            {space === 'demo'
                              ? 'Estás a experimentar dados fictícios. Podes repor o exemplo sem alterar os dados da vossa casa.'
                              : 'Experimenta as funcionalidades com dados fictícios, num espaço separado dos vossos registos.'}
                          </p>
                          <Button
                            variant="secondary"
                            onClick={() =>
                              space === 'demo' ? open({ kind: 'resetDemo' }) : load('demo')
                            }
                          >
                            {space === 'demo' ? 'Repor demonstração' : 'Abrir demonstração'}
                          </Button>
                        </Panel>
                      )}
                    </>
                  ))}
              </div>
            </main>
            <MobileNavigation
              view={view}
              menu={menu}
              motion={motion}
              onNavigate={navigate}
              onAdd={() => open({ kind: 'quick' })}
              onMenu={openMobileMenu}
            />
          </div>
        </div>
      )}
      {onboarding && <Onboarding onClose={() => setOnboarding(false)} onSave={createHouse} />}
      {state &&
        dialog &&
        (dialog.kind === 'quick' ? (
          <Modal
            title="Adicionar registo"
            subtitle="Escolhe o tipo de movimento."
            onClose={() => setDialog(null)}
          >
            <div className="quick-actions">
              {[
                {
                  kind: 'income',
                  label: 'Rendimento',
                  text: 'Um ordenado ou outra entrada',
                  icon: Landmark,
                },
                {
                  kind: 'expense',
                  label: 'Despesa',
                  text: 'Um gasto pontual ou fixo',
                  icon: CalendarDays,
                },
              ].map((a) => (
                <button key={a.kind} onClick={() => open({ kind: a.kind })}>
                  <span>
                    <a.icon size={21} />
                  </span>
                  <div>
                    <strong>{a.label}</strong>
                    <small>{a.text}</small>
                  </div>
                  <ChevronRight size={17} />
                </button>
              ))}
            </div>
          </Modal>
        ) : dialog.kind === 'details' ? (
          (() => {
            const e = state.expenses.find((e) => e.id === dialog.id)!
            const payments = state.payments.filter((p) => p.expenseId === e.id)
            return (
              <Modal
                title={e.description}
                subtitle={`Total ${money(e.amount)} · ${money(e.amount - paid(state, e.id))} por pagar`}
                onClose={() => setDialog(null)}
              >
                <div className="payment-details">
                  {payments.map((p) => (
                    <div className="detail-payment" key={p.id}>
                      <Check aria-hidden="true" size={16} />
                      <span>
                        <strong>
                          <Amount cents={p.amount} />
                        </strong>
                        <small>{dateLabel(p.date)}</small>
                      </span>
                      <IconButton
                        label="Corrigir pagamento"
                        onClick={() => open({ kind: 'payment', id: p.id })}
                      >
                        <Pencil size={15} />
                      </IconButton>
                      <IconButton
                        label="Desfazer pagamento"
                        onClick={() => open({ kind: 'delete', id: p.id, target: 'payment' })}
                      >
                        <Trash2 size={15} />
                      </IconButton>
                    </div>
                  ))}
                  {!payments.length && (
                    <Empty
                      title="Ainda sem pagamentos."
                      text="Regista o valor e a data sempre que houver uma saída da conta."
                    />
                  )}
                  {paid(state, e.id) < e.amount && (
                    <Button onClick={() => open({ kind: 'payment', target: e.id })}>
                      Registar pagamento
                      <Plus size={15} />
                    </Button>
                  )}
                </div>
              </Modal>
            )
          })()
        ) : dialog.kind === 'restore' ? (
          <Modal
            title="Restaurar esta cópia?"
            subtitle="Esta ação substitui os dados do espaço que está aberto. Exporta primeiro um backup se os quiseres conservar."
            onClose={() => {
              setDialog(null)
              setBackup(null)
            }}
          >
            <div className="restore-content">
              <strong>{backup?.household.name}</strong>
              <p>
                {backup?.household.members.join(' & ')} · {backup?.expenses.length} despesas ·{' '}
                {backup?.payments.length} pagamentos
              </p>
              <div className="inline-actions">
                <ExportButton
                  variant="secondary"
                  label="Exportar dados atuais"
                  onExport={exportBackup}
                />
                <Button
                  onClick={async () => {
                    try {
                      if (backup) {
                        await commit((n) => Object.assign(n, backup), 'Backup restaurado.')
                        setMonth(backup.startMonth)
                        setDialog(null)
                        setBackup(null)
                      }
                    } catch (e) {
                      setError((e as Error).message)
                      setDialog(null)
                    }
                  }}
                >
                  Substituir e restaurar
                </Button>
              </div>
            </div>
          </Modal>
        ) : import.meta.env.DEV && dialog.kind === 'resetDemo' ? (
          <Modal
            title="Repor os dados do exemplo?"
            subtitle="Só a demonstração será reposta. Os dados reais ficam guardados no seu espaço separado."
            onClose={() => setDialog(null)}
          >
            <div className="restore-content">
              <Button
                onClick={async () => {
                  try {
                    const demo = demoState()
                    await commit((n) => Object.assign(n, demo), 'Demonstração reposta.')
                    setMonth(currentMonth())
                    setDialog(null)
                  } catch (e) {
                    setError((e as Error).message)
                  }
                }}
              >
                Repor demonstração
              </Button>
            </div>
          </Modal>
        ) : (
          <Forms
            key={`${dialog.kind}:${dialog.id || dialog.target || ''}`}
            dialog={dialog}
            state={state}
            month={month}
            commit={commit}
            onClose={() => setDialog(null)}
          />
        ))}
      {toast && (
        <div className="toast" key={toast}>
          <Notice tone="success">{toast}</Notice>
        </div>
      )}
    </div>
  )
}
