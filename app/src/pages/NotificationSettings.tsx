import React, { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { supabase } from '@/integrations/supabase'
import { BottomNav } from '@/components/BottomNav'
import { ArrowLeft } from 'lucide-react'
import { CulinaryMedallionIcon, type CulinaryMedallionIconName } from '@/components/CulinaryMedallionIcon'
import { useNavigate } from 'react-router-dom'
import { appToast as toast } from '@/lib/appToast'
import { toastStyles } from '@/lib/toastStyles'
import { usePushNotifications } from '@/hooks/usePushNotifications'
import { useMarketPath } from '@/hooks/useMarketPath'
import { useAppPreferences } from '../contexts/AppPreferencesContext'

export const NotificationSettings: React.FC = () => {
  const { colors, theme } = useAppPreferences()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const appPath = useMarketPath()
  const [userId, setUserId] = useState<string | null>(null)
  const [settings, setSettings] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [notificationsEnabled, setNotificationsEnabled] = useState(false)
  // Hook com funções de push notifications
  const { isSupported, isSubscribed, isBusy, permission, subscribe, unsubscribe, sendLocalNotification, refreshSubscriptionState } = usePushNotifications()

  useEffect(() => {
    loadUserSettings()
  }, [])

  const loadUserSettings = async () => {
    try {
      const { data } = await supabase.auth.getSession()
      const uid = data.session?.user?.id
      setUserId(uid || null)

      if (uid) {
        let { data: userSettings, error } = await supabase
          .from('user_settings')
          .select('*')
          .eq('user_id', uid)
          .single()

        // Se não existe configuração, criar uma nova
        if (error && error.code === 'PGRST116') {
          console.log('Criando configurações iniciais para o usuário')
          const { data: newSettings, error: createError } = await supabase
            .from('user_settings')
            .insert({
              user_id: uid,
              email: data.session?.user?.email,
              seasonal_alerts_enabled: true,
              daily_recipes_enabled: false,
              cooking_reminders_enabled: false
            })
            .select('*')
            .single()

          if (createError) {
            console.error('Erro ao criar configurações:', createError)
            toast.error(t('notificationSettings.createSettingsError'), { style: toastStyles.error })
          } else {
            userSettings = newSettings
          }
        } else if (error) {
          console.error('Erro ao carregar configurações:', error)
          // Se for erro de conexão, não mostrar toast de erro
          if (!error.message?.includes('Failed to fetch') && !error.message?.includes('ERR_CONNECTION_CLOSED')) {
            toast.error(t('notificationSettings.loadSettingsError'), { style: toastStyles.error })
          }
        }

        if (userSettings) {
          setSettings(userSettings)

          // Definir se as notificações estão habilitadas globalmente
          const hasAnyEnabled = userSettings?.seasonal_alerts_enabled ||
            userSettings?.daily_recipes_enabled ||
            userSettings?.cooking_reminders_enabled
          setNotificationsEnabled(hasAnyEnabled || false)
        }
      }
    } catch (e) {
      console.error('Erro ao carregar configurações:', e)
      const error = e as Error
      // Se for erro de conexão, não mostrar toast de erro
      if (!error.message?.includes('Failed to fetch') && !error.message?.includes('ERR_CONNECTION_CLOSED')) {
        toast.error(t('notificationSettings.loadSettingsError'), { style: toastStyles.error })
      }
    }
    setLoading(false)
  }

  const updateSetting = async (key: string, value: any) => {
    if (!userId) return

    // Se o mestre está desativado, não permitir mudanças individuais
    if (!notificationsEnabled && value === true) {
      toast.warning(t('notificationSettings.masterToggleWarning'), { style: toastStyles.warning })
      return
    }

    try {
      const { error } = await supabase
        .from('user_settings')
        .update({ [key]: value, updated_at: new Date().toISOString() })
        .eq('user_id', userId)

      if (error) throw error

      const newSettings = { ...settings, [key]: value }
      setSettings(newSettings)

      // Atualizar estado global das notificações apenas se não for o mestre
      if (key !== 'master_enabled') {
        const hasAnyEnabled = newSettings?.seasonal_alerts_enabled ||
          newSettings?.daily_recipes_enabled ||
          newSettings?.cooking_reminders_enabled
        setNotificationsEnabled(hasAnyEnabled || false)
      }

    } catch (error) {
      console.error('Erro ao atualizar:', error)
      toast.error(t('notificationSettings.saveSettingError'), { style: toastStyles.error })
    }
  }

  const handleMasterToggle = async () => {
    if (!userId) {
      toast.error(t('notificationSettings.loginRequired'), { style: toastStyles.error })
      return
    }

    try {
      if (notificationsEnabled) {
        // Desativar
        const newSettings = { ...settings, seasonal_alerts_enabled: false, daily_recipes_enabled: false, cooking_reminders_enabled: false }
        setSettings(newSettings)
        setNotificationsEnabled(false) // Atualização otimista

        await Promise.all([
          supabase.from('user_settings').update({ seasonal_alerts_enabled: false, updated_at: new Date().toISOString() }).eq('user_id', userId),
          supabase.from('user_settings').update({ daily_recipes_enabled: false, updated_at: new Date().toISOString() }).eq('user_id', userId),
          supabase.from('user_settings').update({ cooking_reminders_enabled: false, updated_at: new Date().toISOString() }).eq('user_id', userId)
        ])

        if (isSubscribed) await unsubscribe()
        toast.success(t('notificationSettings.disabledToast'), { style: {} })
        await refreshSubscriptionState()
      } else {
        const newSettings = { ...settings, seasonal_alerts_enabled: true, daily_recipes_enabled: true, cooking_reminders_enabled: true }
        setSettings(newSettings)
        setNotificationsEnabled(true) // Atualização otimista

        // Ativar no DB e SW paralelamente
        await Promise.all([
          supabase.from('user_settings').update({ seasonal_alerts_enabled: true, updated_at: new Date().toISOString() }).eq('user_id', userId),
          supabase.from('user_settings').update({ daily_recipes_enabled: true, updated_at: new Date().toISOString() }).eq('user_id', userId),
          supabase.from('user_settings').update({ cooking_reminders_enabled: true, updated_at: new Date().toISOString() }).eq('user_id', userId)
        ])

        if (isSupported && !isSubscribed) {
          const success = await subscribe()
          // Refresh o estado real do browser para o badge atualizar imediatamente
          await refreshSubscriptionState()
          if (success) {
            toast.success(t('notificationSettings.enabledToast'), { style: {} })
          } else if (permission === 'denied') {
            toast.error(t('notificationSettings.permissionDenied'), { style: {} })
          } else {
            toast.warning(t('notificationSettings.pushUnavailable'), { style: {} })
          }
        } else {
          await refreshSubscriptionState()
          toast.success(t('notificationSettings.preferencesSaved'), { style: {} })
        }
      }
    } catch (error) {
      console.error('Erro ao gerenciar notificações:', error)
      toast.error(t('notificationSettings.manageError'), { style: toastStyles.error })
    }
  }

  if (loading) {
    return (
      <div style={{ maxWidth: 1080, margin: '0 auto', padding: 16, backgroundColor: colors.background, minHeight: '100vh' }}>
        <div style={{ background: colors.surface, padding: 12, borderRadius: 8, color: colors.text, border: `1px solid ${colors.border}` }}>
          {t('notificationSettings.loading')}
        </div>
      </div>
    )
  }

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
            display: 'flex',
            alignItems: 'center',
            gap: 16,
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

            <button
              onClick={() => navigate(appPath('/perfil'))}
              style={{
                background: 'rgba(255,255,255,0.1)',
                border: 'none',
                padding: 12,
                borderRadius: 12,
                cursor: 'pointer',
                color: 'white',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.3s ease',
                backdropFilter: 'blur(10px)'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255,255,255,0.2)';
                e.currentTarget.style.transform = 'scale(1.05)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(255,255,255,0.1)';
                e.currentTarget.style.transform = 'scale(1)';
              }}
            >
              <ArrowLeft size={20} />
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <CulinaryMedallionIcon name="pushNotifications" size={42} className="sc-page-medallion-header" />
              <h1 style={{
                margin: 0,
                color: 'white',
                fontSize: '24px',
                fontWeight: 700,
                textShadow: '0 2px 4px rgba(0,0,0,0.3)'
              }}>
                {t('notificationSettings.headerTitle')}
              </h1>
            </div>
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

            {/* Card principal de configurações */}
            <div style={{
              background: theme === 'dark' ? '#2d2d2d' : 'white',
              borderRadius: 20,
              padding: 24,
              border: theme === 'dark' ? '1px solid #374151' : '1px solid rgba(44,85,48,0.1)',
              boxShadow: theme === 'dark' ? '0 2px 8px rgba(55, 65, 81, 0.125)' : '0 8px 32px rgba(0,0,0,0.08)',
              position: 'relative',
              overflow: 'hidden'
            }}>
              {/* Elemento decorativo */}
              <div style={{
                position: 'absolute',
                top: '-20px',
                right: '-20px',
                width: '80px',
                height: '80px',
                borderRadius: '50%',
                background: `linear-gradient(135deg, ${colors.primary}20, ${colors.accent}20)`,
                animation: 'pulse 3s ease-in-out infinite'
              }} />

              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                marginBottom: 24,
                position: 'relative',
                zIndex: 1
              }}>
                <CulinaryMedallionIcon name="pushNotifications" size={52} />
                <div>
                  <h3 style={{
                    margin: 0,
                    color: theme === 'dark' ? '#CD853F' : '#000000',
                    fontSize: '20px',
                    fontWeight: 700
                  }}>
                    {t('notificationSettings.cardTitle')}
                  </h3>
                  <p style={{
                    margin: 0,
                    color: theme === 'dark' ? '#f9fafb' : colors.textSecondary,
                    fontSize: '14px'
                  }}>
                    {t('notificationSettings.cardSubtitle')}
                  </p>
                </div>
              </div>

              <div style={{ display: 'grid', gap: 20 }}>
                {/* Notificações Push - Controla todas as outras */}
                <NotificationToggle
                  icon="pushNotifications"
                  title={t('notificationSettings.pushTitle')}
                  description={t('notificationSettings.pushDescription')}
                  enabled={notificationsEnabled}
                  onToggle={handleMasterToggle}
                  colors={colors}
                />

                {/* Alertas Sazonais */}
                <NotificationToggle
                  icon="seasonalAlerts"
                  title={t('notificationSettings.seasonalTitle')}
                  description={t('notificationSettings.seasonalDescription')}
                  enabled={settings?.seasonal_alerts_enabled || false}
                  onToggle={() => updateSetting('seasonal_alerts_enabled', !settings?.seasonal_alerts_enabled)}
                  disabled={!notificationsEnabled}
                  colors={colors}
                />

                {/* Receitas Diárias */}
                <NotificationToggle
                  icon="weeklyRecipes"
                  title={t('notificationSettings.dailyTitle')}
                  description={t('notificationSettings.dailyDescription')}
                  enabled={settings?.daily_recipes_enabled || false}
                  onToggle={() => updateSetting('daily_recipes_enabled', !settings?.daily_recipes_enabled)}
                  disabled={!notificationsEnabled}
                  colors={colors}
                />

                {/* Lembrete de Cozimento */}
                <NotificationToggle
                  icon="cookingReminder"
                  title={t('notificationSettings.reminderTitle')}
                  description={t('notificationSettings.reminderDescription')}
                  enabled={settings?.cooking_reminders_enabled || false}
                  onToggle={() => updateSetting('cooking_reminders_enabled', !settings?.cooking_reminders_enabled)}
                  disabled={!notificationsEnabled}
                  colors={colors}
                />

              </div>

            </div>
          </div>
        </div>
        <BottomNav />
      </div>
    </>
  )
}

