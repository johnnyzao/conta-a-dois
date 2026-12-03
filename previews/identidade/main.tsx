import { createRoot } from 'react-dom/client'
import { ArrowUpRight } from 'lucide-react'
import '../../src/index.css'
import { EntryWordmark } from '../../src/Entry'
import './preview.css'
import { Catalog } from './Catalog'
import { DashboardStudy } from './DashboardStudy'
import { MotionWorkbench } from './MotionWorkbench'

const pages = [
  { id: 'componentes', name: 'Componentes' },
  { id: 'em-comum', name: 'Saldo · Espresso' },
  { id: 'saldo', name: 'Saldo em primeiro' },
  { id: 'agenda', name: 'Agenda da casa' },
] as const
const requested = new URLSearchParams(location.search).get('vista')
const view =
  requested === 'saldo' || requested === 'agenda' || requested === 'em-comum'
    ? requested
    : 'componentes'

function IdentityPreview() {
  return (
    <>
      <header className="identity-preview-top">
        <a href="./" aria-label="Conta a Dois, componentes">
          <EntryWordmark />
        </a>
        <nav aria-label="Estudos de identidade">
          {pages.map(({ id, name }) => (
            <a key={id} href={`?vista=${id}`} aria-current={id === view ? 'page' : undefined}>
              {name}
            </a>
          ))}
        </nav>
        <a href="/#app/demo" className="identity-preview-current">
          Dashboard atual <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </header>
      {view === 'componentes' || view === 'em-comum' ? (
        <MotionWorkbench>
          {view === 'componentes' ? <Catalog /> : <DashboardStudy layout="em-comum" />}
        </MotionWorkbench>
      ) : (
        <DashboardStudy layout={view} />
      )}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<IdentityPreview />)
