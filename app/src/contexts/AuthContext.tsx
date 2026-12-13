import React, { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { User, Session } from '@supabase/supabase-js'
import { supabase } from '@/integrations/supabase'
import { pushToDataLayer } from '@/utils/analytics'
import { ACQUISITION_MARKET_KEY, getEntryBillingMarket, getMarketPathPrefix, LATAM_AUTH_ERROR_KEY, normalizeBillingMarket } from '@/config/subscription'
import type { BillingMarket } from '@/config/subscription'
import { resolveAccessCapabilities } from '@/config/access'
import type { AccessCapabilities } from '@/config/access'
import { clearRestrictedDeviceCache } from '@/lib/queryCache'

// ── Anti-fraud: blocklist of disposable email domains ────────────────────────
const BLOCKED_DOMAINS = new Set([
  'mailinator.com', 'guerrillamail.com', 'tempmail.com', '10minutemail.com',
  'yopmail.com', 'throwam.com', 'sharklasers.com', 'guerrillamailblock.com',
  'trashmail.com', 'dispostable.com', 'fakeinbox.com', 'spamgourmet.com',
  'maildrop.cc', 'getairmail.com', 'spamavert.com', 'bccto.me', 'spam4.me',
  'mailnull.com', 'spamhere.com', 'disposablemail.com', 'tempr.email',
  'discard.email', 'entrymail.com', 'tempinbox.com', 'mailzilla.com',
])

// ── Device fingerprint ────────────────────────────────────────────────────────
const getDeviceHash = (): string => {
  try {
    const raw = [
      navigator.userAgent,
      screen.width, screen.height, screen.colorDepth,
      Intl.DateTimeFormat().resolvedOptions().timeZone,
      navigator.language,
    ].join('|')
    let hash = 0
    for (let i = 0; i < raw.length; i++) {
      hash = ((hash << 5) - hash) + raw.charCodeAt(i)
      hash |= 0
    }
    return Math.abs(hash).toString(36)
  } catch { return 'unknown' }
}

// ── Types ─────────────────────────────────────────────────────────────────────
interface AuthContextType {
  user: User | null
  session: Session | null
  loading: boolean
  checkingSubscription: boolean
  subscriptionStatus: string
  billingMarket: BillingMarket
  accessCapabilities: AccessCapabilities
  planType: string
  trialEndsAt: Date | null
  /** Afiliado Hotmart da primeira compra (ex.: Maria Camila), para o checkout do paywall. */
  referralAffiliateCode: string | null
  daysLeftInTrial: number
  signIn: (email: string, password: string) => Promise<{ success: boolean; message?: string; subscriptionStatus?: string }>
  signUp: (email: string, password: string, displayName: string, billingMarket: BillingMarket) => Promise<{ success: boolean; message?: string }>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<{ success: boolean; message?: string }>
  updatePassword: (password: string) => Promise<{ success: boolean; message?: string }>
  updateProfile: (displayName: string) => Promise<{ success: boolean; message?: string }>
  refreshSubscription: () => Promise<void>
}

interface SubscriptionCheckResult {
  status: string
  market: BillingMarket
  capabilities: AccessCapabilities
  planType: string
  trialEndsAt: Date | null
  referralAffiliateCode?: string | null
}

const ACCESS_CHECK_TIMEOUT_MS = 12000

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) throw new Error('useAuth must be used within an AuthProvider')
  return context
}