interface NotificationToggleProps {
  icon: CulinaryMedallionIconName;
  title: string;
  description: string;
  enabled: boolean;
  onToggle: () => void;
  disabled?: boolean;
  colors: any;
}

const NotificationToggle: React.FC<NotificationToggleProps> = ({
  icon,
  title,
  description,
  enabled,
  onToggle,
  disabled = false,
  colors
}) => {
  return (
    <div className="sc-settings-medallion-card sc-notification-medallion-card" style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '16px',
      borderRadius: 16,
      background: enabled ? `${colors.primary}10` : 'transparent',
      border: `2px solid ${enabled ? colors.primary : 'rgba(44,85,48,0.1)'}`,
      transition: 'all 0.3s ease'
    }}>
      <div className="sc-settings-medallion-row">
        <CulinaryMedallionIcon name={icon} size={48} />
        <div>
          <div style={{
            fontWeight: 700,
            color: colors.text,
            fontSize: '16px',
            marginBottom: 4
          }}>
            {title}
          </div>
          <div style={{
            fontSize: '14px',
            color: colors.textSecondary
          }}>
            {description}
          </div>
        </div>
      </div>
      <button
        onClick={onToggle}
        disabled={disabled}
        style={{
          width: 52,
          height: 28,
          borderRadius: 14,
          background: enabled ? colors.primary : '#e5e7eb',
          border: 'none',
          position: 'relative',
          transition: 'all 0.3s ease',
          opacity: disabled ? 0.5 : 1,
          cursor: disabled ? 'not-allowed' : 'pointer',
          boxShadow: enabled ? '0 2px 8px rgba(44,85,48,0.3)' : '0 1px 3px rgba(0,0,0,0.1)'
        }}
        onMouseEnter={(e) => {
          if (!disabled) {
            e.currentTarget.style.transform = 'scale(1.05)';
            e.currentTarget.style.boxShadow = enabled
              ? '0 4px 12px rgba(44,85,48,0.4)'
              : '0 2px 6px rgba(0,0,0,0.15)';
          }
        }}
        onMouseLeave={(e) => {
          if (!disabled) {
            e.currentTarget.style.transform = 'scale(1)';
            e.currentTarget.style.boxShadow = enabled
              ? '0 2px 8px rgba(44,85,48,0.3)'
              : '0 1px 3px rgba(0,0,0,0.1)';
          }
        }}
      >
        <span style={{
          position: 'absolute',
          top: 3,
          left: enabled ? 28 : 3,
          width: 22,
          height: 22,
          borderRadius: '50%',
          background: '#fff',
          boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
          transition: 'left 0.3s ease, transform 0.3s ease',
          transform: enabled ? 'scale(1.1)' : 'scale(1)'
        }} />
      </button>
    </div>
  )
}
