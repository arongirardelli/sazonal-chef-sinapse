// Analytics Utility for Sazonal Chef (app)
// Espelha sazonalchef-landing-final/sazonalchef-modern/src/utils/analytics.ts —
// mesmo dataLayer, mesmo GTM (id removido), para fechar o funil landing -> app.

declare global {
    interface Window {
        dataLayer: any[]
    }
}

if (typeof window !== 'undefined') {
    window.dataLayer = window.dataLayer || []
}

type Currency = 'BRL' | 'USD'

interface SignUpEvent {
    event: 'cadastro'
    method?: string
}

interface MenuCreatedEvent {
    event: 'primeiro_cardapio'
}

interface ShoppingListEvent {
    event: 'lista_gerada'
}

interface PaywallViewEvent {
    event: 'paywall_visto'
    source: string
}

interface InitiateCheckoutEvent {
    event: 'checkout_iniciado'
    content_name: 'app_sazonal_chef_mensal' | 'app_sazonal_chef_anual'
    value: number
    currency: Currency
    source: string
}

interface PurchaseEvent {
    event: 'pago'
    plan_type: string
}

type AnalyticsEvent =
    | SignUpEvent
    | MenuCreatedEvent
    | ShoppingListEvent
    | PaywallViewEvent
    | InitiateCheckoutEvent
    | PurchaseEvent
    | { event: string; [key: string]: any }

export const pushToDataLayer = (eventData: AnalyticsEvent) => {
    if (typeof window !== 'undefined') {
        window.dataLayer.push(eventData)
        if (import.meta.env.DEV) {
            console.log('dataLayer push:', eventData)
        }
    }
}
