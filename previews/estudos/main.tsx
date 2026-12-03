import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowUpRight, Monitor, Smartphone } from 'lucide-react'
import '../../src/index.css'
import '../../src/graphite.css'
import '../../src/refinement.css'
import '../../src/workspace.css'
import { EntryLanding, EntryLogin, EntryWordmark } from '../../src/Entry'
import instrumentLicense from '../../src/assets/entrada/Instrument-Sans-LICENSE.txt?raw'
import geistLicense from '../../node_modules/@fontsource-variable/geist/LICENSE?raw'
import rethinkLicense from '../../node_modules/@fontsource-variable/rethink-sans/LICENSE?raw'
import bricolageLicense from '../../node_modules/@fontsource-variable/bricolage-grotesque/LICENSE?raw'
import sourceLicense from '../../node_modules/@fontsource-variable/source-sans-3/LICENSE?raw'
import { WorkspaceStudy } from './WorkspaceStudy'
import { MenuMotionStudy } from './MenuMotionStudy'
import { MonthMotionStudy } from './MonthMotionStudy'
import './study.css'

const fonts = [
  {
    id: 'instrument',
    name: 'Instrument Sans',
    family: 'Instrument Sans',
    note: 'A fonte da versão anterior.',
    license: instrumentLicense,
  },
  {
    id: 'geist',
    name: 'Geist',
    family: 'Study Geist',
    note: 'Cortes precisos, valores compactos.',
    license: geistLicense,
  },
  {
    id: 'rethink',
    name: 'Rethink Sans',
    family: 'Rethink Sans Variable',
    note: 'Curvas suaves, leitura aberta.',
    license: rethinkLicense,
  },
  {
    id: 'bricolage',
    name: 'Bricolage Grotesque',
    family: 'Study Bricolage',
    note: 'Títulos expressivos, números firmes.',
    license: bricolageLicense,
  },
  {
    id: 'source',
    name: 'Source Sans 3',
    family: 'Study Source',
    note: 'Proporções humanistas, listas legíveis.',
    license: sourceLicense,
  },
] as const

const variants = [
  { id: 'area', name: 'Área', note: 'Área à esquerda. Ações e perfil juntos na direita.' },
  { id: 'casa', name: 'Casa', note: 'Casa à esquerda. Pesquisa em botão ao centro.' },
  {
    id: 'compacta',
    name: 'Compacta',
    note: 'Menu lateral de ícones. Mais espaço para o conteúdo.',
  },
] as const
export type NavigationVariant = (typeof variants)[number]['id']

const surfaces = [
  { id: 'dashboard', name: 'Visão geral' },
  { id: 'landing', name: 'Landing' },
  { id: 'login', name: 'Login' },
  { id: 'form', name: 'Formulário' },
] as const

const params = new URLSearchParams(location.search)
const mode = params.get('vista') === 'navegacao' ? 'navegacao' : 'tipografia'
const initialFont = fonts.find((item) => item.id === (params.get('fonte') ?? 'rethink')) ?? fonts[2]
const initialVariant = variants.find((item) => item.id === params.get('variante')) ?? variants[0]
const initialSurface = surfaces.find((item) => item.id === params.get('ecra')) ?? surfaces[0]

