import type { BillingMarket } from '@/config/subscription'

export type AccessLevel = 'catalog' | 'premium' | 'account'

export interface AccessCapabilities {
  canBrowseRecipes: boolean
  canUseMenu: boolean
  canUseShoppingList: boolean
  canUseDiet: boolean
  canManageSubscription: boolean
}

export function resolveAccessCapabilities(
  market: BillingMarket,
  subscriptionStatus: string,
): AccessCapabilities {
  // O produto é uma assinatura fechada: trial válido ou assinatura ativa
  // liberam o aplicativo inteiro. Qualquer outro estado exibe o paywall.
  const hasAppAccess = subscriptionStatus === 'active' ||
    (market === 'BR' && subscriptionStatus === 'trial')

  return {
    canBrowseRecipes: hasAppAccess,
    canUseMenu: hasAppAccess,
    canUseShoppingList: hasAppAccess,
    canUseDiet: hasAppAccess,
    canManageSubscription: hasAppAccess,
  }
}

export function canAccessLevel(capabilities: AccessCapabilities, level: AccessLevel): boolean {
  if (level === 'account') return capabilities.canManageSubscription
  if (level === 'catalog') return capabilities.canBrowseRecipes
  return capabilities.canUseMenu && capabilities.canUseShoppingList && capabilities.canUseDiet
}
