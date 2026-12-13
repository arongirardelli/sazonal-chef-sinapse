import type { SupportedLocale } from '@/i18n'

export type BillingCurrency = 'BRL' | 'USD'
export type BillingMarket = 'BR' | 'LATAM'
export const ACQUISITION_MARKET_KEY = 'sazonalchef_acquisition_market'
export const LATAM_AUTH_ERROR_KEY = 'sazonalchef_latam_auth_error'

export interface SubscriptionMarketConfig {
  market: BillingMarket
  currency: BillingCurrency
  monthlyPrice: number
  semiannualPrice: number | null
  semiannualMonthlyPrice: number | null
  annualPrice: number | null
  annualMonthlyPrice: number | null
  monthlyCheckoutUrl: string | null
  semiannualCheckoutUrl: string | null
  annualCheckoutUrl: string | null
  /**
   * Ofertas sem período grátis, para quem já testou o app (paywall e modal).
   * Enquanto forem null, caem nas ofertas padrão acima.
   */
  monthlyCheckoutUrlNoTrial: string | null
  annualCheckoutUrlNoTrial: string | null
  manageSubscriptionUrl: string
  hasFreeTrial: boolean
  showInAppPaywall: boolean
}

const BRAZIL_CONFIG: SubscriptionMarketConfig = {
  market: 'BR',
  currency: 'BRL',
  monthlyPrice: 29.9,
  semiannualPrice: null,
  semiannualMonthlyPrice: null,
  annualPrice: 299,
  annualMonthlyPrice: 24.92,
  monthlyCheckoutUrl: 'https://example.com/checkout',
  semiannualCheckoutUrl: null,
  annualCheckoutUrl: 'https://example.com/checkout',
  // Planos "Plano Mensal" e "Plano Anual" da Hotmart (criados em 2026-10-04):
  // sem período grátis; o anual parcela em até 10x com juros pagos pelo cliente.
  monthlyCheckoutUrlNoTrial: 'https://example.com/checkout',
  annualCheckoutUrlNoTrial: 'https://example.com/checkout',
  manageSubscriptionUrl: 'https://consumer.hotmart.com/',
  hasFreeTrial: true,
  showInAppPaywall: true,
}

const LATAM_CONFIG: SubscriptionMarketConfig = {
  market: 'LATAM',
  currency: 'USD',
  monthlyPrice: 8.9,
  semiannualPrice: 29.9,
  semiannualMonthlyPrice: 4.98,
  annualPrice: 39.9,
  annualMonthlyPrice: 3.33,
  monthlyCheckoutUrl: 'https://example.com/checkout',
  semiannualCheckoutUrl: 'https://example.com/checkout',
  annualCheckoutUrl: 'https://example.com/checkout',
  monthlyCheckoutUrlNoTrial: null,
  annualCheckoutUrlNoTrial: null,
  // Assinantes ativos devem trocar de plano na gestao da Hotmart. Abrir um
  // checkout novo criaria uma segunda assinatura em vez de um upgrade.
  manageSubscriptionUrl: 'https://consumer.hotmart.com/',
  hasFreeTrial: false,
  showInAppPaywall: false,
}

export const normalizeBillingMarket = (market: string | null | undefined): BillingMarket =>
  market?.toUpperCase() === 'LATAM' ? 'LATAM' : 'BR'

/**
 * O caminho de entrada identifica a frente comercial somente no cadastro.
 * Depois que a conta existe, o mercado vem exclusivamente do perfil e nunca
 * do idioma escolhido na interface.
 */
export const getEntryBillingMarket = (pathname: string): BillingMarket =>
  /^\/es(?:\/|$)/i.test(pathname) ? 'LATAM' : 'BR'

export const getMarketPathPrefix = (pathname: string): '' | '/es' =>
  getEntryBillingMarket(pathname) === 'LATAM' ? '/es' : ''

export const rememberAcquisitionMarket = (market: BillingMarket): void => {
  try { sessionStorage.setItem(ACQUISITION_MARKET_KEY, market) } catch { /* ignore */ }
}

export const getSubscriptionConfig = (market: BillingMarket | string): SubscriptionMarketConfig =>
  normalizeBillingMarket(market) === 'LATAM' ? LATAM_CONFIG : BRAZIL_CONFIG

/** Links de checkout por afiliado (valores reais removidos desta cópia). */
const AFFILIATE_CHECKOUT_URLS: Record<string, Partial<Record<'monthly' | 'annual' | 'monthlyNoTrial' | 'annualNoTrial', string>>> = {}

/** Checkout do plano; para quem já usou o teste, a oferta sem período grátis. */
export const getCheckoutUrl = (
  config: SubscriptionMarketConfig,
  plan: 'monthly' | 'annual',
  { withTrial, affiliateCode }: { withTrial: boolean; affiliateCode?: string | null },
): string | null => {
  if (config.market === 'BR' && affiliateCode) {
    const links = AFFILIATE_CHECKOUT_URLS[affiliateCode]
    const affiliateUrl = links?.[withTrial ? plan : (`${plan}NoTrial` as const)]
    if (affiliateUrl) return affiliateUrl
  }
  const standard = plan === 'annual' ? config.annualCheckoutUrl : config.monthlyCheckoutUrl
  if (withTrial) return standard
  return (plan === 'annual' ? config.annualCheckoutUrlNoTrial : config.monthlyCheckoutUrlNoTrial) ?? standard
}

/**
 * Já usou o período grátis: o teste antigo do app (trial_ends_at preenchido)
 * ou o teste no checkout da Hotmart que terminou sem assinatura ativa.
 */
export const hasUsedFreeTrial = (status: string, trialEndsAt: Date | null): boolean =>
  status === 'trial_expired' || (status !== 'trial' && status !== 'active' && trialEndsAt !== null)

export const formatSubscriptionPrice = (
  value: number,
  currency: BillingCurrency,
  locale: SupportedLocale | string,
): string => new Intl.NumberFormat(locale, {
  style: 'currency',
  currency,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
}).format(value)