interface AuthProviderProps { children: ReactNode }

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [checkingSubscription, setCheckingSubscription] = useState(false)
  const [subscriptionStatus, setSubscriptionStatus] = useState<string>('pending')
  const [billingMarket, setBillingMarket] = useState<BillingMarket>('BR')
  const [accessCapabilities, setAccessCapabilities] = useState<AccessCapabilities>(
    resolveAccessCapabilities('BR', 'pending'),
  )
  const [planType, setPlanType] = useState<string>('none')
  const [trialEndsAt, setTrialEndsAt] = useState<Date | null>(null)
  const [referralAffiliateCode, setReferralAffiliateCode] = useState<string | null>(null)
  // Só sabemos que alguém pagou olhando essa transição — não há webhook
  // Hotmart que avise o app diretamente (ver CLAUDE.md > Pagamento).
  const previousSubscriptionStatus = React.useRef<string | null>(null)
  const authRevision = React.useRef(0)
  const accessCheckInFlight = React.useRef<{
    token: string
    promise: Promise<SubscriptionCheckResult>
  } | null>(null)

  // Compute days left in trial
  const daysLeftInTrial = (() => {
    if (!trialEndsAt || subscriptionStatus !== 'trial') return 0
    const diff = trialEndsAt.getTime() - Date.now()
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)))
  })()

  // ── Server-side status check (cannot be tampered on client) ──────────────
  const checkSubscriptionStatus = async (userId: string, authUser?: User): Promise<SubscriptionCheckResult> => {
    try {
      // Em cadastros OAuth o provedor não aceita metadata comercial. A rota
      // de entrada fica na sessionStorage e esta RPC a consome somente se o
      // perfil ainda não teve seu mercado travado. Contas existentes são no-op.
      const acquisitionMarket = sessionStorage.getItem(ACQUISITION_MARKET_KEY)
      if (acquisitionMarket === 'BR' || acquisitionMarket === 'LATAM') {
        const { error: claimError } = await supabase
          .rpc('claim_billing_market', { p_market: acquisitionMarket })
        if (!claimError) sessionStorage.removeItem(ACQUISITION_MARKET_KEY)
      }

      // A compra LATAM pode acontecer antes do cadastro. O webhook guarda o
      // direito pelo e-mail e esta RPC o vincula somente ao mesmo e-mail
      // autenticado, sem interferir nas contas brasileiras.
      const { error: entitlementError } = await supabase
        .rpc('claim_subscription_entitlement')
      if (entitlementError) {
        console.error('Falha ao vincular compra LATAM ao cadastro:', entitlementError)
      }

      // 1. Get status from server-side SQL function
      const { data: status, error: statusError } = await supabase
        .rpc('get_subscription_status', { uid: userId })

      if (statusError) throw statusError

      const serverStatus = status || 'inactive'

      // 2. Get profile extras (plan, trial dates) — buscado antes do evento
      // 'pago' para que plan_type já reflita o plano recém-ativado.
      const { data: profile } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('user_id', userId)
        .single()

      // Todos os perfis anteriores à migration são brasileiros. O fallback
      // para metadata mantém o preview local de novos cadastros LATAM antes
      // de a migration ser aplicada, sem usar o idioma como regra comercial.
      const profileMarket = (profile as { billing_market?: string } | null)?.billing_market
      const metadataMarket = authUser?.user_metadata?.billing_market as string | undefined
      const resolvedMarket = normalizeBillingMarket(profileMarket || metadataMarket)
      const newStatus = resolvedMarket === 'LATAM' && serverStatus !== 'active'
        ? 'inactive'
        : serverStatus
      let resolvedCapabilities = resolveAccessCapabilities(resolvedMarket, newStatus)

      // Depois da migration, a matriz do banco é a fonte de verdade. O
      // fallback local mantém o app compatível durante a revisão local.
      if (profileMarket) {
        const { data: serverCapabilities, error: capabilitiesError } = await supabase
          .rpc('get_access_capabilities', { uid: userId })

        if (!capabilitiesError && serverCapabilities && typeof serverCapabilities === 'object') {
          const capabilities = serverCapabilities as Record<string, unknown>
          resolvedCapabilities = {
            canBrowseRecipes: capabilities.can_browse_recipes === true,
            canUseMenu: capabilities.can_use_menu === true,
            canUseShoppingList: capabilities.can_use_shopping_list === true,
            canUseDiet: capabilities.can_use_diet === true,
            canManageSubscription: capabilities.can_manage_subscription === true,
          }
        }
      }

      console.log(`[AuthContext] Subscription status: ${status}`)
      return {
        status: newStatus,
        market: resolvedMarket,
        capabilities: resolvedCapabilities,
        planType: profile?.plan_type || 'none',
        trialEndsAt: profile?.trial_ends_at ? new Date(profile.trial_ends_at) : null,
        referralAffiliateCode: (profile as { referral_affiliate_code?: string | null } | null)?.referral_affiliate_code ?? null,
      }
    } catch (error) {
      console.warn('[AuthContext] Status check failed, denying premium access:', error)
      const acquisitionMarket = sessionStorage.getItem(ACQUISITION_MARKET_KEY)
      const metadataMarket = authUser?.user_metadata?.billing_market as string | undefined
      const fallbackMarket = acquisitionMarket === 'BR' || acquisitionMarket === 'LATAM'
        ? acquisitionMarket
        : metadataMarket
          ? normalizeBillingMarket(metadataMarket)
          : getEntryBillingMarket(window.location.pathname)
      const fallbackCapabilities = resolveAccessCapabilities(fallbackMarket, 'inactive')
      return {
        status: 'inactive',
        market: fallbackMarket,
        capabilities: fallbackCapabilities,
        planType: 'none',
        trialEndsAt: null,
      }
    }
  }

  const applySubscriptionResult = (access: SubscriptionCheckResult) => {
    if (
      access.status === 'active' &&
      previousSubscriptionStatus.current !== null &&
      previousSubscriptionStatus.current !== 'active'
    ) {
      pushToDataLayer({ event: 'pago', plan_type: access.planType })
    }
    previousSubscriptionStatus.current = access.status
    setBillingMarket(access.market)
    setSubscriptionStatus(access.status)
    setAccessCapabilities(access.capabilities)
    setPlanType(access.planType)
    setTrialEndsAt(access.trialEndsAt)
    setReferralAffiliateCode(access.referralAffiliateCode ?? null)

    if (!access.capabilities.canBrowseRecipes) {
      void clearRestrictedDeviceCache()
    }
  }

  const resetAuthState = () => {
    authRevision.current += 1
    accessCheckInFlight.current = null
    setSession(null)
    setUser(null)
    setSubscriptionStatus('inactive')
    setBillingMarket('BR')
    setAccessCapabilities(resolveAccessCapabilities('BR', 'inactive'))
    setPlanType('none')
    setTrialEndsAt(null)
    setReferralAffiliateCode(null)
    setCheckingSubscription(false)
  }

  const reconcileAuthenticatedSession = (nextSession: Session): Promise<SubscriptionCheckResult> => {
    const existing = accessCheckInFlight.current
    if (existing?.token === nextSession.access_token) return existing.promise

    const revision = ++authRevision.current
    setSession(nextSession)
    setUser(nextSession.user)
    setCheckingSubscription(true)

    let timeoutId: number | undefined
    const timeout = new Promise<never>((_, reject) => {
      timeoutId = window.setTimeout(
        () => reject(new Error('subscription_check_timeout')),
        ACCESS_CHECK_TIMEOUT_MS,
      )
    })

    const promise = Promise.race([
      checkSubscriptionStatus(nextSession.user.id, nextSession.user),
      timeout,
    ])
      .catch((error): SubscriptionCheckResult => {
        console.warn('[AuthContext] Access reconciliation timed out or failed:', error)
        const acquisitionMarket = sessionStorage.getItem(ACQUISITION_MARKET_KEY)
        const metadataMarket = nextSession.user.user_metadata?.billing_market as string | undefined
        const market = acquisitionMarket === 'BR' || acquisitionMarket === 'LATAM'
          ? acquisitionMarket
          : metadataMarket
            ? normalizeBillingMarket(metadataMarket)
            : getEntryBillingMarket(window.location.pathname)
        return {
          status: 'inactive',
          market,
          capabilities: resolveAccessCapabilities(market, 'inactive'),
          planType: 'none',
          trialEndsAt: null,
        }
      })
      .then((access) => {
        if (revision !== authRevision.current) return access

        applySubscriptionResult(access)
        if (access.market === 'LATAM' && access.status !== 'active') {
          try { sessionStorage.setItem(LATAM_AUTH_ERROR_KEY, 'payment_required') } catch { /* ignore */ }
          setSession(null)
          setUser(null)
          window.setTimeout(() => { void supabase.auth.signOut({ scope: 'local' }) }, 0)
        }
        return access
      })
      .finally(() => {
        if (timeoutId !== undefined) window.clearTimeout(timeoutId)
        if (revision === authRevision.current) setCheckingSubscription(false)
        if (accessCheckInFlight.current?.token === nextSession.access_token) {
          accessCheckInFlight.current = null
        }
      })

    accessCheckInFlight.current = { token: nextSession.access_token, promise }
    return promise
  }

  useEffect(() => {
    setLoading(true)
    const loadingTimeout = window.setTimeout(() => {
      setLoading(false)
      setCheckingSubscription(false)
    }, 15000)

    // Supabase recomenda que este callback seja síncrono. Consultas/RPCs são
    // reconciliadas fora dele para não bloquear o lock interno do Auth.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      window.clearTimeout(loadingTimeout)
      setLoading(false)

      if (nextSession?.user && event !== 'SIGNED_OUT') {
        void reconcileAuthenticatedSession(nextSession)
        return
      }

      if (event === 'SIGNED_OUT') void clearRestrictedDeviceCache()
      resetAuthState()
    })

    const checkInterval = window.setInterval(() => {
      void supabase.auth.getSession().then(({ data }) => {
        if (data.session?.user) void reconcileAuthenticatedSession(data.session)
      })
    }, 5 * 60 * 1000)

    return () => {
      window.clearTimeout(loadingTimeout)
      subscription.unsubscribe()
      window.clearInterval(checkInterval)
      authRevision.current += 1
    }
  }, [])

  const refreshSubscription = async () => {
    const { data } = await supabase.auth.getSession()
    if (data.session?.user) {
      await reconcileAuthenticatedSession(data.session)
    }
  }

  // ── Registration: access is released only by the payment provider ────────
  const signUp = async (email: string, password: string, displayName: string, signupMarket: BillingMarket): Promise<{ success: boolean; message?: string }> => {
    try {
      const emailDomain = email.split('@')[1]?.toLowerCase()

      // Anti-fraud: blocked disposable domains
      if (BLOCKED_DOMAINS.has(emailDomain)) {
        return { success: false, message: 'Este domínio de e-mail não é aceito. Use seu e-mail pessoal.' }
      }

      // O dispositivo continua registrado para auditoria, mas a elegibilidade
      // dos 7 dias com cartão é decidida pela Hotmart, não pelo navegador.
      const deviceHash = getDeviceHash()

      // Create Supabase auth user
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: {
          data: {
            display_name: displayName,
            billing_market: signupMarket,
          }
        }
      })

      if (error) return { success: false, message: error.message }
      if (!data?.user) return { success: false, message: 'Erro desconhecido no cadastro' }

      // O perfil nasce inativo. Somente o webhook do provedor pode ativar o
      // acesso, inclusive durante um teste de 7 dias iniciado com cartão.
      const { data: existing } = await supabase
        .from('user_profiles')
        .select('user_id, subscription_status')
        .eq('user_id', data.user.id)
        .maybeSingle()

      const profilePayload = {
        display_name: displayName,
        subscription_source: 'web',
        last_email_domain: emailDomain,
        device_hash: deviceHash,
        updated_at: new Date().toISOString(),
      }

      if (existing) {
        await supabase.from('user_profiles').update(profilePayload).eq('user_id', data.user.id)
        if (existing.subscription_status !== 'active') {
          await supabase
            .from('user_profiles')
            .update({
              subscription_status: 'inactive',
              plan_type: 'none',
              trial_started_at: null,
              trial_ends_at: null,
              updated_at: new Date().toISOString(),
            })
            .eq('user_id', data.user.id)
            .neq('subscription_status', 'active')
        }
      } else {
        await supabase.from('user_profiles').insert({
          user_id: data.user.id,
          email,
          ...profilePayload,
          subscription_status: 'inactive',
          plan_type: 'none',
          trial_started_at: null,
          trial_ends_at: null,
        })
      }

      pushToDataLayer({ event: 'cadastro', method: 'email' })

      return { success: true }
    } catch (error: any) {
      return { success: false, message: error.message || 'Erro interno no cadastro' }
    }
  }

  // ── Sign in ───────────────────────────────────────────────────────────────
  const signIn = async (email: string, password: string): Promise<{ success: boolean; message?: string; subscriptionStatus?: string }> => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) return { success: false, message: error.message }

      if (data?.session?.user) {
        const access = await reconcileAuthenticatedSession(data.session)
        if (access.market === 'LATAM' && access.status !== 'active') {
          try { sessionStorage.setItem(LATAM_AUTH_ERROR_KEY, 'payment_required') } catch { /* ignore */ }
          return {
            success: false,
            message: 'No encontramos una compra activa de Sazonal Chef para este correo. Usa el mismo correo de tu compra en Hotmart.',
          }
        }
        return { success: true, subscriptionStatus: access.status }
      }
      return { success: false, message: 'Erro desconhecido no login' }
    } catch (error: any) {
      return { success: false, message: error.message || 'Erro interno no login' }
    }
  }

  // ── Sign out ──────────────────────────────────────────────────────────────
  const signOut = async (): Promise<void> => {
    try {
      const { error } = await supabase.auth.signOut()
      if (error) {
        // Manual cleanup fallback
        await supabase.auth.signOut({ scope: 'local' })
        setUser(null); setSession(null)
        setSubscriptionStatus('inactive'); setBillingMarket('BR')
        setAccessCapabilities(resolveAccessCapabilities('BR', 'inactive'))
        setPlanType('none'); setTrialEndsAt(null); setReferralAffiliateCode(null)
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
        if (supabaseUrl) {
          const projectId = supabaseUrl.split('//')[1].split('.')[0]
          localStorage.removeItem(`sb-${projectId}-auth-token`)
        }
        Object.keys(localStorage).filter(k => k.startsWith('sb-') && k.includes('auth')).forEach(k => localStorage.removeItem(k))
      }
    } catch (error) {
      console.error('Logout error:', error)
    } finally {
      // Remove somente caches protegidos do dispositivo. Nenhum dado da conta
      // é apagado do Supabase, portanto uma futura reativação restaura tudo.
      await clearRestrictedDeviceCache()
    }
  }

  // ── Reset / update password ───────────────────────────────────────────────
  const resetPassword = async (email: string): Promise<{ success: boolean; message?: string }> => {
    try {
      const siteUrl = import.meta.env.VITE_SITE_URL || 'https://app.sazonalchef.com'
      const marketPathPrefix = getMarketPathPrefix(window.location.pathname)
      const redirectUrl = new URL(`${marketPathPrefix}/update-password`, siteUrl)
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl.toString() })
      if (error) return { success: false, message: error.message }
      return { success: true }
    } catch (error: any) {
      return { success: false, message: error.message || 'Erro interno' }
    }
  }

  const updatePassword = async (password: string): Promise<{ success: boolean; message?: string }> => {
    try {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) return { success: false, message: error.message }
      return { success: true }
    } catch (error: any) {
      return { success: false, message: error.message || 'Erro interno' }
    }
  }

  const updateProfile = async (displayName: string): Promise<{ success: boolean; message?: string }> => {
    try {
      const { error } = await supabase.auth.updateUser({ data: { display_name: displayName } })
      if (error) return { success: false, message: error.message }
      
      // Update local profile if needed
      if (user) {
        await supabase
          .from('user_profiles')
          .update({ display_name: displayName, updated_at: new Date().toISOString() })
          .eq('user_id', user.id)
      }
      
      return { success: true }
    } catch (error: any) {
      return { success: false, message: error.message || 'Erro interno' }
    }
  }

  const value: AuthContextType = {
    user, session, loading, checkingSubscription,
    subscriptionStatus, billingMarket, accessCapabilities, planType, trialEndsAt, referralAffiliateCode, daysLeftInTrial,
    signIn, signUp, signOut, resetPassword, updatePassword, updateProfile, refreshSubscription,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
