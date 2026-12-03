import type { MouseEventHandler } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { FinanceScene } from './Landing'
import { Login } from './Login'
import { demoMembers } from './domain'
import { goldLinkPath, ivoryLinkPath } from './brand-mark'
import portrait from './assets/entrada/retrato-a-dois.jpeg'
import './entry.css'

export function EntryWordmark() {
  return (
    <span className="editorial-wordmark">
      <svg width="35" height="35" viewBox="8 8 48 48" fill="none" aria-hidden="true">
        <g strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round">
          <path stroke="currentColor" d={ivoryLinkPath} />
          <path stroke="var(--mark-accent, #e5bb7d)" d={goldLinkPath} />
        </g>
      </svg>
      <span>Conta a Dois</span>
    </span>
  )
}

export function EntryLanding({
  motion,
  onEnter,
  onPlayTransition,
}: {
  motion: boolean
  onEnter?: MouseEventHandler<HTMLAnchorElement>
  onPlayTransition?: () => void
}) {
  return (
    <div className="editorial editorial-landing">
      <header className="editorial-header">
        <a href="#" aria-label="Conta a Dois, início" data-entry-shared="wordmark">
          <EntryWordmark />
        </a>
        <div className="editorial-entry-actions">
          {import.meta.env.DEV && onPlayTransition && (
            <button type="button" className="editorial-play-transition" onClick={onPlayTransition}>
              Ver transição
            </button>
          )}
          <a className="editorial-enter" href="#login" onClick={onEnter}>
            Entrar <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        </div>
      </header>
      <main className="editorial-hero">
        <div className="editorial-copy">
          <h1>A conta da vossa casa</h1>
          <p>Juntem os rendimentos, acompanhem as despesas e planeiem o mês a dois.</p>
        </div>
        <div className="editorial-example">
          <figure className="editorial-photo">
            <img
              src={portrait}
              alt="Retrato em pixel art de um casal."
              fetchPriority="high"
              data-entry-shared="portrait"
            />
            <figcaption>{demoMembers.join(' e ')}</figcaption>
          </figure>
          <FinanceScene motion={motion} emphasis joint />
        </div>
      </main>
    </div>
  )
}

export function EntryLogin({
  hasReal,
  motion,
  onContinue,
  initiallyExpanded = false,
}: {
  hasReal: boolean
  motion: boolean
  onContinue: () => void
  initiallyExpanded?: boolean
}) {
  return (
    <div className="editorial">
      <div className="editorial-auth">
        <div className="editorial-auth-art">
          <img
            src={portrait}
            alt="Retrato em pixel art de um casal."
            data-entry-shared="portrait"
          />
        </div>
        <div className="editorial-auth-panel">
          <a
            className="editorial-auth-brand"
            href="#"
            aria-label="Conta a Dois, início"
            data-entry-shared="wordmark"
          >
            <EntryWordmark />
          </a>
          <Login
            hasReal={hasReal}
            motion={motion}
            onContinue={onContinue}
            initiallyExpanded={initiallyExpanded}
          />
        </div>
      </div>
    </div>
  )
}
