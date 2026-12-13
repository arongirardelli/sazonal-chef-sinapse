import React from 'react'
import { CircleCheck, CircleX, Info, LoaderCircle, TriangleAlert } from 'lucide-react'
import { Toaster } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useAppPreferences } from '@/contexts/AppPreferencesContext'

export const AppToaster: React.FC = () => {
  const { t } = useTranslation()
  const { theme } = useAppPreferences()

  return (
    <Toaster
      className="sc-app-toaster"
      theme={theme}
      position="top-center"
      offset={{ top: 18 }}
      mobileOffset={{
        top: 'calc(env(safe-area-inset-top, 0px) + 10px)',
        left: 'max(12px, env(safe-area-inset-left, 0px))',
        right: 'max(12px, env(safe-area-inset-right, 0px))'
      }}
      gap={10}
      visibleToasts={3}
      expand={false}
      richColors={false}
      closeButton={false}
      swipeDirections={['left', 'right']}
      containerAriaLabel={t('notifications.ariaLabel')}
      icons={{
        success: <CircleCheck size={19} strokeWidth={2.4} aria-hidden="true" />,
        info: <Info size={19} strokeWidth={2.4} aria-hidden="true" />,
        warning: <TriangleAlert size={19} strokeWidth={2.4} aria-hidden="true" />,
        error: <CircleX size={19} strokeWidth={2.4} aria-hidden="true" />,
        loading: <LoaderCircle className="sc-toast-loader" size={19} strokeWidth={2.4} aria-hidden="true" />
      }}
      toastOptions={{
        className: 'sc-app-toast',
        duration: 4200,
        closeButtonAriaLabel: t('notifications.close')
      }}
    />
  )
}
