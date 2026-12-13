import React, { useState, useEffect, useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation, Trans } from 'react-i18next'
import { useAuth } from '@/contexts/AuthContext'
import { useAppPreferences } from '@/contexts/AppPreferencesContext'
import { pushToDataLayer } from '@/utils/analytics'
import { AssinaturaBR } from '@/pages/assinatura/AssinaturaBR'
import { formatSubscriptionPrice, getCheckoutUrl, getEntryBillingMarket, getMarketPathPrefix, getSubscriptionConfig, hasUsedFreeTrial } from '@/config/subscription'
import {
  Crown, CheckCircle, Sparkles,
  Shield, Leaf, ArrowLeft, LogOut, HelpCircle
} from 'lucide-react'

// ── Brand colors ─────────────────────────────────────────────────────────────
const C = {
  orange: '#D35400',
  orangeLight: '#E8661A',
  brown: '#8B4513',
  green: '#2C5530',
  greenLight: '#3d7345',
  cream: '#F5F0E5',
  creamDark: '#EDE4D0',
  text: '#2F2F2F',
  muted: '#6B6B6B',
  white: '#FFFFFF',
  gold: '#CD853F',
}

export const AssinaturaPage: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { t } = useTranslation()
  const { locale: i18nLocale } = useAppPreferences()
  const { signOut, subscriptionStatus, billingMarket, planType, trialEndsAt, checkingSubscription, user, refreshSubscription, referralAffiliateCode } = useAuth()
  const marketPathPrefix = getMarketPathPrefix(location.pathname)
  const billingConfig = getSubscriptionConfig(
    user ? billingMarket : getEntryBillingMarket(location.pathname),
  )
  const [isRefreshing, setIsRefreshing] = useState(false)

  const handleRefreshStatus = useCallback(async () => {
    setIsRefreshing(true)
    await refreshSubscription()
    setIsRefreshing(false)
  }, [refreshSubscription])

  useEffect(() => {
    if (billingConfig.showInAppPaywall) {
      pushToDataLayer({ event: 'paywall_visto', source: 'assinatura_page' })
    }
  }, [billingConfig.showInAppPaywall])

  useEffect(() => {
    // Auto-refresh when returning to the tab after checkout
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        handleRefreshStatus()
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [handleRefreshStatus])

  const isTrialExpired = billingConfig.hasFreeTrial && subscriptionStatus === 'trial_expired'
  const isActive = subscriptionStatus === 'active'
  const isLatamMarket = billingConfig.market === 'LATAM'
  const isTrialActive = billingConfig.hasFreeTrial && subscriptionStatus === 'trial'
  const canUseFreeTrial = Boolean(
    billingConfig.hasFreeTrial &&
    user &&
    !checkingSubscription &&
    !trialEndsAt &&
    !isActive &&
    !isTrialActive &&
    !isTrialExpired
  )

  const handleSignOut = async () => {
    await signOut()
    setTimeout(() => navigate(`${marketPathPrefix}/login`, { replace: true }), 100)
  }

  const openHotmartCheckout = (urlBase: string, prefillEmail = true) => {
    try {
      const url = new URL(urlBase)
      if (prefillEmail && user?.email) {
        url.searchParams.set('email', user.email)
      }
      window.open(url.toString(), '_blank', 'noopener,noreferrer')
    } catch {
      window.open(urlBase, '_blank', 'noopener,noreferrer')
    }
  }

  // Quem já usou o período grátis vai para a oferta sem novo teste.
  const hasUsedTrial = hasUsedFreeTrial(subscriptionStatus, trialEndsAt)

  const handleMonthly = () => {
    const checkoutUrl = getCheckoutUrl(billingConfig, 'monthly', { withTrial: !hasUsedTrial, affiliateCode: referralAffiliateCode })
    if (!checkoutUrl) return
    pushToDataLayer({
      event: 'checkout_iniciado',
      content_name: 'app_sazonal_chef_mensal',
      value: billingConfig.monthlyPrice,
      currency: billingConfig.currency,
      source: 'assinatura_page'
    })
    openHotmartCheckout(checkoutUrl)
  }

  const handleAnnual = () => {
    const checkoutUrl = getCheckoutUrl(billingConfig, 'annual', { withTrial: !hasUsedTrial, affiliateCode: referralAffiliateCode })
    if (!checkoutUrl || billingConfig.annualPrice === null) return
    pushToDataLayer({
      event: 'checkout_iniciado',
      content_name: 'app_sazonal_chef_anual',
      value: billingConfig.annualPrice,
      currency: billingConfig.currency,
      source: 'assinatura_page'
    })
    openHotmartCheckout(checkoutUrl)
  }

  const normalizedPlanType = (planType || '').toLowerCase().replace(/[\s-]+/g, '_')
  const isCurrentLatamPlan = (plan: 'monthly' | 'semiannual' | 'annual') => {
    if (!isActive || !isLatamMarket) return false
    if (plan === 'monthly') return ['monthly', 'mensal'].includes(normalizedPlanType)
    if (plan === 'semiannual') {
      return ['semiannual', 'semestral', 'six_months', '6_months'].includes(normalizedPlanType)
    }
    return ['annual', 'yearly', 'anual'].includes(normalizedPlanType)
  }

  const openLatamPlan = (
    plan: 'monthly' | 'semiannual' | 'annual',
    price: number,
    checkoutUrl: string | null,
  ) => {
    if (isCurrentLatamPlan(plan)) return

    if (isActive) {
      pushToDataLayer({
        event: 'gestao_assinatura_aberta',
        content_name: `app_sazonal_chef_${plan}`,
        source: 'assinatura_page',
      })
      // Assinaturas existentes precisam mudar de plano no portal do comprador.
      // Abrir um checkout comum criaria uma segunda assinatura em paralelo.
      window.location.assign(billingConfig.manageSubscriptionUrl)
      return
    }

    if (!checkoutUrl) return
    pushToDataLayer({
      event: 'checkout_iniciado',
      content_name: `app_sazonal_chef_${plan}`,
      value: price,
      currency: billingConfig.currency,
      source: 'assinatura_page',
    })
    openHotmartCheckout(checkoutUrl)
  }

  const latamPlans = isLatamMarket ? [
    {
      id: 'monthly' as const,
      title: t('subscription.monthlyTitle'),
      price: billingConfig.monthlyPrice,
      monthlyPrice: billingConfig.monthlyPrice,
      checkoutUrl: billingConfig.monthlyCheckoutUrl,
      billingLabel: t('subscription.latamBilledMonthly'),
      savingsLabel: t('subscription.monthlyBadge'),
      recommended: false,
    },
    {
      id: 'semiannual' as const,
      title: t('subscription.semiannualTitle'),
      price: billingConfig.semiannualPrice!,
      monthlyPrice: billingConfig.semiannualMonthlyPrice!,
      checkoutUrl: billingConfig.semiannualCheckoutUrl,
      billingLabel: t('subscription.latamBilledSemiannual'),
      savingsLabel: t('subscription.semiannualSavings'),
      recommended: false,
    },
    {
      id: 'annual' as const,
      title: t('subscription.annualTitle'),
      price: billingConfig.annualPrice!,
      monthlyPrice: billingConfig.annualMonthlyPrice!,
      checkoutUrl: billingConfig.annualCheckoutUrl,
      billingLabel: t('subscription.latamBilledAnnual'),
      savingsLabel: t('subscription.annualSavings'),
      recommended: true,
    },
  ] : []

  // Brasil: página redesenhada com a mesma oferta da landing (selo de 15 dias).
  if (!isLatamMarket) {
    return (
      <AssinaturaBR
        config={billingConfig}
        isActive={isActive}
        isTrialActive={isTrialActive}
        isTrialExpired={hasUsedTrial}
        checkingSubscription={checkingSubscription}
        isRefreshing={isRefreshing}
        annualExtras={[2, 3, 4, 5].map((n) => t(`subscription.annualFeature${n}`))}
        onAnnual={handleAnnual}
        onMonthly={handleMonthly}
        onManage={() => {
          pushToDataLayer({ event: 'gestao_assinatura_aberta', source: 'assinatura_page' })
          window.open(billingConfig.manageSubscriptionUrl, '_blank', 'noopener,noreferrer')
        }}
        onRefresh={() => void handleRefreshStatus()}
        onBack={() => navigate(`${marketPathPrefix}/inicio`)}
        onHelp={() => navigate(`${marketPathPrefix}/help`)}
        onSignOut={() => void handleSignOut()}
      />
    )
  }

  return (
    <div style={{
      minHeight: '100vh',
      background: `linear-gradient(180deg, ${C.creamDark} 0%, ${C.cream} 40%, ${C.white} 100%)`,
      fontFamily: "Nunito, system-ui, -apple-system, 'Helvetica Neue', sans-serif",
      color: C.text,
      overflowX: 'hidden',
    }}>
      <style>{`
        @keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-8px)} }
        @keyframes shimmer {
          0%{background-position:-200% center}
          100%{background-position:200% center}
        }
        @keyframes pulse-glow {
          0%,100%{box-shadow:0 0 0 0 rgba(211,84,0,.25)}
          50%{box-shadow:0 0 0 12px rgba(211,84,0,0)}
        }
        @keyframes badge-bounce {
          0%,100%{transform:translateY(0) scale(1)}
          50%{transform:translateY(-3px) scale(1.04)}
        }
        .float-icon{animation:float 5s ease-in-out infinite}
        .badge-bounce{animation:badge-bounce 2.5s ease-in-out infinite}
        .plan-card{transition:transform .25s ease,box-shadow .25s ease}
        .plan-card:hover{transform:translateY(-4px)}
        .btn-annual{
          background:linear-gradient(135deg,${C.orange} 0%,${C.brown} 100%);
          color:#fff;width:100%;padding:18px 24px;font-size:17px;
          font-weight:800;border:none;border-radius:18px;cursor:pointer;
          transition:all .3s ease;
          box-shadow:0 10px 30px rgba(211,84,0,.4);display:flex;
          align-items:center;justify-content:center;gap:10px;
          letter-spacing:.01em
        }
        .btn-annual:hover{transform:translateY(-2px);box-shadow:0 14px 36px rgba(139,69,19,.5)}
        .btn-annual:active{transform:translateY(0)}
        .btn-monthly{
          background:#fff;color:${C.orange};width:100%;padding:16px 24px;
          font-size:15px;font-weight:700;
          border:2px solid ${C.orange};border-radius:18px;cursor:pointer;
          transition:all .3s ease;display:flex;align-items:center;
          justify-content:center;gap:10px;
          box-shadow:0 4px 16px rgba(211,84,0,.12)
        }
        .btn-monthly:hover{background:${C.orange};color:#fff;transform:translateY(-2px);box-shadow:0 8px 24px rgba(211,84,0,.3)}
        .btn-monthly:disabled{background:#f2eee6;color:${C.muted};border-color:${C.creamDark};cursor:not-allowed;box-shadow:none;transform:none}
        .latam-plan-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-items:stretch}
        .latam-plan-card{display:flex;flex-direction:column;position:relative;background:#fff;border:1.5px solid ${C.creamDark};border-radius:22px;padding:24px 18px;box-shadow:0 8px 28px rgba(0,0,0,.07)}
        .latam-plan-card.recommended{border:2.5px solid ${C.orange};box-shadow:0 18px 48px rgba(211,84,0,.18)}
        .latam-plan-card.current{border-color:${C.green};box-shadow:0 12px 34px rgba(44,85,48,.14)}
        .latam-plan-button{width:100%;margin-top:auto;padding:14px 12px;border-radius:15px;border:2px solid ${C.orange};background:#fff;color:${C.orange};font-size:14px;font-weight:800;cursor:pointer;transition:all .2s ease}
        .latam-plan-button:hover:not(:disabled){background:${C.orange};color:#fff;transform:translateY(-1px)}
        .latam-plan-button.primary{background:linear-gradient(135deg,${C.orange},${C.brown});border-color:transparent;color:#fff;box-shadow:0 8px 22px rgba(211,84,0,.3)}
        .latam-plan-button:disabled{background:#f2eee6;border-color:${C.creamDark};color:${C.muted};cursor:not-allowed;box-shadow:none}
        @media(max-width:680px){.latam-plan-grid{grid-template-columns:1fr}.latam-plan-card{padding:22px 20px}}
        .feature-row{display:flex;align-items:flex-start;gap:12px;padding:12px 0;border-bottom:1px solid rgba(0,0,0,.06)}
        .feature-row:last-child{border-bottom:none}
        .savings-badge{
          background:linear-gradient(135deg,${C.green} 0%,${C.greenLight} 100%);
          color:#fff;padding:6px 14px;border-radius:20px;
          font-size:13px;font-weight:800;letter-spacing:.03em;
          display:inline-flex;align-items:center;gap:6px
        }
        .social-proof-item{
          background:#fff;border-radius:16px;padding:20px;
          box-shadow:0 4px 20px rgba(0,0,0,.07);
          border-left:4px solid ${C.orange}
        }
        .guarantee-badge{
          background:linear-gradient(135deg,${C.green} 0%,#1a4d1f 100%);
          color:#fff;border-radius:20px;padding:28px 24px;text-align:center;
          box-shadow:0 8px 30px rgba(44,85,48,.25)
        }
        .shimmer-text{
          background:linear-gradient(90deg,${C.orange},${C.gold},${C.orange});
          background-size:200% auto;
          -webkit-background-clip:text;
          -webkit-text-fill-color:transparent;
          background-clip:text;
          animation:shimmer 3s linear infinite
        }
        .urgency-bar{
          background:linear-gradient(135deg,${C.green} 0%,#1a4d1f 100%);
          color:#fff;text-align:center;padding:10px 16px;
          font-size:14px;font-weight:700;letter-spacing:.02em
        }
      `}</style>

      {/* ── CONTEXT-AWARE STATUS BAR ──────────────────────────────────────── */}
      {isTrialExpired && (
        <div className="urgency-bar" style={{
          background: `linear-gradient(135deg, ${C.orange} 0%, ${C.brown} 100%)`
        }}>
          {t('subscription.statusBarTrialExpired')}
        </div>
      )}
      {isActive && (
        <div className="urgency-bar" style={{
          background: `linear-gradient(135deg, ${C.green} 0%, #1a4d1f 100%)`
        }}>
          {t('subscription.statusBarActive')}
        </div>
      )}
      {isTrialActive && (
        <div className="urgency-bar">
          {t('subscription.statusBarTrialActive')}
        </div>
      )}
      {canUseFreeTrial && (
        <div className="urgency-bar">
          {t('subscription.statusBarTrialAvailable')}
        </div>
      )}
      {!checkingSubscription && !isTrialExpired && !isActive && !isTrialActive && !canUseFreeTrial && (
        <div className="urgency-bar">
          {t('subscription.statusBarPlanRequired')}
        </div>
      )}

      {/* ── HERO ─────────────────────────────────────────────────────────────── */}
      <div style={{ textAlign: 'center', padding: '48px 20px 24px', maxWidth: 640, margin: '0 auto' }}>
        <div className="float-icon" style={{
          width: 80, height: 80, borderRadius: '50%',
          background: `linear-gradient(135deg, ${C.orange}, ${C.brown})`,
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          marginBottom: 20, boxShadow: '0 10px 30px rgba(211,84,0,.35)'
        }}>
          <Crown size={38} color="#fff" />
        </div>

        <h1 style={{ fontSize: 30, fontWeight: 900, margin: '0 0 12px', lineHeight: 1.2 }}>
          {t(isLatamMarket ? 'subscription.latamHeroTitleLine1' : 'subscription.heroTitleLine1')}<br />
          <span className="shimmer-text">{t(isLatamMarket ? 'subscription.latamHeroTitleHighlight' : 'subscription.heroTitleHighlight')}</span>
        </h1>

        <p style={{ fontSize: 17, color: C.muted, lineHeight: 1.6, margin: '0 auto', maxWidth: 480 }}>
          <Trans
            i18nKey={isLatamMarket ? 'subscription.latamHeroSubtitle' : 'subscription.heroSubtitle'}
            t={t}
            components={{ strong: <strong style={{ color: C.text }} /> }}
          />
        </p>

        {/* Selos de confiança: nunca reintroduzir número de usuários/nota que
            não venha de uma métrica real e auditável — ver CLAUDE.md deste
            repo (incidente de 2026 com "10k+ usuários" fictício). */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 20, flexWrap: 'wrap' }}>
          {[t('subscription.trustBadgeChefs'), t('subscription.trustBadgeRating'), t('subscription.trustBadgeSecurePayment')].map(label => (
            <span key={label} style={{
              background: '#fff', border: `1px solid ${C.creamDark}`,
              borderRadius: 30, padding: '6px 14px', fontSize: 13, fontWeight: 700,
              boxShadow: '0 2px 8px rgba(0,0,0,.06)', color: C.text
            }}>{label}</span>
          ))}
        </div>
      </div>

      {/* ── PLANS ────────────────────────────────────────────────────────────── */}
      <div style={{ maxWidth: 720, margin: '0 auto', padding: '8px 16px 40px' }}>

        {isLatamMarket && (
          <>
            <div style={{ textAlign: 'center', marginBottom: 28 }}>
              <h2 style={{ margin: '0 0 8px', fontSize: 24, fontWeight: 900 }}>
                {t('subscription.latamPlansTitle')}
              </h2>
              <p style={{ margin: '0 auto', maxWidth: 560, color: C.muted, fontSize: 14, lineHeight: 1.55 }}>
                {t('subscription.latamPlansSubtitle')}
              </p>
            </div>

            <div style={{
              background: '#fff', border: `1px solid ${C.creamDark}`, borderRadius: 18,
              padding: '16px 18px', marginBottom: 24, display: 'grid', gap: 10,
            }}>
              {[
                t('subscription.latamFeatureDiet'),
                t('subscription.latamFeatureMenu'),
                t('subscription.latamFeatureRecipes'),
              ].map((label) => (
                <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <CheckCircle size={17} color={C.green} style={{ flexShrink: 0 }} />
                  <span style={{ fontSize: 14, color: C.text, fontWeight: 600 }}>{label}</span>
                </div>
              ))}
            </div>

            <div className="latam-plan-grid">
              {latamPlans.map((plan) => {
                const isCurrent = isCurrentLatamPlan(plan.id)
                const unavailable = !isActive && !plan.checkoutUrl
                const disabled = isCurrent || unavailable
                const buttonLabel = isCurrent
                  ? t('subscription.currentPlan')
                  : isActive
                    ? t('subscription.managePlanCta')
                    : unavailable
                      ? t('subscription.checkoutPending')
                      : t('subscription.choosePlanCta', { plan: plan.title })

                return (
                  <article
                    key={plan.id}
                    className={`latam-plan-card plan-card${plan.recommended ? ' recommended' : ''}${isCurrent ? ' current' : ''}`}
                  >
                    {plan.recommended && (
                      <span style={{
                        position: 'absolute', top: -13, left: '50%', transform: 'translateX(-50%)',
                        background: `linear-gradient(135deg, ${C.orange}, ${C.brown})`, color: '#fff',
                        borderRadius: 20, padding: '5px 12px', fontSize: 11, fontWeight: 900,
                        whiteSpace: 'nowrap', letterSpacing: '.03em',
                      }}>
                        {t('subscription.bestValue')}
                      </span>
                    )}
                    <h3 style={{ margin: '4px 0 14px', fontSize: 19, fontWeight: 900, color: plan.recommended ? C.orange : C.text }}>
                      {plan.title}
                    </h3>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 4 }}>
                      <strong style={{ fontSize: 32, lineHeight: 1, color: C.text }}>
                        {formatSubscriptionPrice(plan.price, billingConfig.currency, i18nLocale)}
                      </strong>
                    </div>
                    <p style={{ minHeight: 42, margin: '4px 0 12px', color: C.muted, fontSize: 12, lineHeight: 1.45 }}>
                      {plan.billingLabel}
                    </p>
                    {plan.id !== 'monthly' && (
                      <p style={{ margin: '0 0 6px', color: C.green, fontSize: 13, fontWeight: 900 }}>
                        {plan.savingsLabel}
                      </p>
                    )}
                    <p style={{ margin: '0 0 20px', color: C.muted, fontSize: 12 }}>
                      {t('subscription.equivalentPerMonth', {
                        price: formatSubscriptionPrice(plan.monthlyPrice, billingConfig.currency, i18nLocale),
                      })}
                    </p>
                    <button
                      className={`latam-plan-button${plan.recommended ? ' primary' : ''}`}
                      onClick={() => openLatamPlan(plan.id, plan.price, plan.checkoutUrl)}
                      disabled={disabled}
                    >
                      {buttonLabel}
                    </button>
                  </article>
                )
              })}
            </div>

            <div style={{
              marginTop: 18, padding: '14px 16px', background: `${C.green}10`,
              border: `1px solid ${C.green}28`, borderRadius: 14, color: C.green,
              fontSize: 13, lineHeight: 1.55, textAlign: 'center', fontWeight: 700,
            }}>
              {isActive ? t('subscription.planChangeNote') : t('subscription.latamChargeNote')}
            </div>
          </>
        )}

      </div>

      {/* ── POR QUE O SAZONAL CHEF ──────────────────────────────────────────────
          A antiga seção "Prova social" foi removida: usava 3 depoimentos com
          nome/cidade fictícios, o mesmo padrão de prova social fabricada que o
          CLAUDE.md deste repo documenta como incidente já corrigido uma vez
          (ver "Nunca inventar prova social, depoimento ou métrica"). Não
          recriar essa seção sem depoimentos reais e verificáveis. */}
      <div style={{ maxWidth: 720, margin: '0 auto', padding: '48px 20px' }}>
        <h2 style={{ textAlign: 'center', fontSize: 24, fontWeight: 900, margin: '0 0 8px' }}>
          {t(isLatamMarket ? 'subscription.latamWhyTitle' : 'subscription.whySazonalTitle')}
        </h2>
        <p style={{ textAlign: 'center', color: C.muted, marginBottom: 36, fontSize: 15 }}>
          {t(isLatamMarket ? 'subscription.latamWhySubtitle' : 'subscription.whySazonalSubtitle')}
        </p>

        <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
          {[
            {
              icon: <Leaf size={28} color={C.green} />,
              bg: '#e8f5e9', color: C.green,
              title: t(isLatamMarket ? 'subscription.latamBenefitDietTitle' : 'subscription.featureSeasonalTitle'),
              desc: t(isLatamMarket ? 'subscription.latamBenefitDietDesc' : 'subscription.featureSeasonalDesc')
            },
            {
              icon: <Sparkles size={28} color={C.orange} />,
              bg: '#fff3e0', color: C.orange,
              title: t(isLatamMarket ? 'subscription.latamBenefitPlanTitle' : 'subscription.featureAiTitle'),
              desc: t(isLatamMarket ? 'subscription.latamBenefitPlanDesc' : 'subscription.featureAiDesc')
            },
            {
              icon: <Shield size={28} color={C.brown} />,
              bg: '#fbe9e7', color: C.brown,
              title: t(isLatamMarket ? 'subscription.latamBenefitSimpleTitle' : 'subscription.featureSimpleTitle'),
              desc: t(isLatamMarket ? 'subscription.latamBenefitSimpleDesc' : 'subscription.featureSimpleDesc')
            },
          ].map(({ icon, bg, title, desc }, i) => (
            <div key={i} style={{
              background: '#fff', borderRadius: 20, padding: 24, textAlign: 'center',
              boxShadow: '0 4px 20px rgba(0,0,0,.07)', border: `1px solid ${C.creamDark}`
            }}>
              <div style={{
                width: 60, height: 60, borderRadius: '50%', background: bg,
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16
              }}>{icon}</div>
              <h3 style={{ margin: '0 0 8px', fontSize: 16, fontWeight: 800, color: C.text }}>{title}</h3>
              <p style={{ margin: 0, fontSize: 14, color: C.muted, lineHeight: 1.5 }}>{desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── GUARANTEE ────────────────────────────────────────────────────────── */}
      <div style={{ maxWidth: 600, margin: '0 auto 40px', padding: '0 20px' }}>
        <div className="guarantee-badge">
          <div style={{ fontSize: 40, marginBottom: 12 }}>🛡️</div>
          <h3 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 900 }}>
            {canUseFreeTrial ? t('subscription.guaranteeTitle') : t('subscription.guaranteeTitleNoTrial')}
          </h3>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, opacity: .9 }}>
            {canUseFreeTrial ? t('subscription.guaranteeBody') : t('subscription.guaranteeBodyNoTrial')}
          </p>
        </div>
      </div>

      {/* ── FINAL CTA ────────────────────────────────────────────────────────── */}
      <div style={{ maxWidth: 600, margin: '0 auto', padding: '0 20px 20px' }}>
        {isLatamMarket && isActive && (
          <button
            className="btn-annual"
            onClick={() => window.location.assign(billingConfig.manageSubscriptionUrl)}
            style={{ marginBottom: 16 }}
          >
            <Crown size={20} />
            {t('subscription.manageSubscriptionCta')}
          </button>
        )}

        {!isActive && (
          <button
            onClick={handleRefreshStatus}
            disabled={isRefreshing}
            style={{
              background: 'transparent', color: C.green, border: `1px solid ${C.green}`,
              width: '100%', padding: '14px', borderRadius: 18, fontSize: 14, fontWeight: 700,
              cursor: isRefreshing ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center',
              justifyContent: 'center', gap: 8, transition: 'all .2s ease', opacity: isRefreshing ? 0.7 : 1
            }}
          >
            {isRefreshing ? t('subscription.refreshChecking') : t('subscription.refreshCta')}
          </button>
        )}
      </div>

      {/* ── FOOTER ACTIONS ──────────────────────────────────────────────── */}
      <div style={{ textAlign: 'center', padding: '24px 20px 48px', borderTop: `1px solid ${C.creamDark}`, marginTop: 32 }}>
        <p style={{ fontSize: 14, color: C.muted, margin: '0 0 16px' }}>
          {t('subscription.footerQuestion')}
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={() => navigate(`${marketPathPrefix}/inicio`)}
            style={{
              background: C.creamDark, color: C.green, border: `1.5px solid ${C.green}`,
              padding: '12px 24px', borderRadius: 30, fontSize: 14, fontWeight: 700,
              cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
              transition: 'all .2s ease'
            }}
          >
            <ArrowLeft size={16} /> {t('subscription.backToApp')}
          </button>
          <button
            onClick={() => navigate(`${marketPathPrefix}/help`)}
            style={{
              background: C.creamDark, color: C.text, border: 'none',
              padding: '12px 24px', borderRadius: 30, fontSize: 14, fontWeight: 700,
              cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
              transition: 'all .2s ease'
            }}
          >
            <HelpCircle size={16} /> {t('subscription.helpCenter')}
          </button>
          <button
            onClick={handleSignOut}
            style={{
              background: 'transparent', color: '#dc2626', border: '1.5px solid #dc2626',
              padding: '12px 24px', borderRadius: 30, fontSize: 14, fontWeight: 700,
              cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
              transition: 'all .2s ease'
            }}
          >
            <LogOut size={16} /> {t('subscription.signOut')}
          </button>
        </div>
      </div>

    </div>
  )
}
