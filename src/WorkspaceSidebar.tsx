import { EntryWordmark } from './Entry'
import { MenuWave } from './MenuWave'
import { navItems } from './workspace-nav'

type Props = {
  view: string
  expanded: boolean
  motion?: boolean
  mobileOpen?: boolean
  onNavigate: (view: string) => void
  onToggle: () => void
  onCloseMobile?: () => void
  onExit: () => void
}

export function WorkspaceSidebar({
  view,
  expanded,
  motion = false,
  mobileOpen,
  onNavigate,
  onToggle,
  onCloseMobile,
  onExit,
}: Props) {
  const toggleLabel = expanded ? 'Recolher menu' : 'Expandir menu'
  return (
    <aside
      id="workspace-menu"
      className={mobileOpen ? 'sidebar open' : 'sidebar'}
      role={mobileOpen ? 'dialog' : undefined}
      aria-modal={mobileOpen || undefined}
      aria-label={mobileOpen ? 'Menu principal' : undefined}
    >
      <button
        type="button"
        className="brand-button"
        onClick={onExit}
        aria-label="Ir para a página inicial"
      >
        <EntryWordmark />
      </button>
      <button
        type="button"
        className="workspace-rail-toggle"
        aria-label={toggleLabel}
        title={toggleLabel}
        aria-controls="workspace-navigation"
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <MenuWave expanded={expanded} motion={motion} />
        <span className="workspace-sidebar-label">{toggleLabel}</span>
      </button>
      {onCloseMobile && (
        <button
          type="button"
          className="workspace-rail-toggle workspace-drawer-toggle"
          aria-controls="workspace-menu"
          aria-expanded={!!mobileOpen}
          onClick={onCloseMobile}
        >
          <MenuWave expanded={!!mobileOpen} motion={motion} />
          <span className="workspace-sidebar-label">Recolher menu</span>
        </button>
      )}
      <nav id="workspace-navigation" aria-label="Navegação principal">
        {['Finanças', 'Casa e objetivos'].map((group) => (
          <div className="nav-group" key={group}>
            <span className="workspace-sidebar-label">{group}</span>
            {navItems
              .filter((item) => item.group === group)
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={view === item.id ? 'active' : undefined}
                  aria-current={view === item.id ? 'page' : undefined}
                  aria-label={item.label}
                  title={expanded || mobileOpen ? undefined : item.label}
                  onClick={() => onNavigate(item.id)}
                >
                  <item.icon size={19} aria-hidden="true" />
                  <span className="workspace-sidebar-label">{item.label}</span>
                </button>
              ))}
          </div>
        ))}
      </nav>
    </aside>
  )
}
