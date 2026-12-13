import React, { useState } from 'react'
import { usePWA } from '@/hooks/usePWA'
import { useOffline } from '@/hooks/useOffline'
import { usePushNotifications } from '@/hooks/usePushNotifications'
import { useTranslation } from 'react-i18next'

interface PWAStatusProps {
  showDetails?: boolean
  className?: string
}

export const PWAStatus: React.FC<PWAStatusProps> = ({ 
  showDetails = false, 
  className = '' 
}) => {
  const [isExpanded, setIsExpanded] = useState(false)
  const { t, i18n } = useTranslation()
  const pwa = usePWA()
  const offline = useOffline()
  const push = usePushNotifications()

  const getStatusColor = () => {
    if (!pwa.isOnline) return 'text-red-500'
    if (offline.syncInProgress) return 'text-yellow-500'
    if (pwa.isInstalled) return 'text-green-500'
    return 'text-blue-500'
  }

  const getStatusText = () => {
    if (!pwa.isOnline) return t('pwaStatus.offline')
    if (offline.syncInProgress) return t('pwaStatus.syncing')
    if (pwa.isInstalled) return t('pwaStatus.installed')
    if (pwa.isInstallable) return t('pwaStatus.installable')
    return t('pwaStatus.online')
  }

  const getStatusIcon = () => {
    if (!pwa.isOnline) return '📡'
    if (offline.syncInProgress) return '🔄'
    if (pwa.isInstalled) return '📱'
    if (pwa.isInstallable) return '⬇️'
    return '🌐'
  }

  if (!showDetails) {
    return (
      <div className={`flex items-center space-x-2 ${className}`}>
        <span className="text-lg">{getStatusIcon()}</span>
        <span className={`text-sm font-medium ${getStatusColor()}`}>
          {getStatusText()}
        </span>
      </div>
    )
  }

  return (
    <div className={`bg-white rounded-lg shadow-md p-4 ${className}`}>
      <div 
        className="flex items-center justify-between cursor-pointer"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center space-x-2">
          <span className="text-lg">{getStatusIcon()}</span>
          <span className={`font-medium ${getStatusColor()}`}>
            {getStatusText()}
          </span>
        </div>
        <span className="text-gray-400">
          {isExpanded ? '▲' : '▼'}
        </span>
      </div>

      {isExpanded && (
        <div className="mt-4 space-y-3">
          {/* Status PWA */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-600">{t('pwaStatus.installedLabel')}</span>
              <span className={`ml-2 ${pwa.isInstalled ? 'text-green-500' : 'text-gray-400'}`}>
                {pwa.isInstalled ? t('pwaStatus.yes') : t('pwaStatus.no')}
              </span>
            </div>
            <div>
              <span className="text-gray-600">{t('pwaStatus.installableLabel')}</span>
              <span className={`ml-2 ${pwa.isInstallable ? 'text-green-500' : 'text-gray-400'}`}>
                {pwa.isInstallable ? t('pwaStatus.yes') : t('pwaStatus.no')}
              </span>
            </div>
            <div>
              <span className="text-gray-600">{t('pwaStatus.onlineLabel')}</span>
              <span className={`ml-2 ${pwa.isOnline ? 'text-green-500' : 'text-red-500'}`}>
                {pwa.isOnline ? t('pwaStatus.yes') : t('pwaStatus.no')}
              </span>
            </div>
            <div>
              <span className="text-gray-600">{t('pwaStatus.updateLabel')}</span>
              <span className={`ml-2 ${pwa.isUpdateAvailable ? 'text-yellow-500' : 'text-gray-400'}`}>
                {pwa.isUpdateAvailable ? t('pwaStatus.available') : t('pwaStatus.updated')}
              </span>
            </div>
          </div>

          {/* Status Offline */}
          <div className="border-t pt-3">
            <h4 className="font-medium text-gray-800 mb-2">{t('pwaStatus.offlineData')}</h4>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-600">{t('pwaStatus.recipes')}</span>
                <span className="ml-2 text-blue-500">
                  {offline.offlineData.recipes.length}
                </span>
              </div>
              <div>
                <span className="text-gray-600">{t('pwaStatus.saved')}</span>
                <span className="ml-2 text-blue-500">
                  {offline.offlineData.savedRecipes.length}
                </span>
              </div>
              <div>
                <span className="text-gray-600">{t('pwaStatus.pendingActions')}</span>
                <span className="ml-2 text-orange-500">
                  {offline.pendingActions.length}
                </span>
              </div>
              <div>
                <span className="text-gray-600">{t('pwaStatus.lastSync')}</span>
                <span className="ml-2 text-gray-500">
                  {offline.lastSyncTime ? 
                    new Date(offline.lastSyncTime).toLocaleTimeString(i18n.language) :
                    t('pwaStatus.never')
                  }
                </span>
              </div>
            </div>
          </div>

          {/* Status Notificações */}
          <div className="border-t pt-3">
            <h4 className="font-medium text-gray-800 mb-2">{t('pwaStatus.notifications')}</h4>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-600">{t('pwaStatus.supported')}</span>
                <span className={`ml-2 ${push.isSupported ? 'text-green-500' : 'text-gray-400'}`}>
                  {push.isSupported ? t('pwaStatus.yes') : t('pwaStatus.no')}
                </span>
              </div>
              <div>
                <span className="text-gray-600">{t('pwaStatus.active')}</span>
                <span className={`ml-2 ${push.isSubscribed ? 'text-green-500' : 'text-gray-400'}`}>
                  {push.isSubscribed ? t('pwaStatus.yes') : t('pwaStatus.no')}
                </span>
              </div>
              <div>
                <span className="text-gray-600">{t('pwaStatus.permission')}</span>
                <span className={`ml-2 ${
                  push.permission === 'granted' ? 'text-green-500' : 
                  push.permission === 'denied' ? 'text-red-500' : 
                  'text-yellow-500'
                }`}>
                  {push.permission === 'granted' ? t('pwaStatus.granted') :
                   push.permission === 'denied' ? t('pwaStatus.denied') :
                   t('pwaStatus.pending')}
                </span>
              </div>
              <div>
                <span className="text-gray-600">{t('pwaStatus.status')}</span>
                <span className={`ml-2 ${push.isBusy ? 'text-yellow-500' : 'text-gray-400'}`}>
                  {push.isBusy ? t('pwaStatus.processing') : t('pwaStatus.ready')}
                </span>
              </div>
            </div>
          </div>

          {/* Ações */}
          <div className="border-t pt-3">
            <h4 className="font-medium text-gray-800 mb-2">{t('pwaStatus.actions')}</h4>
            <div className="flex flex-wrap gap-2">
              {pwa.isInstallable && (
                <button
                  onClick={pwa.installPWA}
                  className="px-3 py-1 bg-green-500 text-white text-xs rounded-md hover:bg-green-600 transition-colors"
                >
                  {t('pwaStatus.install')}
                </button>
              )}
              
              {pwa.isUpdateAvailable && (
                <button
                  onClick={pwa.updateApp}
                  className="px-3 py-1 bg-blue-500 text-white text-xs rounded-md hover:bg-blue-600 transition-colors"
                >
                  {t('pwaStatus.update')}
                </button>
              )}
              
              {pwa.isOnline && !offline.syncInProgress && (
                <button
                  onClick={offline.syncData}
                  className="px-3 py-1 bg-purple-500 text-white text-xs rounded-md hover:bg-purple-600 transition-colors"
                >
                  {t('pwaStatus.sync')}
                </button>
              )}
              
              {push.isSupported && !push.isSubscribed && (
                <button
                  onClick={push.subscribe}
                  disabled={push.isBusy}
                  className="px-3 py-1 bg-orange-500 text-white text-xs rounded-md hover:bg-orange-600 transition-colors disabled:opacity-50"
                >
                  {t('pwaStatus.enableNotifications')}
                </button>
              )}
              
              {push.isSubscribed && (
                <button
                  onClick={push.unsubscribe}
                  disabled={push.isBusy}
                  className="px-3 py-1 bg-red-500 text-white text-xs rounded-md hover:bg-red-600 transition-colors disabled:opacity-50"
                >
                  {t('pwaStatus.disableNotifications')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
