import React, { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/contexts/AuthContext'

interface PWAInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type MobilePlatform = 'android' | 'ios' | 'other'

const DISMISS_FOR_MS = 7 * 24 * 60 * 60 * 1000

const detectMobilePlatform = (): MobilePlatform => {
  const userAgent = navigator.userAgent
  if (/Android/i.test(userAgent)) return 'android'
  if (/iPad|iPhone|iPod/i.test(userAgent)) return 'ios'
  if (/Macintosh/i.test(userAgent) && navigator.maxTouchPoints > 1) return 'ios'
  return 'other'
}

const isStandalone = () => {
  const navigatorWithStandalone = navigator as Navigator & { standalone?: boolean }
  return window.matchMedia('(display-mode: standalone)').matches ||
    navigatorWithStandalone.standalone === true ||
    document.referrer.includes('android-app://')
}

export const PWAInstallPrompt: React.FC = () => {
  const { t } = useTranslation()
  const location = useLocation()
  const { user, loading, checkingSubscription } = useAuth()
  const [deferredPrompt, setDeferredPrompt] = useState<PWAInstallPromptEvent | null>(null)
  const [showPrompt, setShowPrompt] = useState(false)
  const [installed, setInstalled] = useState(() => isStandalone())
  const platform = useMemo(() => detectMobilePlatform(), [])
  const isAppHome = location.pathname === '/inicio' || location.pathname === '/es/inicio'

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault()
      setDeferredPrompt(event as PWAInstallPromptEvent)
    }
    const handleInstalled = () => {
      setInstalled(true)
      setShowPrompt(false)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [])

  useEffect(() => {
    const eligible = Boolean(
      user &&
      !loading &&
      !checkingSubscription &&
      isAppHome &&
      platform !== 'other' &&
      !installed,
    )

    if (!eligible || !user) {
      setShowPrompt(false)
      return
    }

    const shownKey = `sazonalchef:pwa-prompt-shown:${user.id}`
    const dismissedKey = `sazonalchef:pwa-prompt-dismissed:${user.id}`
    const dismissedAt = Number(localStorage.getItem(dismissedKey) || 0)
    if (sessionStorage.getItem(shownKey) || Date.now() - dismissedAt < DISMISS_FOR_MS) return

    sessionStorage.setItem(shownKey, '1')
    setShowPrompt(true)
  }, [checkingSubscription, installed, isAppHome, loading, platform, user])

  const handleInstall = async () => {
    if (!deferredPrompt) return
    await deferredPrompt.prompt()
    const result = await deferredPrompt.userChoice
    setDeferredPrompt(null)
    setShowPrompt(false)
    if (result.outcome === 'accepted') setInstalled(true)
  }

  const handleDismiss = () => {
    if (user) {
      localStorage.setItem(`sazonalchef:pwa-prompt-dismissed:${user.id}`, String(Date.now()))
    }
    setShowPrompt(false)
  }

  if (!showPrompt || installed || platform === 'other') return null

  const instructionKey = platform === 'ios'
    ? 'pwaInstall.iosInstructions'
    : deferredPrompt
      ? 'pwaInstall.androidReady'
      : 'pwaInstall.androidInstructions'

  return (
    <aside
      role="dialog"
      aria-label={t('pwaInstall.title')}
      style={{
        position: 'fixed',
        bottom: 'calc(92px + env(safe-area-inset-bottom))',
        left: 12,
        right: 12,
        maxWidth: 460,
        margin: '0 auto',
        background: 'linear-gradient(135deg, #A8582B 0%, #D18443 100%)',
        color: '#fff',
        padding: 16,
        borderRadius: 18,
        boxShadow: '0 18px 44px rgba(71, 40, 20, 0.28)',
        zIndex: 60,
      }}
    >
      <div style={{ display: 'flex', gap: 11, alignItems: 'flex-start' }}>
        <span aria-hidden="true" style={{ fontSize: 22 }}>📲</span>
        <div style={{ flex: 1 }}>
          <strong style={{ display: 'block', fontSize: 16, marginBottom: 5 }}>
            {t('pwaInstall.title')}
          </strong>
          <span style={{ display: 'block', fontSize: 13, lineHeight: 1.45, opacity: 0.96 }}>
            {t(instructionKey)}
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 13 }}>
        <button
          type="button"
          onClick={handleDismiss}
          style={{
            background: 'transparent', color: '#fff', border: '1px solid rgba(255,255,255,.62)',
            padding: '9px 15px', borderRadius: 9, cursor: 'pointer', fontWeight: 700,
          }}
        >
          {platform === 'ios' || !deferredPrompt ? t('pwaInstall.understood') : t('pwaInstall.later')}
        </button>
        {platform === 'android' && deferredPrompt && (
          <button
            type="button"
            onClick={() => void handleInstall()}
            style={{
              background: '#fff', color: '#A8582B', border: 0, padding: '9px 16px',
              borderRadius: 9, cursor: 'pointer', fontWeight: 800,
            }}
          >
            {t('pwaInstall.install')}
          </button>
        )}
      </div>
    </aside>
  )
}
