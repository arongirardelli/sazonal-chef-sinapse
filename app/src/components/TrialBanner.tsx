import React from 'react'
import { Leaf } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getSubscriptionConfig } from '@/config/subscription'

const C = { orange: '#D35400', green: '#2C5530', cream: '#FFFBF3', text: '#2F2F2F', muted: '#6B6B6B' }

/**
 * TrialBanner — appears gently in the last 3 days of trial.
 * Shows D-3, D-2, D-1 nudge without disrupting the UX.
 */
export const TrialBanner: React.FC = () => {
    const { subscriptionStatus, daysLeftInTrial, billingMarket } = useAuth()
    const navigate = useNavigate()
    const { t } = useTranslation()
    const billingConfig = getSubscriptionConfig(billingMarket)

    // O banner e exclusivo do trial brasileiro. LATAM oferece garantia de
    // reembolso depois do pagamento, nao acesso gratuito antes da cobranca.
    if (!billingConfig.hasFreeTrial || subscriptionStatus !== 'trial' || daysLeftInTrial > 3) return null

    const isLastDay = daysLeftInTrial <= 1

    return (
        <div
            onClick={() => navigate('/assinatura')}
            style={{
                background: isLastDay
                    ? `linear-gradient(135deg, ${C.orange} 0%, #8B4513 100%)`
                    : `linear-gradient(135deg, ${C.green} 0%, #1a4d1f 100%)`,
                color: '#fff',
                padding: '10px 20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
                fontFamily: "Nunito, system-ui, sans-serif",
                letterSpacing: '.01em',
                position: 'sticky',
                top: 0,
                zIndex: 1000,
                transition: 'all .3s ease',
                boxShadow: '0 2px 12px rgba(0,0,0,.15)',
            }}
        >
            <Leaf size={14} />
            {isLastDay
                ? t('subscription.trialBannerLastDay')
                : t('subscription.trialBannerDaysLeft', { count: daysLeftInTrial })
            }
            <span style={{
                background: 'rgba(255,255,255,.2)', borderRadius: 20, padding: '2px 10px', fontSize: 12, marginLeft: 4
            }}>
                {t('subscription.trialBannerCta')}
            </span>
        </div>
    )
}
