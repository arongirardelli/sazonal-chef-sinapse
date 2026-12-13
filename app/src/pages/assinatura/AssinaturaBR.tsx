import React from 'react'
import { ArrowLeft, ExternalLink, HelpCircle, LogOut, RefreshCw, ShieldCheck } from 'lucide-react'
import type { SubscriptionMarketConfig } from '@/config/subscription'
import { DishStrip, GuaranteeBlock, PaymentMethods, PlanCards, SubFaq, UnlockGrid } from '@/components/subscription/SubscriptionOffer'

type Props = {
  config: SubscriptionMarketConfig
  isActive: boolean
  isTrialActive: boolean
  /** Já usou o período grátis (teste antigo do app ou o da Hotmart): nada de prometer teste. */
  isTrialExpired: boolean
  checkingSubscription: boolean
  isRefreshing: boolean
  annualExtras: string[]
  annualNotes?: React.ReactNode
  onAnnual: () => void
  onMonthly: () => void
  onManage: () => void
  onRefresh: () => void
  onBack: () => void
  onHelp: () => void
  onSignOut: () => void
}

/**
 * Página de assinatura do mercado brasileiro (Hotmart). Mesma oferta e mesmo selo
 * de 15 dias da landing; quem já assina (ou está no teste) vê a gestão da
 * assinatura em vez dos planos, para não abrir um segundo checkout por engano.
 */
