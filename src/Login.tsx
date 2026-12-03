import { useEffect, useId, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, House, Monitor } from 'lucide-react'
import { Brand } from './ui'
import { nativeStorage } from './storage'
import './login.css'

const metalShapes = [
  'M65 69 C65 54.6 76.6 43 91 43 H261 C275.4 43 287 54.6 287 69 C287 69 284 69 281 69 C245 69 208 69 196 69 C184 69 179 69 176 69 C173 69 168 69 156 69 C144 69 107 69 71 69 C68 69 65 69 65 69 Z',
  'M71 69 C71 55 82 45 96 45 H256 C270 45 281 55 281 69 C281 69 278 69 275 69 C239 69 208 69 196 69 C184 69 179 69 176 69 C173 69 168 69 156 69 C144 69 113 69 77 69 C74 69 71 69 71 69 Z',
  'M8 48 C8 33 14 22 29 22 H323 C338 22 344 33 344 48 C344 57 339 61 332 61 C287 61 231 59 205 63 C186 66 183 73 176 73 C169 73 166 66 147 63 C121 59 65 61 20 61 C13 61 8 57 8 48 Z',
  'M0 43 C0 28 4 17 18 17 H334 C348 17 352 28 352 43 C352 50 348 56 340 56 C286 56 222 54 196 58 C182 61 178 68 176 71 C174 68 170 61 156 58 C130 54 66 56 12 56 C4 56 0 50 0 43 Z',
  'M0 47 C0 30 3 11 17 11 H335 C349 11 352 30 352 47 C352 56 348 61 340 61 C285 61 218 61 197 61 C186 61 181 64 176 64 C171 64 166 61 155 61 C134 61 67 61 12 61 C4 61 0 56 0 47 Z',
  'M0 51 C0 30 0 13 14 13 H338 C352 13 352 30 352 51 C352 59 346 65 338 65 C282 65 218 65 197 65 C186 65 181 65 176 65 C171 65 166 65 155 65 C134 65 70 65 14 65 C6 65 0 59 0 51 Z',
]

function LoginMetal() {
  const id = useId()
  const shape = `${id}-shape`,
    mask = `${id}-mask`,
    metal = `${id}-metal`,
    glint = `${id}-glint`

  return (
    <div className="login-split" aria-hidden="true">
      <svg viewBox="0 0 352 138" preserveAspectRatio="none" focusable="false">
        <defs>
          <linearGradient
            id={metal}
            x1="122"
            x2="182"
            y1="38"
            y2="110"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#f4f8fd" />
            <stop offset=".36" stopColor="#e7eff8" />
            <stop offset=".61" stopColor="#a9bdd4" />
            <stop offset=".83" stopColor="#d7e3f1" />
            <stop offset="1" stopColor="#eff5fc" />
          </linearGradient>
          <linearGradient id={glint}>
            <stop stopColor="#fff" stopOpacity="0" />
            <stop offset=".48" stopColor="#fff" stopOpacity=".76" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id={mask} x="0" y="0" width="352" height="138" maskUnits="userSpaceOnUse">
            <path id={shape} d={metalShapes[0]} fill="white">
              <animate
                attributeName="d"
                dur="660ms"
                fill="freeze"
                calcMode="spline"
                keyTimes="0;.13;.34;.48;.65;1"
                keySplines=".2 .7 .25 1; .22 .75 .23 1; .27 .21 .33 .89; .38 .05 .37 1; .14 .75 .3 1"
                values={metalShapes.join(';')}
              />
            </path>
            <use href={`#${shape}`} transform="translate(0 138) scale(1 -1)" />
          </mask>
        </defs>
        <g mask={`url(#${mask})`}>
          <rect width="352" height="138" fill={`url(#${metal})`} />
          <rect className="login-glint" x="-120" width="120" height="138" fill={`url(#${glint})`} />
        </g>
        <circle className="login-drop" cx="176" cy="69" r="3" fill="#e0edfc" />
        <circle className="login-drop login-drop-small" cx="176" cy="69" r="2" fill="#dbeaff" />
      </svg>
      <span className="login-split-label">
        Entrar <ArrowRight size={16} />
      </span>
    </div>
  )
}

export function Login({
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
  const [expanded, setExpanded] = useState(initiallyExpanded)
  const title = useRef<HTMLHeadingElement>(null)
  const action = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!initiallyExpanded) title.current?.focus({ preventScroll: true })
  }, [initiallyExpanded])

  useEffect(() => {
    if (expanded && !initiallyExpanded) action.current?.focus({ preventScroll: true })
  }, [expanded, initiallyExpanded])

  return (
    <div className="login">
      <header className="login-header">
        <a href="#" className="brand-link" aria-label="contaadois. — início">
          <Brand />
        </a>
        <a href="#" className="login-back">
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar ao início
        </a>
      </header>
      <main className="login-main">
        <div className="login-content">
          <div className="login-symbol" aria-hidden="true" data-entry-shared="portrait">
            <House size={30} strokeWidth={1.65} />
          </div>
          <h1 ref={title} tabIndex={-1}>
            A vossa casa
          </h1>
          <p>Rendimentos, despesas e planos num só lugar.</p>

          <div className="login-access">
            {expanded ? (
              <>
                {motion && <LoginMetal />}
                <div className="login-options">
                  <div className="login-house">
                    <House size={20} aria-hidden="true" />
                    <div>
                      <small>Conta conjunta</small>
                      <strong>{hasReal ? 'Casa guardada' : 'Ainda sem casa configurada'}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="login-continue"
                    ref={action}
                    onClick={onContinue}
                  >
                    {hasReal ? 'Abrir a nossa casa' : 'Criar a nossa casa'}
                    <ArrowRight size={17} aria-hidden="true" />
                  </button>
                </div>
              </>
            ) : (
              <button type="button" className="login-pill" onClick={() => setExpanded(true)}>
                Entrar
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="login-local">
            <Monitor size={15} aria-hidden="true" />
            {nativeStorage
              ? 'Os dados ficam neste dispositivo.'
              : 'Os dados ficam neste navegador.'}
          </div>
        </div>
      </main>
    </div>
  )
}
