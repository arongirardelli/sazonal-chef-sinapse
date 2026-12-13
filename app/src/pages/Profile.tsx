import React, { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { supabase } from '@/integrations/supabase'
import { getUserProfile, type UserProfileRow } from '@/services/userService'
import { BottomNav } from '@/components/BottomNav'
import { useUserStats } from '@/hooks/useUserStats'
import { GamificationCard } from '@/components/GamificationCard'
import { BadgeLevelIcon } from '@/components/BadgeLevelIcon'
import { LevelCollection } from '@/components/LevelCollection'
import { ProfileActionIcon, type ProfileActionIconName } from '@/components/ProfileActionIcon'
import { gamificationLevels, getLevelNumber } from '@/services/gamificationService'
import { useAppPreferences } from '../contexts/AppPreferencesContext'
import { useAuth } from '../contexts/AuthContext'
import {
  User,
  ChevronRight,
  Crown
} from 'lucide-react'


export const Profile: React.FC = () => {
  const { colors, fontSizes, theme } = useAppPreferences()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const marketPathPrefix = /^\/es(?:\/|$)/i.test(pathname) ? '/es' : ''
  const appPath = (path: string) => `${marketPathPrefix}${path}`
  const { signOut } = useAuth()
  const [profile, setProfile] = useState<UserProfileRow | null>(null)
  const { stats } = useUserStats()

  useEffect(() => {
    const fetchData = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const uid = session?.user?.id || null;
      if (uid) {
        const profileData = await getUserProfile(uid);
        setProfile(profileData);
      }
    };
    fetchData();
  }, []);

  const handleSignOut = async () => {
    // Detectar se é desktop (não PWA)
    const isPWA = window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true ||
      document.referrer.includes('android-app://')

    if (!isPWA) {
      // Para desktop, aguardar mais tempo para garantir limpeza completa
      console.log('[Profile] Logout desktop - aguardando limpeza completa')
      await signOut()

      // Aguardar mais tempo para garantir que o estado seja atualizado
      setTimeout(() => {
        console.log('[Profile] Redirecionando para login após logout desktop')
        navigate(appPath('/login'), { replace: true })
      }, 500) // Mais tempo para desktop
    } else {
      // Para PWA, manter comportamento original (já funciona perfeitamente)
      await signOut()
      setTimeout(() => {
        navigate(appPath('/login'), { replace: true })
      }, 100)
    }
  }

  const userName = profile?.display_name || profile?.full_name || profile?.email?.split('@')[0] || t('profile.defaultChefName')
  const currentLevelNumber = getLevelNumber(stats?.total_points || 0)
  const currentLevelName = t(`gamification.levels.${gamificationLevels[currentLevelNumber - 1].translationKey}`)
  const getFriendlyStatus = (status: string | undefined | null) => {
    if (!status) return t('profile.statusUnknown')

    const s = status.trim().toLowerCase()
    if (s.includes('active')) return t('profile.statusActive')
    if (s.includes('trialing')) return t('profile.statusTrialing')
    if (s.includes('trial_expired')) return t('profile.statusTrialExpired')
    if (s.includes('canceled')) return t('profile.statusCanceled')
    if (s.includes('past_due') || s.includes('unpaid')) return t('profile.statusPastDue')

    return t('profile.statusDefault')
  }

  const status = getFriendlyStatus(profile?.subscription_status)

  return (
    <>
      <style>
        {`
          @keyframes float {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-10px); }
          }
          
          @keyframes pulse {
            0%, 100% { transform: scale(1); }
            50% { transform: scale(1.05); }
          }
          
          @keyframes slideIn {
            from { opacity: 0; transform: translateY(20px); }
            to { opacity: 1; transform: translateY(0); }
          }
          
          .float-animation {
            animation: float 6s ease-in-out infinite;
          }
          
          .pulse-animation {
            animation: pulse 2s ease-in-out infinite;
          }
          
          .slide-in {
            animation: slideIn 0.6s ease-out;
          }
        `}
      </style>

      <div style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: `linear-gradient(135deg, ${colors.background} 0%, ${colors.accent} 100%)`,
        fontFamily: 'Nunito, system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, "Helvetica Neue", sans-serif'
      }}>
        {/* Header moderno com gradiente */}
        <div style={{
          position: 'sticky',
          top: 0,
          background: `linear-gradient(135deg, ${colors.primary} 0%, #1a4d1f 100%)`,
          zIndex: 50,
          boxShadow: '0 4px 20px rgba(0,0,0,0.1)'
        }}>
          <div style={{
            maxWidth: 1080,
            margin: '0 auto',
            padding: '20px 16px',
            textAlign: 'center',
            position: 'relative',
            overflow: 'hidden'
          }}>
            {/* Elementos decorativos flutuantes */}
            <div style={{
              position: 'absolute',
              top: '10px',
              left: '20px',
              width: '20px',
              height: '20px',
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.1)',
              animation: 'float 4s ease-in-out infinite'
            }} />
            <div style={{
              position: 'absolute',
              top: '30px',
              right: '30px',
              width: '15px',
              height: '15px',
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.08)',
              animation: 'float 5s ease-in-out infinite reverse'
            }} />

            <h1 style={{
              margin: 0,
              color: 'white',
              fontSize: fontSizes['2xl'],
              fontWeight: 700,
              textShadow: '0 2px 4px rgba(0,0,0,0.3)'
            }}>
              {t('profile.headerTitle')}
            </h1>
          </div>
        </div>

        {/* Conteúdo rolável */}
        <div style={{ flex: 1, overflow: 'auto' }}>
          <div style={{
            maxWidth: 1080,
            margin: '0 auto',
            padding: '20px 16px',
            display: 'grid',
            gap: 20,
            paddingBottom: '100px'
          }}>

            <section className="sc-profile-identity sc-panel" aria-labelledby="profile-chef-name">
              <div className="sc-profile-identity-orbit" aria-hidden="true" />
              <div className="sc-profile-badge-stage">
                <BadgeLevelIcon
                  level={currentLevelNumber}
                  size={132}
                  state="current"
                  label={t('gamification.badgeAria', { level: currentLevelNumber, name: currentLevelName })}
                />
                <span>{t('profile.levelLabel', { level: currentLevelNumber })}</span>
              </div>
              <div className="sc-profile-identity-copy">
                <span className="sc-profile-rank-name">{currentLevelName}</span>
                <h2 id="profile-chef-name" className="sc-display">
                  <User size={20} aria-hidden="true" /> {t('profile.chefNamePrefix')} {userName}
                </h2>
                <p><Crown size={15} aria-hidden="true" /> {status}</p>
              </div>
            </section>

            {/* Gamificação */}
            <div className="slide-in">
              <GamificationCard
                totalPoints={stats?.total_points}
                recipesViewed={stats?.recipes_viewed}
                recipesSavedCount={stats?.recipes_saved_count}
                cookingDays={stats?.cooking_days}
              />
            </div>

            <LevelCollection totalPoints={stats?.total_points} />

            {/* Seções de navegação modernas */}
            <div className="sc-profile-actions-panel" data-theme={theme}>
              <NavItem
                icon="notifications"
                title={t('profile.notifications')}
                subtitle={t('profile.notificationsSubtitle')}
                onClick={() => navigate(appPath('/notifications'))}
              />
              <NavItem
                icon="settings"
                title={t('profile.settings')}
                subtitle={t('profile.settingsSubtitle')}
                onClick={() => navigate(appPath('/preferences'))}
              />
              <NavItem
                icon="privacy"
                title={t('profile.privacy')}
                subtitle={t('profile.privacySubtitle')}
                onClick={() => navigate(appPath('/privacy'))}
              />
              <NavItem
                icon="help"
                title={t('profile.help')}
                subtitle={t('profile.helpSubtitle')}
                onClick={() => navigate(appPath('/help'))}
              />
            </div>

            {/* Ações de conta modernas */}
            <div className="sc-profile-account-actions" data-theme={theme}>
              <button
                onClick={() => navigate(appPath('/assinatura'))}
                className="sc-profile-account-button is-subscription"
              >
                <ProfileActionIcon name="subscription" size={46} />
                <span className="sc-profile-account-copy">
                  <strong>{t('profile.manageSubscription')}</strong>
                  <small>{t('profile.manageSubscriptionSubtitle')}</small>
                </span>
                <span className="sc-profile-account-arrow" aria-hidden="true"><ChevronRight size={18} /></span>
              </button>

              <button
                onClick={handleSignOut}
                className="sc-profile-account-button is-sign-out"
              >
                <ProfileActionIcon name="signOut" size={46} />
                <span className="sc-profile-account-copy">
                  <strong>{t('profile.signOut')}</strong>
                  <small>{t('profile.signOutSubtitle')}</small>
                </span>
                <span className="sc-profile-account-arrow" aria-hidden="true"><ChevronRight size={18} /></span>
              </button>
            </div>
          </div>
        </div>
        <BottomNav />
      </div>
    </>
  )
}

interface NavItemProps {
  icon: ProfileActionIconName;
  title: string;
  subtitle: string;
  onClick: () => void;
}
const NavItem: React.FC<NavItemProps> = ({ icon, title, subtitle, onClick }) => {
  return (
    <button
      onClick={onClick}
      className="sc-profile-action-card"
    >
      <ProfileActionIcon name={icon} size={52} />
      <span className="sc-profile-action-copy">
        <strong>{title}</strong>
        <small>{subtitle}</small>
      </span>
      <span className="sc-profile-action-arrow" aria-hidden="true"><ChevronRight size={18} /></span>
    </button>
  )
}
