import React, { useEffect } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useAppPreferences } from '@/contexts/AppPreferencesContext'

interface MarketScopedRouteProps {
  children: React.ReactNode
}

/**
 * Mantém a URL canônica alinhada ao mercado persistido no perfil.
 * O idioma da interface não altera o mercado comercial da conta.
 */
export const MarketScopedRoute: React.FC<MarketScopedRouteProps> = ({ children }) => {
  const { user, loading, checkingSubscription, billingMarket } = useAuth()
  const { setEntryLocale } = useAppPreferences()
  const location = useLocation()
  const isSpanishRoute = /^\/es(?:\/|$)/i.test(location.pathname)
  const shouldUseSpanishRoute = billingMarket === 'LATAM'

  useEffect(() => {
    if (loading || checkingSubscription || !user || isSpanishRoute === shouldUseSpanishRoute) return
    // Ao corrigir uma entrada pelo mercado errado, corrige também o idioma
    // transitório aplicado pela tela de login. A preferência manual do usuário
    // continua preservada durante a navegação normal dentro do seu mercado.
    setEntryLocale(shouldUseSpanishRoute ? 'es-419' : 'pt-BR')
  }, [billingMarket, checkingSubscription, isSpanishRoute, loading, setEntryLocale, shouldUseSpanishRoute, user])

  if (loading || checkingSubscription || !user) {
    return <>{children}</>
  }

  if (shouldUseSpanishRoute && !isSpanishRoute) {
    return (
      <Navigate
        to={{
          pathname: `/es${location.pathname === '/' ? '/inicio' : location.pathname}`,
          search: location.search,
          hash: location.hash,
        }}
        replace
      />
    )
  }

  if (!shouldUseSpanishRoute && isSpanishRoute) {
    const pathname = location.pathname.replace(/^\/es(?=\/|$)/i, '') || '/inicio'
    return (
      <Navigate
        to={{ pathname, search: location.search, hash: location.hash }}
        replace
      />
    )
  }

  return <>{children}</>
}
