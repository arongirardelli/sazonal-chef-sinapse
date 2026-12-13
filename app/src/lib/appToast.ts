import type React from 'react'
import { toast as sonnerToast, type ExternalToast } from 'sonner'

type ToastMessage = React.ReactNode | (() => React.ReactNode)
type ToastKind = 'default' | 'success' | 'info' | 'warning' | 'error' | 'loading'

const DURATION: Record<Exclude<ToastKind, 'loading'>, number> = {
  default: 4200,
  success: 3400,
  info: 4200,
  warning: 6000,
  error: 7600
}

function optionsFor(kind: ToastKind, options: ExternalToast = {}): ExternalToast {
  const semanticClass = `sc-toast-${kind}`
  const className = [options.className, semanticClass].filter(Boolean).join(' ')
  const isPersistent = kind === 'loading'
  const needsManualDismiss = kind === 'warning' || kind === 'error'

  return {
    ...options,
    className,
    duration: options.duration ?? (isPersistent ? Infinity : DURATION[kind]),
    closeButton: options.closeButton ?? needsManualDismiss,
    dismissible: options.dismissible ?? true
  }
}

const showDefault = (message: ToastMessage, options?: ExternalToast) =>
  sonnerToast(message, optionsFor('default', options))

export const appToast = Object.assign(showDefault, {
  success: (message: ToastMessage, options?: ExternalToast) =>
    sonnerToast.success(message, optionsFor('success', options)),
  info: (message: ToastMessage, options?: ExternalToast) =>
    sonnerToast.info(message, optionsFor('info', options)),
  warning: (message: ToastMessage, options?: ExternalToast) =>
    sonnerToast.warning(message, optionsFor('warning', options)),
  error: (message: ToastMessage, options?: ExternalToast) =>
    sonnerToast.error(message, optionsFor('error', options)),
  loading: (message: ToastMessage, options?: ExternalToast) =>
    sonnerToast.loading(message, optionsFor('loading', options)),
  message: (message: ToastMessage, options?: ExternalToast) =>
    sonnerToast.message(message, optionsFor('info', options)),
  custom: sonnerToast.custom,
  promise: sonnerToast.promise,
  dismiss: sonnerToast.dismiss,
  getHistory: sonnerToast.getHistory,
  getToasts: sonnerToast.getToasts
})
