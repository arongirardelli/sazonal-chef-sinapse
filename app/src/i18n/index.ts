import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import ptBR from './locales/pt-BR.json'
import esLatam from './locales/es-419.json'

export const SUPPORTED_LOCALES = ['pt-BR', 'es-419'] as const
export type SupportedLocale = typeof SUPPORTED_LOCALES[number]
export const DEFAULT_LOCALE: SupportedLocale = 'pt-BR'

// Idioma inicial, na ordem de prioridade documentada em AppPreferencesContext:
// 1) ?lang= explícito na URL (link de campanha) 2) preferência salva
// (localStorage / user_settings.locale) 3) padrão pt-BR. Nunca detecta pelo
// navigator.language/Accept-Language como fonte principal — ver decisão no
// chat sobre por que IP/idioma do navegador não são confiáveis para isso.
function resolveInitialLocale(): SupportedLocale {
  try {
    if (/^\/es(?:\/|$)/i.test(window.location.pathname)) return 'es-419'

    const urlLang = new URLSearchParams(window.location.search).get('lang')
    if (urlLang === 'es' || urlLang === 'es-419') return 'es-419'
    if (urlLang === 'pt' || urlLang === 'pt-BR') return 'pt-BR'

    // Só confia no valor salvo se ele veio de uma escolha explícita
    // (seletor de Preferências ou ?lang= — ver AppPreferencesContext).
    // Sem o marcador, o valor pode ter vazado de uma visita a /es/* de
    // antes da correção de 2026-09-11 — nesse caso ignora e cai no padrão.
    const explicit = localStorage.getItem('sazonalchef_locale_explicit') === '1'
    const stored = localStorage.getItem('sazonalchef_locale')
    if (explicit && (stored === 'es-419' || stored === 'pt-BR')) return stored
  } catch {
    // localStorage indisponível (modo privado, etc.) — segue com o padrão
  }
  return DEFAULT_LOCALE
}

i18n.use(initReactI18next).init({
  resources: {
    'pt-BR': { translation: ptBR },
    'es-419': { translation: esLatam },
  },
  lng: resolveInitialLocale(),
  fallbackLng: DEFAULT_LOCALE,
  interpolation: { escapeValue: false },
  returnEmptyString: false,
})

export default i18n
