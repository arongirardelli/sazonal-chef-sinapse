import { createContext, useContext, useState, useEffect, type ReactNode } from 'react'
import { supabase } from '@/integrations/supabase'
import i18n, { type SupportedLocale, DEFAULT_LOCALE, SUPPORTED_LOCALES } from '@/i18n'

export type ThemeType = 'light' | 'dark'
export type FontSizeType = 'small' | 'medium' | 'large'
export type { SupportedLocale }

interface AppPreferencesContextType {
  theme: ThemeType
  fontSize: FontSizeType
  locale: SupportedLocale
  setTheme: (theme: ThemeType) => void
  setFontSize: (fontSize: FontSizeType) => void
  setLocale: (locale: SupportedLocale) => void
  setEntryLocale: (locale: SupportedLocale) => void
  colors: {
    background: string
    surface: string
    primary: string
    secondary: string
    text: string
    textSecondary: string
    border: string
    accent: string
  }
  fontSizes: {
    xs: string
    sm: string
    base: string
    lg: string
    xl: string
    '2xl': string
    '3xl': string
  }
}

const AppPreferencesContext = createContext<AppPreferencesContextType | undefined>(undefined)

interface AppPreferencesProviderProps {
  children: ReactNode
}

export function AppPreferencesProvider({ children }: AppPreferencesProviderProps) {
  const [theme, setThemeState] = useState<ThemeType>('light')
  const [fontSize, setFontSizeState] = useState<FontSizeType>('medium')
  const [locale, setLocaleState] = useState<SupportedLocale>(i18n.language as SupportedLocale || DEFAULT_LOCALE)
  const [userId, setUserId] = useState<string | null>(null)

  // Carregar preferências do localStorage e banco de dados
  useEffect(() => {
    loadPreferences()
  }, [])

  const loadPreferences = async () => {
    try {
      // 1. Carrega do localStorage primeiro (para UX imediata)
      const savedTheme = localStorage.getItem('app-theme') as ThemeType
      const savedFontSize = localStorage.getItem('app-font-size') as FontSizeType

      if (savedTheme && (savedTheme === 'light' || savedTheme === 'dark')) {
        setThemeState(savedTheme)
      }

      if (savedFontSize && ['small', 'medium', 'large'].includes(savedFontSize)) {
        setFontSizeState(savedFontSize)
      }

      // Idioma: prefixo /es no path é sinal de rota (LATAM), não preferência
      // durável — cada carregamento de /es/* já resolve pra es-419 sozinho
      // (ver `resolveInitialLocale` em `i18n/index.ts`), então aplicamos sem
      // persistir em localStorage nem no perfil. Do contrário, uma única
      // visita a /es/login gravaria es-419 e "vazaria" pra rota canônica
      // pt-BR (/login) em qualquer visita futura nesse navegador, ou
      // sobrescreveria o idioma salvo de um usuário já logado — bug real,
      // corrigido em 2026-09-11.
      const isSpanishEntry = /^\/es(?:\/|$)/i.test(window.location.pathname)
      if (isSpanishEntry) {
        await applyLocale('es-419', null, false)
      }

      // ?lang= explícito na URL (link de campanha) manda sempre, mesmo por
      // cima de uma preferência já salva — é assim que uma campanha paga em
      // espanhol consegue trocar o idioma de um link direto, sem depender de
      // detecção de IP/navegador (ver decisão de arquitetura). Esse, sim, é
      // um sinal de escolha explícita e por isso persiste.
      const explicitUrlLang = new URLSearchParams(window.location.search).get('lang')
      if (explicitUrlLang === 'es' || explicitUrlLang === 'es-419') {
        await applyLocale('es-419', null)
      } else if (explicitUrlLang === 'pt' || explicitUrlLang === 'pt-BR') {
        await applyLocale('pt-BR', null)
      }
      // Sem ?lang= na URL e fora de /es: `i18n.resolveInitialLocale()` já
      // aplicou o valor salvo em localStorage (ou o padrão pt-BR) antes
      // deste provider montar.

      // 2. Tenta carregar do banco de dados (para sincronização)
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.user?.id) {
        setUserId(session.user.id)

        const { data: userSettings } = await supabase
          .from('user_settings')
          .select('font_size, dark_mode, locale')
          .eq('user_id', session.user.id)
          .single()

        if (userSettings) {
          // Sincroniza com o banco se houver dados
          if (userSettings.font_size && ['small', 'medium', 'large'].includes(userSettings.font_size)) {
            setFontSizeState(userSettings.font_size as FontSizeType)
            localStorage.setItem('app-font-size', userSettings.font_size)
          }

          if (userSettings.dark_mode !== null) {
            const dbTheme: ThemeType = userSettings.dark_mode ? 'dark' : 'light'
            setThemeState(dbTheme)
            localStorage.setItem('app-theme', dbTheme)
          }

          // Locale salvo no perfil só prevalece se não veio um sinal de idioma
          // explícito nesta visita — /es no path ou ?lang= (uma campanha em
          // espanhol, ou a própria página /es/login, não devem ser
          // silenciosamente sobrescritas pelo idioma que o usuário salvou da
          // última vez que usou o app em outro contexto).
          const forcedLangThisVisit = isSpanishEntry || explicitUrlLang
          if (!forcedLangThisVisit && userSettings.locale && (SUPPORTED_LOCALES as readonly string[]).includes(userSettings.locale)) {
            await applyLocale(userSettings.locale as SupportedLocale, null)
          } else if (explicitUrlLang) {
            // Propaga o idioma escolhido nesta visita de volta pro perfil,
            // para as próximas sessões (app, e-mail, etc.) já nascerem certas.
            // Não faz isso para /es sozinho — chegar em /es/login não deve
            // sobrescrever silenciosamente o idioma salvo da conta.
            await applyLocale(locale, session.user.id)
          }
        }
      }
    } catch (error) {
      console.error('Erro ao carregar preferências:', error)
      // Em caso de erro, mantém as preferências do localStorage
    }
  }

  // Aplica o idioma no i18next e, se `persist` for true, também no
  // localStorage e (se houver usuário logado — uid passado explicitamente,
  // pois `userId` do state pode ainda não ter sido setado na primeira carga)
  // em `user_settings.locale`. `persist: false` é usado para a detecção
  // automática por path (/es), que não deve deixar rastro além da sessão
  // atual — ver comentário em `loadPreferences`.
  const applyLocale = async (newLocale: SupportedLocale, uidOverride: string | null, persist: boolean = true) => {
    setLocaleState(newLocale)
    i18n.changeLanguage(newLocale)
    if (!persist) return
    try {
      localStorage.setItem('sazonalchef_locale', newLocale)
      // Marca como escolha explícita — só assim `i18n.resolveInitialLocale()`
      // confia nesse valor num carregamento futuro de rota canônica (sem
      // /es nem ?lang=). Ver comentário lá.
      localStorage.setItem('sazonalchef_locale_explicit', '1')
    } catch { /* ignore */ }

    const uid = uidOverride ?? userId
    if (uid) {
      try {
        await supabase
          .from('user_settings')
          .update({ locale: newLocale, updated_at: new Date().toISOString() })
          .eq('user_id', uid)
      } catch (error) {
        console.error('Erro ao salvar idioma no banco:', error)
      }
    }
  }

  const setTheme = async (newTheme: ThemeType) => {
    setThemeState(newTheme)
    localStorage.setItem('app-theme', newTheme)
    
    // Sincroniza com o banco de dados
    if (userId) {
      try {
        await supabase
          .from('user_settings')
          .update({ 
            dark_mode: newTheme === 'dark',
            updated_at: new Date().toISOString()
          })
          .eq('user_id', userId)
      } catch (error) {
        console.error('Erro ao salvar tema no banco:', error)
      }
    }
  }

  const setFontSize = async (newFontSize: FontSizeType) => {
    setFontSizeState(newFontSize)
    localStorage.setItem('app-font-size', newFontSize)
    
    // Sincroniza com o banco de dados
    if (userId) {
      try {
        await supabase
          .from('user_settings')
          .update({ 
            font_size: newFontSize,
            updated_at: new Date().toISOString()
          })
          .eq('user_id', userId)
      } catch (error) {
        console.error('Erro ao salvar tamanho da fonte no banco:', error)
      }
    }
  }

  // Troca manual de idioma (seletor nas Preferências) — sempre sincroniza
  // com o banco imediatamente, já que aqui sempre há um usuário decidindo
  // ativamente, ao contrário da resolução automática em `loadPreferences`.
  const setLocale = (newLocale: SupportedLocale) => {
    applyLocale(newLocale, userId)
  }

  // Troca de idioma por entrada de rota (ex.: <SpanishEntry> em /es/* no
  // main.tsx, para navegação client-side sem reload). Não persiste em
  // localStorage nem no perfil — o path já resolve o idioma sozinho a cada
  // carregamento, então gravar aqui só criaria o mesmo vazamento pra rota
  // canônica pt-BR que este mecanismo existe pra evitar.
  const setEntryLocale = (newLocale: SupportedLocale) => {
    applyLocale(newLocale, null, false)
  }

  // Cores do tema
  const colors = {
    light: {
      background: '#F6F1E7',
      surface: '#FFFDF8',
      primary: '#265C3C',
      secondary: '#A8582B',
      text: '#1E2B22',
      textSecondary: '#667267',
      border: '#E5DDCF',
      accent: '#F1E3CC'
    },
    dark: {
      background: '#101713',
      surface: '#19231D',
      primary: '#7FB889',
      secondary: '#E0A06B',
      text: '#F7F2E8',
      textSecondary: '#B9C4BA',
      border: '#314137',
      accent: '#25352B'
    }
  }[theme]

  // Tamanhos de fonte
  const fontSizes = {
    small: {
      xs: '10px',
      sm: '12px',
      base: '14px',
      lg: '16px',
      xl: '18px',
      '2xl': '20px',
      '3xl': '24px'
    },
    medium: {
      xs: '12px',
      sm: '14px',
      base: '16px',
      lg: '18px',
      xl: '20px',
      '2xl': '24px',
      '3xl': '28px'
    },
    large: {
      xs: '14px',
      sm: '16px',
      base: '18px',
      lg: '20px',
      xl: '24px',
      '2xl': '28px',
      '3xl': '32px'
    }
  }[fontSize]

  return (
    <AppPreferencesContext.Provider
      value={{
        theme,
        fontSize,
        locale,
        setTheme,
        setFontSize,
        setLocale,
        setEntryLocale,
        colors,
        fontSizes
      }}
    >
      <div className="sazonal-app" data-theme={theme} style={{ 
        backgroundColor: colors.background,
        color: colors.text,
        minHeight: '100vh',
        transition: 'background-color 0.3s ease, color 0.3s ease'
      }}>
        {children}
      </div>
    </AppPreferencesContext.Provider>
  )
}

export function useAppPreferences() {
  const context = useContext(AppPreferencesContext)
  if (context === undefined) {
    throw new Error('useAppPreferences must be used within an AppPreferencesProvider')
  }
  return context
}