function Workbench() {
  const [font, setFont] = useState<(typeof fonts)[number]>(initialFont)
  const [variant, setVariant] = useState<(typeof variants)[number]>(initialVariant)
  const [surface, setSurface] = useState<(typeof surfaces)[number]>(initialSurface)
  const [mobile, setMobile] = useState(params.get('dispositivo') === 'movel')
  const sample = new URLSearchParams({
    amostra: '1',
    vista: mode,
    fonte: font.id,
    variante: variant.id,
    ecra: mode === 'navegacao' ? 'dashboard' : surface.id,
  })

  function share(key: string, value: string) {
    const url = new URL(location.href)
    url.searchParams.set(key, value)
    history.replaceState(null, '', url)
  }

  return (
    <main className="study-workbench">
      <header className="study-head">
        <EntryWordmark />
        <nav aria-label="Estudos de interface">
          <a href="?vista=tipografia" aria-current={mode === 'tipografia' ? 'page' : undefined}>
            Tipografia
          </a>
          <a href="?vista=navegacao" aria-current={mode === 'navegacao' ? 'page' : undefined}>
            Topbar e menu
          </a>
          <a href="?vista=movimento">Movimento do menu</a>
          <a href="?vista=mes">Movimento do mês</a>
        </nav>
      </header>
      <section className="study-controls" aria-label="Opções da pré-visualização">
        <h1>{mode === 'tipografia' ? 'Tipografia' : 'Topbar e menu'}</h1>
        {mode === 'tipografia' ? (
          <div className="study-choices study-choices-font" role="group" aria-label="Fontes">
            {fonts.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={font.id === option.id}
                onClick={() => {
                  setFont(option)
                  share('fonte', option.id)
                }}
              >
                <strong>{option.name}</strong>
                <span className="font-value" style={{ fontFamily: option.family }}>
                  1.818,20 €
                </span>
                <small>{option.note}</small>
              </button>
            ))}
          </div>
        ) : (
          <div className="study-choices" role="group" aria-label="Propostas de navegação">
            {variants.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={variant.id === option.id}
                onClick={() => {
                  setVariant(option)
                  share('variante', option.id)
                }}
              >
                <strong>{option.name}</strong>
                <small>{option.note}</small>
              </button>
            ))}
          </div>
        )}
        <div className="study-tools">
          {mode === 'tipografia' && (
            <div className="study-pills" role="group" aria-label="Ecrã da amostra">
              {surfaces.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={surface.id === option.id}
                  onClick={() => {
                    setSurface(option)
                    share('ecra', option.id)
                  }}
                >
                  {option.name}
                </button>
              ))}
            </div>
          )}
          <div className="study-pills study-devices" role="group" aria-label="Largura da amostra">
            <button
              type="button"
              aria-pressed={!mobile}
              onClick={() => {
                setMobile(false)
                share('dispositivo', 'desktop')
              }}
            >
              <Monitor size={15} aria-hidden="true" /> Desktop
            </button>
            <button
              type="button"
              aria-pressed={mobile}
              onClick={() => {
                setMobile(true)
                share('dispositivo', 'movel')
              }}
            >
              <Smartphone size={15} aria-hidden="true" /> Telemóvel
            </button>
          </div>
          <a className="study-open" href={'?' + sample.toString()} target="_blank" rel="noreferrer">
            Abrir amostra <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </div>
      </section>
      <section
        className="study-display"
        data-mobile={mobile || undefined}
        aria-label="Pré-visualização"
      >
        <iframe
          src={'?' + sample.toString()}
          title={mode === 'tipografia' ? 'Amostra ' + font.name : 'Proposta ' + variant.name}
        />
      </section>
      {mode === 'tipografia' && (
        <a
          className="study-license"
          href={'data:text/plain;charset=utf-8,' + encodeURIComponent(font.license)}
          download={font.name + ' - OFL.txt'}
        >
          Licença da fonte
        </a>
      )}
    </main>
  )
}

function EntrySpecimen({ login }: { login: boolean }) {
  const [atLogin, setAtLogin] = useState(login)
  return atLogin ? (
    <EntryLogin
      hasReal={true}
      motion={false}
      onContinue={() => {
        const next = new URLSearchParams(location.search)
        next.set('ecra', 'dashboard')
        location.search = next.toString()
      }}
    />
  ) : (
    <EntryLanding
      motion={false}
      onEnter={(event) => {
        event.preventDefault()
        setAtLogin(true)
      }}
    />
  )
}

const mounted = createRoot(document.getElementById('root')!)
const isSample = params.get('amostra') === '1'
if (params.get('vista') === 'movimento' || params.get('vista') === 'mes') {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  document.documentElement.dataset.motion = reduced ? 'reduced' : 'full'
  mounted.render(
    params.get('vista') === 'mes' ? (
      <MonthMotionStudy initialReduced={reduced} />
    ) : (
      <MenuMotionStudy initialReduced={reduced} />
    ),
  )
} else if (isSample) {
  const workspace =
    mode === 'navegacao' || initialSurface.id === 'dashboard' || initialSurface.id === 'form'
  document.documentElement.dataset.surface = workspace ? 'app' : 'landing'
  document.documentElement.dataset.motion = 'reduced'
  document.documentElement.dataset.studySample = ''
  if (mode === 'tipografia') {
    document.documentElement.dataset.studyTypography = ''
    document.documentElement.style.setProperty('--study-type', '"' + initialFont.family + '"')
  }
  mounted.render(
    workspace ? (
      <WorkspaceStudy
        variant={mode === 'tipografia' ? 'area' : initialVariant.id}
        openSettings={mode === 'tipografia' && initialSurface.id === 'form'}
      />
    ) : (
      <EntrySpecimen login={initialSurface.id === 'login'} />
    ),
  )
} else {
  mounted.render(<Workbench />)
}
