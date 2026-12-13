import React from 'react'
import { LogOut, RefreshCw } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { getCheckoutUrl, getSubscriptionConfig, hasUsedFreeTrial } from '@/config/subscription'
import { pushToDataLayer } from '@/utils/analytics'
import { DishStrip, GuaranteeBlock, PaymentMethods, PlanCards, UnlockGrid } from '@/components/subscription/SubscriptionOffer'

/**
 * Quem vê este paywall já passou pelo período grátis (o teste antigo do app ou
 * os 7 dias no checkout da Hotmart). Por isso nada aqui promete teste: os botões
 * levam às ofertas sem período grátis e vale só a garantia de 7 dias.
 */
export const TrialExpiredPaywall: React.FC = () => {
  const { user, signOut, refreshSubscription, billingMarket, subscriptionStatus, trialEndsAt, referralAffiliateCode } = useAuth()
  const [isRefreshing, setIsRefreshing] = React.useState(false)
  const config = getSubscriptionConfig(billingMarket)
  const trialEnded = hasUsedFreeTrial(subscriptionStatus, trialEndsAt)

  React.useEffect(() => {
    pushToDataLayer({ event: 'paywall_visto', source: 'access_blocked' })
  }, [])

  const handleRefreshStatus = React.useCallback(async () => {
    setIsRefreshing(true)
    try {
      await refreshSubscription()
    } finally {
      setIsRefreshing(false)
    }
  }, [refreshSubscription])

  React.useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') void handleRefreshStatus()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [handleRefreshStatus])

  const openCheckout = (plan: 'annual' | 'monthly', value: number) => {
    const urlBase = getCheckoutUrl(config, plan, { withTrial: false, affiliateCode: referralAffiliateCode })
    if (!urlBase) return
    pushToDataLayer({
      event: 'checkout_iniciado',
      content_name: `app_sazonal_chef_${plan === 'annual' ? 'anual' : 'mensal'}`,
      value,
      currency: config.currency,
      source: 'access_blocked',
    })
    const url = new URL(urlBase)
    if (user?.email) url.searchParams.set('email', user.email)
    window.open(url.toString(), '_blank', 'noopener,noreferrer')
  }

  const handleSignOut = async () => {
    await signOut()
    window.location.assign('/login')
  }

  return (
    <div className="pw-root sb-root">
      <style>{`
        .pw-root { position: fixed; inset: 0; z-index: 9999; overflow-y: auto; background: radial-gradient(120% 60% at 50% 0%, #fbf3e3 0%, #f5f0e5 55%, #efe7d6 100%); }
        .pw-shell { width: 100%; max-width: 980px; margin: 0 auto; padding: 22px 16px 36px; }
        .pw-hero { position: relative; overflow: hidden; padding: 26px 20px 18px; border-radius: 28px; color: #fff; text-align: center; background: radial-gradient(120% 90% at 50% 0%, #3d7345 0%, #2c5530 45%, #1e3c34 100%); box-shadow: 0 30px 60px -34px rgba(20,42,36,.8); animation: pw-enter .5s ease both; }
        .pw-hero::before { content: ''; position: absolute; inset: 0; opacity: .12; background-image: radial-gradient(circle at 1px 1px, #e6a85c 1px, transparent 0); background-size: 24px 24px; pointer-events: none; }
        .pw-hero > * { position: relative; }
        .pw-logo { display: block; width: 84px; height: 84px; margin: 0 auto 12px; border-radius: 50%; box-shadow: 0 0 0 2px rgba(246,211,168,.55), 0 0 26px 2px rgba(240,140,60,.35), 0 14px 28px -10px rgba(0,0,0,.6); filter: saturate(1.2) contrast(1.06); }
        .pw-eyebrow { display: inline-block; margin-bottom: 10px; padding: 5px 12px; border-radius: 999px; background: rgba(230,168,92,.18); color: #f6d3a8; font-size: 11px; font-weight: 900; letter-spacing: .14em; text-transform: uppercase; }
        .pw-title { font-family: 'Cormorant Garamond', Georgia, serif; font-size: clamp(30px, 7.4vw, 46px); font-weight: 700; line-height: 1.02; color: #fff; }
        .pw-title em { font-style: italic; color: #f2bd7c; }
        .pw-lead { max-width: 560px; margin: 10px auto 18px !important; color: rgba(255,255,255,.82); font-size: 14.5px; line-height: 1.5; }
        .pw-section { margin-top: 22px; animation: pw-enter .5s ease both; }
        .pw-section-title { margin-bottom: 12px !important; text-align: center; font-family: 'Cormorant Garamond', Georgia, serif; font-size: 26px; font-weight: 700; color: #142a24; }
        .pw-sub { max-width: 520px; margin: -6px auto 14px !important; text-align: center; color: #6b6b6b; font-size: 13.5px; line-height: 1.45; }
        .pw-actions { display: grid; gap: 10px; margin-top: 18px; }
        .pw-spin { animation: pw-spin 1s linear infinite; }
        .pw-footer { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 10px 18px; margin-top: 20px; color: #6b6b6b; font-size: 12px; text-align: center; }
        .pw-logout { display: inline-flex; align-items: center; gap: 6px; border: 0; background: transparent; color: #8b4513; font-weight: 800; font-size: 13px; }
        .pw-logout:hover { text-decoration: underline; }
        @keyframes pw-enter { from { opacity: 0; transform: translateY(14px); } }
        @keyframes pw-spin { to { transform: rotate(360deg); } }
        @media (min-width: 720px) { .pw-shell { padding: 36px 24px 48px; } .pw-hero { padding: 36px 40px 22px; } }
      `}</style>

      <main className="pw-shell">
        <header className="pw-hero">
          <img className="pw-logo" src="/logo-sem-fundo.png" alt="Sazonal Chef" width={84} height={84} />
          <p className="pw-eyebrow">{trialEnded ? 'Seus 7 dias grátis terminaram' : 'Acesso pausado'}</p>
          <h1 className="pw-title">Sua dieta continua aqui. <em>Volte a cozinhar.</em></h1>
          <p className="pw-lead">
            {trialEnded
              ? 'Gostou do teste? Assine para continuar com as receitas feitas com a sua dieta, o cardápio da semana e a lista de compras pronta.'
              : 'Assine para voltar a ter receitas feitas com a sua dieta, o cardápio da semana e a lista de compras pronta.'}
          </p>
          <DishStrip />
        </header>

        <section className="pw-section">
          <h2 className="pw-section-title">Tudo volta a funcionar na hora</h2>
          <UnlockGrid />
        </section>

        <section className="pw-section" style={{ animationDelay: '.08s' }}>
          <h2 className="pw-section-title">Escolha seu plano</h2>
          <p className="pw-sub">O acesso volta assim que o pagamento for aprovado. No anual, você paga menos por mês.</p>
          <PlanCards
            config={config}
            canUseFreeTrial={false}
            onAnnual={() => openCheckout('annual', config.annualPrice ?? 299)}
            onMonthly={() => openCheckout('monthly', config.monthlyPrice)}
          />
          <div style={{ marginTop: 16 }}><PaymentMethods /></div>
        </section>

        <section className="pw-section" style={{ animationDelay: '.14s' }}>
          <GuaranteeBlock compact trial={false} />
        </section>

        <div className="pw-actions">
          <button type="button" className="sb-btn sb-btn--ghost" onClick={() => void handleRefreshStatus()} disabled={isRefreshing}>
            <RefreshCw size={16} className={isRefreshing ? 'pw-spin' : ''} aria-hidden="true" />
            {isRefreshing ? 'Verificando acesso...' : 'Já assinei, atualizar meu acesso'}
          </button>
        </div>

        <footer className="pw-footer">
          <span>Cancele quando quiser, sem multa e sem fidelidade.</span>
          <button type="button" onClick={() => void handleSignOut()} className="pw-logout"><LogOut size={14} aria-hidden="true" /> Entrar com outra conta</button>
        </footer>
      </main>
    </div>
  )
}
