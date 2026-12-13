import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/integrations/supabase'

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

interface PushState {
  isSupported: boolean
  isSubscribed: boolean
  isBusy: boolean
  permission: NotificationPermission
  subscription: PushSubscription | null
}

interface LocalNotifOptions {
  title: string
  body: string
  icon?: string
  tag?: string
  data?: Record<string, unknown>
}

// Registra o SW de forma garantida e retorna o registration
async function ensureServiceWorker(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration('/')
  if (existing?.active) return existing

  // Não estava registrado — registrar agora
  const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' })

  // Se o SW ainda está instalando, aguardar com timeout de 5s
  if (reg.active) return reg

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('SW activation timeout')), 5000)
    const worker = reg.installing ?? reg.waiting
    if (!worker) { clearTimeout(timeout); resolve(reg); return }
    worker.addEventListener('statechange', () => {
      if (worker.state === 'activated') {
        clearTimeout(timeout)
        resolve(reg)
      } else if (worker.state === 'redundant') {
        clearTimeout(timeout)
        reject(new Error('SW became redundant'))
      }
    })
  })
}

export function usePushNotifications() {
  const [state, setState] = useState<PushState>({
    isSupported: false,
    isSubscribed: false,
    isBusy: false,
    permission: 'default',
    subscription: null
  })

  useEffect(() => {
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) {
      return
    }
    const permission = Notification.permission
    setState(prev => ({ ...prev, isSupported: true, permission }))

    navigator.serviceWorker.getRegistration('/').then(reg => {
      if (!reg) return
      return reg.pushManager.getSubscription().then(sub => {
        setState(prev => ({ ...prev, isSubscribed: !!sub, subscription: sub ?? null }))
      })
    }).catch(() => { })
  }, [])

  const requestPermission = useCallback(async () => {
    try {
      const p = await Notification.requestPermission()
      setState(prev => ({ ...prev, permission: p }))
      return p === 'granted'
    } catch { return false }
  }, [])

  const subscribe = useCallback(async (): Promise<boolean> => {
    if (!state.isSupported || !VAPID_PUBLIC_KEY) return false

    setState(prev => ({ ...prev, isBusy: true }))

    // Safety timeout — garante que isBusy sempre volta para false
    let resolved = false
    const safetyTimer = setTimeout(() => {
      if (!resolved) {
        console.warn('[Push] Timeout de segurança (12s) — resetando isBusy')
        setState(prev => ({ ...prev, isBusy: false }))
      }
    }, 12000)

    const done = (result: boolean) => {
      resolved = true
      clearTimeout(safetyTimer)
      return result
    }

    try {
      // 1. Permissão
      if (Notification.permission !== 'granted') {
        const ok = await requestPermission()
        if (!ok) { setState(prev => ({ ...prev, isBusy: false })); return done(false) }
      }

      // 2. SW garantido
      const reg = await ensureServiceWorker()

      // 3. Subscription (reutiliza se já existe)
      let sub = await reg.pushManager.getSubscription()
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY).buffer as ArrayBuffer
        })
      }

      // 4. Serializar e salvar
      const json = sub.toJSON()
      const { error } = await supabase.functions.invoke('save-push-subscription', {
        body: {
          subscription: {
            endpoint: json.endpoint,
            expirationTime: json.expirationTime ?? null,
            keys: { p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '' }
          }
        }
      })

      if (error) {
        console.error('[Push] Erro ao salvar subscription:', JSON.stringify(error))
        setState(prev => ({ ...prev, isBusy: false }))
        return done(false)
      }

      setState(prev => ({ ...prev, isSubscribed: true, subscription: sub, isBusy: false }))
      return done(true)

    } catch (err: unknown) {
      console.error('[Push] Erro no subscribe:', err instanceof Error ? err.message : err)
      setState(prev => ({ ...prev, isBusy: false }))
      return done(false)
    }
  }, [state.isSupported, requestPermission])

  const unsubscribe = useCallback(async (): Promise<boolean> => {
    setState(prev => ({ ...prev, isBusy: true }))
    try {
      const reg = await navigator.serviceWorker.getRegistration('/')
      const sub = await reg?.pushManager.getSubscription()
      if (sub) {
        await sub.unsubscribe()
        supabase.functions.invoke('remove-push-subscription', { body: { endpoint: sub.endpoint } }).catch(() => { })
        setState(prev => ({ ...prev, isSubscribed: false, subscription: null, isBusy: false }))
        return true
      }
      setState(prev => ({ ...prev, isBusy: false }))
      return false
    } catch {
      setState(prev => ({ ...prev, isBusy: false }))
      return false
    }
  }, [])

  const sendLocalNotification = useCallback(async (opts: LocalNotifOptions): Promise<boolean> => {
    if (!state.isSupported || Notification.permission !== 'granted') return false
    try {
      const reg = await navigator.serviceWorker.getRegistration('/')
      if (!reg) return false
      await reg.showNotification(opts.title, {
        body: opts.body,
        icon: opts.icon ?? '/icons/logo-sazonal.png',
        badge: '/icons/icon-96x96.png',
        tag: opts.tag ?? 'sazonal-chef',
        data: opts.data ?? {}
      })
      return true
    } catch { return false }
  }, [state.isSupported])

  // Re-lê o estado real do PushManager no browser (para sincronizar badge após toggle)
  const refreshSubscriptionState = useCallback(async () => {
    try {
      const reg = await navigator.serviceWorker.getRegistration('/')
      if (!reg) {
        setState(prev => ({ ...prev, isSubscribed: false, subscription: null }))
        return
      }
      const sub = await reg.pushManager.getSubscription()
      setState(prev => ({ ...prev, isSubscribed: !!sub, subscription: sub ?? null }))
    } catch { /* silencioso */ }
  }, [])

  const canSendNotifications = () => state.isSupported && state.permission === 'granted'

  return { ...state, requestPermission, subscribe, unsubscribe, sendLocalNotification, canSendNotifications, refreshSubscriptionState }
}

function urlBase64ToUint8Array(b64: string): Uint8Array {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)))
}
