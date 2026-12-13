import type React from 'react'

// Compatibilidade temporária para chamadas antigas. O visual e a responsividade
// agora pertencem ao AppToaster + CSS global, evitando estilos inline divergentes.
const inheritedToastStyle: React.CSSProperties = {}

export const toastStyles = {
  default: inheritedToastStyle,
  success: inheritedToastStyle,
  error: inheritedToastStyle,
  warning: inheritedToastStyle,
  info: inheritedToastStyle
}

export const createToast = {
  success: (message: string) => ({ content: message, style: toastStyles.success }),
  error: (message: string) => ({ content: message, style: toastStyles.error }),
  warning: (message: string) => ({ content: message, style: toastStyles.warning }),
  info: (message: string) => ({ content: message, style: toastStyles.info }),
  default: (message: string) => ({ content: message, style: toastStyles.default })
}
