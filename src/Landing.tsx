import { useLayoutEffect, useRef } from 'react'
import { ArrowRight, Check, ArrowUpRight, Heart, House } from 'lucide-react'
import { demoMembers } from './domain'
import { Brand } from './ui'

const [memberA, memberB] = demoMembers

export function FinanceScene({
  motion,
  emphasis = false,
  joint = false,
}: {
  motion: boolean
  emphasis?: boolean
  joint?: boolean
}) {
  const scene = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const root = scene.current
    if (!motion || !root) return
    const tracks: Animation[] = []
    const track = (
      selector: string,
      frames: Keyframe[],
      delay: number,
      length: number,
      easing = 'cubic-bezier(.22,.8,.24,1)',
    ) => {
      const element = root.querySelector<HTMLElement>(selector)
      if (!element) return
      const animation = element.animate(frames, {
        duration: length,
        delay,
        easing,
        fill: 'backwards',
      })
      tracks.push(animation)
      return animation
    }
    track(
      '.receipt-a',
      [
        { transform: 'translate(-24px, 32px) rotate(-12deg)', opacity: 0 },
        { transform: 'translate(0, 0) rotate(-7deg)', opacity: 1 },
      ],
      0,
      680,
    )
    track(
      '.receipt-b',
      [
        { transform: 'translate(24px,32px) rotate(12deg)', opacity: 0 },
        { transform: 'translate(0,0) rotate(7deg)', opacity: 1 },
      ],
      140,
      680,
    )
    track(
      '.house-budget',
      [
        { transform: 'translateY(24px) scale(.94)', opacity: 0 },
        { transform: 'translateY(-3px) scale(1.01)', opacity: 1, offset: 0.76 },
        { transform: 'translateY(0) scale(1)', opacity: 1 },
      ],
      510,
      700,
    )
    const badge = root.querySelector<HTMLElement>('.house-symbol')!
    const budget = root.querySelector<HTMLElement>('.house-budget')!
    const tokenFlights = (['a', 'b'] as const).map((member, index) => {
      const selector = `.income-token.${member}`
      const token = root.querySelector<HTMLElement>(selector)!
      function frames(): Keyframe[] {
        const x = emphasis
          ? budget.offsetLeft +
            badge.offsetLeft +
            (badge.offsetWidth - token.offsetWidth) / 2 -
            token.offsetLeft
          : index === 0
            ? 130
            : -130
        const y = emphasis
          ? budget.offsetTop +
            badge.offsetTop +
            (badge.offsetHeight - token.offsetHeight) / 2 -
            token.offsetTop
          : 85
        return [
          { transform: 'scale(0)', opacity: 0 },
          { transform: 'scale(1)', opacity: 1, offset: 0.15 },
          ...(emphasis
            ? [
                {
                  transform: `translate(${x * 0.52}px, ${y * 0.4 - 17}px) scale(.9)`,
                  opacity: 1,
                  offset: 0.61,
                },
              ]
            : []),
          { transform: `translate(${x}px, ${y}px) scale(${emphasis ? 0.5 : 0.65})`, opacity: 0 },
        ]
      }
      const animation = track(
        selector,
        frames(),
        850 + index * 170,
        790,
        emphasis ? 'cubic-bezier(.4,0,.24,1)' : undefined,
      )
      return { effect: animation?.effect as KeyframeEffect | undefined, frames }
    })
    const retarget = () =>
      tokenFlights.forEach(({ effect, frames }) => effect?.setKeyframes(frames()))
    if (emphasis) window.addEventListener('resize', retarget)
    const splitAt = emphasis ? 1810 : 1610
    if (emphasis) {
      track(
        '.house-symbol',
        [
          { transform: 'scale(1)' },
          { transform: 'scale(.95,1.06)', offset: 0.28 },
          { transform: 'scale(1.09)', offset: 0.55 },
          { transform: 'scale(1)' },
        ],
        1770,
        340,
      )
    }
    track(
      '.scene-split-fill',
      [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
      splitAt,
      emphasis ? 590 : 680,
    )
    track(
      '.responsibility-tag',
      [
        { transform: 'translateY(14px)', opacity: 0 },
        { transform: 'translateY(0)', opacity: 1 },
      ],
      splitAt + 240,
      480,
    )
    const transferAt = emphasis ? 2470 : 2320
    track(
      '.transfer-slip',
      [
        { transform: 'translate(46px,18px) rotate(5deg) scale(.9)', opacity: 0 },
        { transform: 'translate(0,-3px) rotate(-2deg) scale(1.03)', opacity: 1, offset: 0.75 },
        { transform: 'translate(0,0) rotate(-2deg) scale(1)', opacity: 1 },
      ],
      transferAt,
      680,
    )
    track(
      '.scene-check',
      [
        { transform: 'scale(0) rotate(-60deg)', opacity: 0 },
        { transform: 'scale(1.2) rotate(0)', opacity: 1, offset: 0.7 },
        { transform: 'scale(1) rotate(0)', opacity: 1 },
      ],
      transferAt + 480,
      420,
    )
    if (emphasis) {
      track(
        '.settlement-wave',
        [
          { transform: 'scale(.78)', opacity: 0 },
          { transform: 'scale(1.02)', opacity: 0.75, offset: 0.18 },
          { transform: 'scale(2.45)', opacity: 0 },
        ],
        transferAt + 535,
        480,
      )
    }
    track('.scene-note', [{ opacity: 0 }, { opacity: 1 }], transferAt + 480, 420)
    return () => {
      if (emphasis) window.removeEventListener('resize', retarget)
      tracks.forEach((animation) => animation.cancel())
    }
  }, [motion, emphasis])
  return (
    <div
      className="finance-scene"
      data-joint={joint || undefined}
      ref={scene}
      role="group"
      aria-label={
        joint ? 'Rendimentos e despesas da conta conjunta' : 'Animação de exemplo de divisão'
      }
    >
      <div className="scene-orbit orbit-one" />
      <div className="scene-orbit orbit-two" />
      <div className="receipt receipt-a">
        <span className="mini-avatar a" aria-hidden="true">
          {memberA[0]}
        </span>
        <span>{joint ? 'Rendimento' : `Rendimento da ${memberA}`}</span>
        <strong>
          {joint ? (
            'Ordenados'
          ) : (
            <>
              1.800<span>,00 €</span>
            </>
          )}
        </strong>
        <div className="receipt-lines">
          <i />
          <i />
          <i />
        </div>
        <small>
          <Check size={12} /> Recebido
        </small>
      </div>
      <div className="receipt receipt-b">
        <span className="mini-avatar b" aria-hidden="true">
          {memberB[0]}
        </span>
        <span>{joint ? 'Rendimento' : `Rendimento do ${memberB}`}</span>
        <strong>
          {joint ? (
            'Outras entradas'
          ) : (
            <>
              1.200<span>,00 €</span>
            </>
          )}
        </strong>
        <div className="receipt-lines">
          <i />
          <i />
          <i />
        </div>
        <small>
          <Check size={12} /> Recebido
        </small>
      </div>
      <span className="income-token a">€</span>
      <span className="income-token b">€</span>
      <div className="house-budget">
        <div className="house-symbol">
          <House size={24} />
          <Heart size={10} fill="currentColor" />
        </div>
        <span>A NOSSA CASA</span>
        <strong>
          {joint ? (
            'Conta conjunta'
          ) : (
            <>
              1.000<span>,00 €</span>
            </>
          )}
        </strong>
        <small>{joint ? 'Orçamento da casa' : 'Despesas partilhadas'}</small>
        <div className="scene-split">
          <div className="scene-split-fill">
            <i />
            <i />
          </div>
        </div>
        <div className="scene-shares responsibility-tag">
          <span>
            <i />
            {joint ? (
              'Entradas'
            ) : (
              <>
                {memberA} <b>600 €</b>
              </>
            )}
          </span>
          <span>
            <i />
            {joint ? (
              'Despesas'
            ) : (
              <>
                {memberB} <b>400 €</b>
              </>
            )}
          </span>
        </div>
      </div>
      <div className="transfer-slip">
        <span className="transfer-symbol">
          <ArrowRight size={18} />
        </span>
        <div>
          <small>{joint ? 'Visão mensal' : 'O acerto do mês'}</small>
          <strong>
            {joint ? (
              'Saldo previsto'
            ) : (
              <>
                {memberB} → {memberA} <b>200 €</b>
              </>
            )}
          </strong>
        </div>
        <span className="scene-check">
          <Check size={16} />
          {emphasis && <i className="settlement-wave" aria-hidden="true" />}
        </span>
      </div>
      <span className="scene-note">
        {joint ? 'Entradas e gastos num só saldo' : 'Divisão proporcional · 60% / 40%'}
      </span>
    </div>
  )
}

export function Landing({ motion }: { motion: boolean }) {
  return (
    <div className="landing">
      <header className="landing-nav">
        <a href="#inicio" className="brand-link" aria-label="contaadois. — início">
          <Brand />
        </a>
        <a className="btn secondary" href="#login">
          Entrar
          <ArrowUpRight size={16} />
        </a>
      </header>
      <main id="inicio">
        <section className="landing-hero">
          <div className="hero-copy">
            <span className="kicker">
              <span /> A VIDA A DOIS, BEM CONTADA
            </span>
            <h1>
              Duas vidas.
              <br />
              Uma casa.
              <br />
              <span>Contas certas.</span>
            </h1>
            <p>
              Acompanhem os rendimentos, dividam as despesas e vejam quem deve transferir dinheiro a
              quem.
            </p>
          </div>
          <FinanceScene motion={motion} />
        </section>
      </main>
    </div>
  )
}