export const AssinaturaBR: React.FC<Props> = ({
  config, isActive, isTrialActive, isTrialExpired, checkingSubscription, isRefreshing,
  annualExtras, annualNotes, onAnnual, onMonthly, onManage, onRefresh, onBack, onHelp, onSignOut,
}) => {
  const subscribed = isActive || isTrialActive

  const hero = subscribed
    ? {
        kicker: isActive ? 'Assinatura ativa' : 'Teste grátis ativo',
        title: <>Obrigado por cozinhar <em>com a gente.</em></>,
        lead: isActive
          ? 'Seu acesso completo está liberado. Para trocar de plano, atualizar o pagamento ou cancelar, use a área do comprador da Hotmart.'
          : 'Aproveite o app completo durante o teste. A primeira cobrança só acontece depois dos 7 dias, e você pode cancelar antes pela Hotmart.',
      }
    : isTrialExpired
      ? {
          kicker: 'Seus 7 dias grátis terminaram',
          title: <>Sua dieta continua aqui. <em>Volte a cozinhar.</em></>,
          lead: 'Assine para continuar com as receitas feitas com a sua dieta, o cardápio da semana e a lista de compras pronta. O acesso volta assim que o pagamento for aprovado.',
        }
      : {
          kicker: '7 dias grátis para testar',
          title: <>Sua dieta, <em>gostosa todo dia.</em></>,
          lead: 'Receitas só com o que a sua dieta libera, cardápio da semana e lista de compras prontos em minutos.',
        }

  return (
    <div className="ab-root sb-root">
      <style>{`
        .ab-root { min-height: 100vh; background: radial-gradient(120% 50% at 50% 0%, #fbf3e3 0%, #f5f0e5 55%, #fff 100%); overflow-x: hidden; }
        .ab-shell { max-width: 980px; margin: 0 auto; padding: 18px 16px 40px; }
        .ab-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
        .ab-back { display: inline-flex; align-items: center; gap: 6px; border: 0; background: transparent; color: #2c5530; font-weight: 800; font-size: 14px; padding: 6px 0; }
        .ab-brand { display: inline-flex; align-items: center; gap: 8px; font-weight: 900; color: #142a24; font-size: 15px; }
        .ab-brand img { width: 30px; height: 30px; }
        .ab-hero { position: relative; overflow: hidden; padding: 26px 20px 18px; border-radius: 28px; color: #fff; text-align: center; background: radial-gradient(120% 90% at 50% 0%, #3d7345 0%, #2c5530 45%, #1e3c34 100%); box-shadow: 0 30px 60px -34px rgba(20,42,36,.8); }
        .ab-hero::before { content: ''; position: absolute; inset: 0; opacity: .12; background-image: radial-gradient(circle at 1px 1px, #e6a85c 1px, transparent 0); background-size: 24px 24px; pointer-events: none; }
        .ab-hero > * { position: relative; }
        .ab-kicker { display: inline-block; margin-bottom: 10px !important; padding: 5px 12px; border-radius: 999px; background: rgba(230,168,92,.18); color: #f6d3a8; font-size: 11px; font-weight: 900; letter-spacing: .14em; text-transform: uppercase; }
        .ab-title { font-family: 'Cormorant Garamond', Georgia, serif; font-size: clamp(32px, 7.6vw, 50px); font-weight: 700; line-height: 1.02; color: #fff; }
        .ab-title em { font-style: italic; color: #f2bd7c; }
        .ab-lead { max-width: 560px; margin: 10px auto 18px !important; color: rgba(255,255,255,.82); font-size: 14.5px; line-height: 1.5; }
        .ab-manage { max-width: 420px; margin: 0 auto 18px; display: grid; gap: 8px; }
        .ab-manage .sb-btn--outline { background: transparent; color: #fff; border-color: rgba(255,255,255,.45); }
        .ab-section { margin-top: 26px; }
        .ab-h2 { margin-bottom: 12px !important; text-align: center; font-family: 'Cormorant Garamond', Georgia, serif; font-size: 28px; font-weight: 700; color: #142a24; line-height: 1.1; }
        .ab-sub { margin: -6px auto 14px !important; max-width: 520px; text-align: center; color: #6b6b6b; font-size: 13.5px; }
        .ab-spin { animation: ab-spin 1s linear infinite; }
        @keyframes ab-spin { to { transform: rotate(360deg); } }
        .ab-footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid rgba(44,85,48,.13); display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }
        .ab-pill { display: inline-flex; align-items: center; gap: 7px; padding: 11px 18px; border-radius: 999px; border: 1.5px solid rgba(44,85,48,.3); background: #fff; color: #2c5530; font-weight: 800; font-size: 13.5px; }
        .ab-pill--danger { color: #c0392b; border-color: rgba(192,57,43,.4); }
        @media (min-width: 720px) { .ab-shell { padding: 26px 24px 56px; } .ab-hero { padding: 38px 40px 22px; } .ab-h2 { font-size: 32px; } }
      `}</style>

      <div className="ab-shell">
        <div className="ab-top">
          <button type="button" className="ab-back" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" /> Voltar ao app</button>
          <span className="ab-brand"><img src="/logo-sem-fundo.png" alt="" width={30} height={30} /> Sazonal Chef</span>
        </div>

        <header className="ab-hero">
          <p className="ab-kicker">{hero.kicker}</p>
          <h1 className="ab-title">{hero.title}</h1>
          <p className="ab-lead">{hero.lead}</p>
          {subscribed && (
            <div className="ab-manage">
              <button type="button" className="sb-btn sb-btn--primary" onClick={onManage}>
                <span>Gerenciar minha assinatura</span><ExternalLink size={17} aria-hidden="true" />
              </button>
              <button type="button" className="sb-btn sb-btn--outline" onClick={onBack}><span>Voltar a cozinhar</span></button>
            </div>
          )}
          <DishStrip />
        </header>

        {!subscribed && (
          <>
            <section className="ab-section">
              <h2 className="ab-h2">{isTrialExpired ? 'Tudo volta a funcionar na hora' : 'Tudo o que você libera'}</h2>
              <UnlockGrid />
            </section>

            <section className="ab-section" id="planos">
              <h2 className="ab-h2">Escolha seu plano</h2>
              <p className="ab-sub">Os dois planos liberam o app completo. No anual você paga menos por mês.</p>
              <PlanCards
                config={config}
                canUseFreeTrial={!isTrialExpired}
                onAnnual={onAnnual}
                onMonthly={onMonthly}
                annualExtras={annualExtras}
                annualNotes={annualNotes}
              />
              <div style={{ marginTop: 16 }}><PaymentMethods /></div>
            </section>

            <section className="ab-section">
              <GuaranteeBlock trial={!isTrialExpired} />
            </section>

            <section className="ab-section">
              <h2 className="ab-h2">Dúvidas sobre a assinatura</h2>
              <SubFaq trial={!isTrialExpired} />
            </section>

            {!checkingSubscription && (
              <div style={{ marginTop: 18 }}>
                <button type="button" className="sb-btn sb-btn--ghost" onClick={onRefresh} disabled={isRefreshing}>
                  <RefreshCw size={16} className={isRefreshing ? 'ab-spin' : ''} aria-hidden="true" />
                  {isRefreshing ? 'Verificando acesso...' : 'Já assinei, atualizar meu acesso'}
                </button>
              </div>
            )}
          </>
        )}

        {subscribed && (
          <section className="ab-section">
            <h2 className="ab-h2">Sua garantia</h2>
            <GuaranteeBlock />
            <div style={{ marginTop: 16 }}><PaymentMethods /></div>
            <p className="ab-sub" style={{ marginTop: 14 }}>
              <ShieldCheck size={14} style={{ display: 'inline', verticalAlign: '-2px' }} aria-hidden="true" /> Cancelamento sem multa e sem fidelidade, direto na Hotmart.
            </p>
          </section>
        )}

        <footer className="ab-footer">
          <button type="button" className="ab-pill" onClick={onHelp}><HelpCircle size={15} aria-hidden="true" /> Central de ajuda</button>
          <button type="button" className="ab-pill ab-pill--danger" onClick={onSignOut}><LogOut size={15} aria-hidden="true" /> Sair</button>
        </footer>
      </div>
    </div>
  )
}
