import { useEffect, useRef, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Download,
  LogOut,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  ShieldCheck,
  X,
} from 'lucide-react'
import type { State } from './domain'
import { IconButton } from './components'
import { MenuWave } from './MenuWave'
import { nativeStorage } from './storage'
import portrait from './assets/entrada/retrato-a-dois.jpeg'

type Props = {
  household: State['household']
  group: string
  title: string
  view: string
  demo: boolean
  motion: boolean
  mobileOpen: boolean
  search: string
  onSearch: (value: string) => void
  onMenu: () => void
  onRefresh: () => void
  onSettings: () => void
  onConfigure: () => void
  onReplay?: () => void
  onBackup: () => void
  onExit: () => void
}

const searchLabels: Record<string, string> = {
  bills: 'Pesquisar despesas',
  history: 'Pesquisar movimentos',
  incomes: 'Pesquisar rendimentos',
  cards: 'Pesquisar cartões',
  home: 'Pesquisar custos da casa',
  savings: 'Pesquisar na poupança',
  projects: 'Pesquisar projetos',
}

export function WorkspaceTopbar(props: Props) {
  const [popup, setPopup] = useState<'search' | 'profile' | null>(null)
  const anchor = useRef<HTMLElement>(null)
  const searchTrigger = useRef<HTMLButtonElement>(null)
  const profileTrigger = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const searchLabel = searchLabels[props.view]
  const active = !searchLabel && popup === 'search' ? null : popup
  const replay = props.onReplay

  useEffect(() => {
    if (!active) return
    if (active === 'search') input.current?.focus()
    function dismiss(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setPopup(null)
      const trigger = active === 'search' ? searchTrigger : profileTrigger
      trigger.current?.focus()
    }
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !anchor.current?.contains(event.target)) setPopup(null)
    }
    document.addEventListener('keydown', dismiss)
    document.addEventListener('pointerdown', outside)
    return () => {
      document.removeEventListener('keydown', dismiss)
      document.removeEventListener('pointerdown', outside)
    }
  }, [active])

  function closeSearch() {
    setPopup(null)
    searchTrigger.current?.focus()
  }

  function run(action: () => void, restoreFocus = true) {
    setPopup(null)
    if (restoreFocus) profileTrigger.current?.focus()
    action()
  }

  return (
    <header
      className="app-topbar workspace-topbar"
      ref={anchor}
      data-search-open={active === 'search' || undefined}
    >
      <div className="topbar-start">
        <button
          className="workspace-icon workspace-menu-mobile"
          type="button"
          aria-label={props.mobileOpen ? 'Fechar navegação' : 'Abrir menu'}
          title={props.mobileOpen ? 'Fechar navegação' : 'Abrir menu'}
          aria-controls="workspace-menu"
          aria-expanded={props.mobileOpen}
          onClick={props.onMenu}
        >
          <MenuWave expanded={props.mobileOpen} motion={props.motion} />
        </button>
        <div className="workspace-crumb">
          <span>{props.group}</span>
          <ChevronRight size={13} aria-hidden="true" />
          <b>{props.title}</b>
        </div>
        <span className="workspace-house-mobile">{props.household.name}</span>
      </div>
      <div className="workspace-actions">
        {searchLabel && (
          <button
            className="workspace-icon workspace-search-trigger"
            type="button"
            aria-label="Pesquisar"
            title="Pesquisar"
            aria-expanded={active === 'search'}
            aria-controls="workspace-search"
            aria-description={props.search ? 'Filtro de pesquisa ativo' : undefined}
            data-filtered={!!props.search || undefined}
            ref={searchTrigger}
            onClick={() => setPopup(active === 'search' ? null : 'search')}
          >
            <Search size={18} aria-hidden="true" />
            <span aria-hidden="true">Pesquisar</span>
          </button>
        )}
        <button
          className="workspace-icon workspace-refresh"
          type="button"
          aria-label="Atualizar vista"
          onClick={props.onRefresh}
        >
          <RefreshCw size={17} aria-hidden="true" />
        </button>
        <IconButton
          label="Definições"
          onClick={() => {
            setPopup(null)
            props.onSettings()
          }}
        >
          <Settings2 size={18} aria-hidden="true" />
        </IconButton>
        <button
          className="workspace-profile-trigger"
          type="button"
          aria-label="Abrir perfil"
          title="Perfil"
          aria-controls="workspace-profile"
          aria-expanded={active === 'profile'}
          ref={profileTrigger}
          onClick={() => setPopup(active === 'profile' ? null : 'profile')}
        >
          <span className="workspace-profile-image">
            <img src={portrait} alt="" />
          </span>
          <ChevronDown size={14} aria-hidden="true" />
        </button>

        {active === 'profile' && (
          <div
            id="workspace-profile"
            className="workspace-popover workspace-profile"
            role="group"
            aria-label="Perfil do agregado"
          >
            <div className="workspace-profile-house">
              <strong>{props.household.members.join(' & ')}</strong>
              <small>{props.household.name}</small>
            </div>
            <span className="workspace-profile-status">
              <ShieldCheck size={15} aria-hidden="true" />
              {import.meta.env.DEV && props.demo
                ? 'Dados de demonstração'
                : nativeStorage
                  ? 'Guardado nesta instalação'
                  : 'Guardado neste navegador'}
            </span>
            <button type="button" onClick={() => run(props.onConfigure, false)}>
              <Settings2 size={16} aria-hidden="true" /> Configurar agregado
            </button>
            <button
              className="workspace-refresh-mobile"
              type="button"
              onClick={() => run(props.onRefresh)}
            >
              <RefreshCw size={16} aria-hidden="true" /> Atualizar vista
            </button>
            <button type="button" onClick={() => run(props.onBackup)}>
              <Download size={16} aria-hidden="true" /> Exportar backup
            </button>
            {import.meta.env.DEV && replay && (
              <button type="button" disabled={!props.motion} onClick={() => run(replay)}>
                <RotateCcw size={16} aria-hidden="true" /> Repetir animação de entrada
              </button>
            )}
            <button type="button" onClick={() => run(props.onExit, false)}>
              <LogOut size={16} aria-hidden="true" /> Voltar à página inicial
            </button>
          </div>
        )}
      </div>
      {active === 'search' && (
        <form
          role="search"
          id="workspace-search"
          className="workspace-search"
          onSubmit={(event) => {
            event.preventDefault()
            closeSearch()
          }}
        >
          <div className="workspace-search-field">
            <Search size={18} aria-hidden="true" />
            <input
              id="workspace-search-input"
              type="search"
              aria-label={searchLabel}
              ref={input}
              value={props.search}
              placeholder={searchLabel}
              autoComplete="off"
              autoCapitalize="none"
              enterKeyHint="search"
              onChange={(event) => props.onSearch(event.target.value)}
            />
            {props.search && (
              <button
                className="workspace-search-control"
                type="button"
                aria-label="Limpar pesquisa"
                onClick={() => {
                  props.onSearch('')
                  input.current?.focus()
                }}
              >
                <X size={17} aria-hidden="true" />
              </button>
            )}
          </div>
          <button
            className="workspace-search-control"
            type="button"
            aria-label="Fechar pesquisa"
            onClick={closeSearch}
          >
            <ChevronUp size={18} aria-hidden="true" />
          </button>
        </form>
      )}
    </header>
  )
}
