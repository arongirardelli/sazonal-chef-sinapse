import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/contexts/AuthContext'
import { canAccessLevel } from '@/config/access'
import type { AccessLevel } from '@/config/access'

const TrialExpiredPaywall = React.lazy(() =>
  import('./TrialExpiredPaywall').then((module) => ({ default: module.TrialExpiredPaywall })),
)

interface ProtectedRouteProps {
  children: React.ReactNode
  accessLevel?: AccessLevel
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  accessLevel = 'premium',
}) => {
  const { user, loading, checkingSubscription, billingMarket, accessCapabilities } = useAuth()
  const location = useLocation()
  const { t } = useTranslation()

  // ── Loading states ────────────────────────────────────────────────────────
  if (loading || checkingSubscription) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#F5F0E5]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#2C5530] mx-auto mb-4" />
          <p className="text-[#2C5530] text-lg">
            {loading ? t('common.loading') : t('common.checkingAccess')}
          </p>
        </div>
      </div>
    )
  }

  // ── Not authenticated ─────────────────────────────────────────────────────
  if (!user) {
    const loginPath = /^\/es(?:\/|$)/i.test(location.pathname) ? '/es/login' : '/login'
    return <Navigate to={loginPath} state={{ from: location }} replace />
  }

  const hasAccess = canAccessLevel(accessCapabilities, accessLevel)

  // LATAM só cria sessão de aplicativo depois de uma compra reconhecida.
  if (!hasAccess && billingMarket === 'LATAM') {
    return <Navigate to="/es/login?reason=payment_required" state={{ from: location }} replace />
  }

  // No Brasil, trial vencido, cancelamento ou assinatura inativa bloqueiam o
  // aplicativo inteiro. A página pública de assinatura continua fora desta rota.
  if (!hasAccess) {
    return (
      <React.Suspense fallback={null}>
        <TrialExpiredPaywall />
      </React.Suspense>
    )
  }

  // ── Allow access: trial válido ou assinatura ativa ──────────────────────
  return <>{children}</>
}
