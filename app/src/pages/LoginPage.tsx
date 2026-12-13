import React, { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/contexts/AuthContext'
import { useAppPreferences } from '@/contexts/AppPreferencesContext'
import { Eye, EyeOff, Mail } from 'lucide-react'
import { Logo } from '../components/Logo'
import { appToast as toast } from '@/lib/appToast'
import { Turnstile } from '@marsidev/react-turnstile'
import {
  getEntryBillingMarket,
  getMarketPathPrefix,
  LATAM_AUTH_ERROR_KEY,
  rememberAcquisitionMarket,
} from '@/config/subscription'


import { supabase } from '@/integrations/supabase'

export const LoginPage: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { t } = useTranslation()
  const { signIn, user, loading, checkingSubscription, billingMarket } = useAuth()
  const { locale } = useAppPreferences()
  const entryMarket = getEntryBillingMarket(location.pathname)
  const marketPathPrefix = getMarketPathPrefix(location.pathname)
  const authPath = (path: string) => `${marketPathPrefix}${path}`


  // TODOS os useState devem estar no topo, antes de qualquer retorno condicional
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [emailFocused, setEmailFocused] = useState(false)
  const [passwordFocused, setPasswordFocused] = useState(false)
  const [buttonHovered, setButtonHovered] = useState(false)
  const [buttonPressed, setButtonPressed] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const accessNoticeShown = React.useRef(false)

  const handleGoogleSignIn = async () => {
    try {
      const siteUrl = import.meta.env.VITE_SITE_URL || 'https://app.sazonalchef.com'
      rememberAcquisitionMarket(entryMarket)
      const redirectUrl = new URL(`${marketPathPrefix}/login`, siteUrl)
      redirectUrl.searchParams.set('lang', locale)
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl.toString()
        }
      })
      if (error) throw error
    } catch (error: any) {
      toast.error(t('auth.login.errorGoogle'))
    }
  }

  const handleFacebookSignIn = async () => {
    try {
      const siteUrl = import.meta.env.VITE_SITE_URL || 'https://app.sazonalchef.com'
      rememberAcquisitionMarket(entryMarket)
      const redirectUrl = new URL(marketPathPrefix || '/', siteUrl)
      redirectUrl.searchParams.set('lang', locale)
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'facebook',
        options: {
          redirectTo: redirectUrl.toString()
        }
      })
      if (error) throw error
    } catch (error: any) {
      toast.error(t('auth.login.errorFacebook'))
    }
  }

  const requestedPath = location.state?.from?.pathname as string | undefined

  useEffect(() => {
    if (entryMarket !== 'LATAM' || loading || checkingSubscription) return
    try {
      const routeReason = new URLSearchParams(location.search).get('reason')
      const storedReason = sessionStorage.getItem(LATAM_AUTH_ERROR_KEY)
      if (!accessNoticeShown.current && (storedReason === 'payment_required' || routeReason === 'payment_required')) {
        accessNoticeShown.current = true
        sessionStorage.removeItem(LATAM_AUTH_ERROR_KEY)
        toast.error(t('auth.login.paymentRequired'))
        if (routeReason) window.history.replaceState({}, '', '/es/login')
      }
    } catch { /* ignore */ }
  }, [entryMarket, loading, checkingSubscription, location.search, t])

  useEffect(() => {
    if (loading || checkingSubscription || !user) return

    const canonicalPrefix = billingMarket === 'LATAM' ? '/es' : ''
    const requestedIsLatam = requestedPath ? /^\/es(?:\/|$)/i.test(requestedPath) : false
    const requestMatchesMarket = requestedPath && requestedIsLatam === (billingMarket === 'LATAM')
    navigate(requestMatchesMarket ? requestedPath : `${canonicalPrefix}/inicio`, { replace: true })
  }, [billingMarket, user, loading, checkingSubscription, navigate, requestedPath])

  // Mostrar tela de carregamento enquanto verifica autenticação
  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #F5F5DC 0%, #F0E68C 50%, #D2B48C 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'Nunito, system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, "Helvetica Neue", sans-serif'
      }}>
        <div style={{
          textAlign: 'center',
          background: 'rgba(255, 255, 255, 0.95)',
          padding: '40px',
          borderRadius: '20px',
          boxShadow: '0 20px 40px rgba(0, 0, 0, 0.1)'
        }}>
          <div style={{
            width: '40px',
            height: '40px',
            border: '3px solid #e2e8f0',
            borderTop: '3px solid #CD853F',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto 20px'
          }} />
          <p style={{ color: '#2F2F2F', fontSize: '16px', margin: 0 }}>{t('auth.login.checkingCredentials')}</p>
        </div>
        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    )
  }


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!email || !password) {
      toast.error(t('common.fillAllFields'));
      return
    }

    if (!turnstileToken) {
      toast.error(t('common.completeSecurityCheck'));
      return
    }

    setIsSubmitting(true)

    try {
      const result = await signIn(email, password)

      if (result.success) {
        // Redirection handled by useEffect when subscriptionStatus updates
      } else {
        toast.error(result.message || t('auth.login.errorWrongCredentials'))
      }

    } catch (error) {
      toast.error(t('auth.login.errorInternal'));
    } finally {
      setIsSubmitting(false)
    }
  }

  // CSS inline elegante e profissional
  const styles = {
    container: {
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #F5F5DC 0%, #F0E68C 50%, #D2B48C 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '16px',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    },
    card: {
      width: '100%',
      maxWidth: '420px',
      backgroundColor: 'rgba(255, 255, 255, 0.95)',
      backdropFilter: 'blur(10px)',
      borderRadius: '24px',
      boxShadow: '0 20px 40px rgba(0, 0, 0, 0.1), 0 0 0 1px rgba(255, 255, 255, 0.2)',
      padding: '40px',
      transform: 'translateY(0)',
      transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
      animation: 'slideIn 0.6s ease-out'
    },
    header: {
      textAlign: 'center' as const,
      marginBottom: '40px'
    },
    logo: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '80px',
      height: '80px',
      background: 'linear-gradient(135deg, #CD853F 0%, #8B4513 100%)',
      borderRadius: '50%',
      marginBottom: '32px',
      boxShadow: '0 8px 24px rgba(205, 133, 63, 0.3)',
      animation: 'pulse 2s infinite'
    },
    title: {
      fontSize: '32px',
      fontWeight: '800',
      color: '#CD853F',
      marginBottom: '12px',
      margin: '0'
    },
    subtitle: {
      color: '#555555',
      fontSize: '18px',
      margin: '0',
      fontWeight: '500'
    },
    form: {
      marginBottom: '40px'
    },
    fieldGroup: {
      marginBottom: '28px'
    },
    label: {
      display: 'block',
      fontSize: '16px',
      fontWeight: '600',
      color: '#2F2F2F',
      marginBottom: '12px',
      transition: 'color 0.2s ease'
    },
    inputContainer: {
      position: 'relative' as const,
      transition: 'transform 0.2s ease'
    },
    input: {
      width: '100%',
      padding: '18px 20px',
      fontSize: '16px',
      border: '2px solid #e2e8f0',
      borderRadius: '16px',
      boxSizing: 'border-box' as const,
      outline: 'none',
      transition: 'all 0.3s ease',
      backgroundColor: '#f8fafc'
    },
    inputWithIcon: {
      width: '100%',
      padding: '18px 56px 18px 20px',
      fontSize: '16px',
      border: '2px solid #e2e8f0',
      borderRadius: '16px',
      boxSizing: 'border-box' as const,
      outline: 'none',
      transition: 'all 0.3s ease',
      backgroundColor: '#f8fafc'
    },
    inputFocus: {
      border: '2px solid #CD853F',
      backgroundColor: 'white',
      boxShadow: '0 0 0 4px rgba(205, 133, 63, 0.1)',
      transform: 'translateY(-2px)'
    },
    iconRight: {
      position: 'absolute' as const,
      right: '20px',
      top: '50%',
      transform: 'translateY(-50%)',
      color: '#94a3b8',
      cursor: 'pointer',
      transition: 'all 0.2s ease',
      padding: '4px',
      borderRadius: '8px'
    },
    iconHover: {
      color: '#8B4513',
      backgroundColor: 'rgba(139, 69, 19, 0.1)'
    },
    button: {
      width: '100%',
      background: 'linear-gradient(135deg, #CD853F 0%, #8B4513 100%)',
      color: 'white',
      padding: '20px 32px',
      fontSize: '18px',
      fontWeight: '700',
      border: 'none',
      borderRadius: '16px',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      boxShadow: '0 8px 24px rgba(205, 133, 63, 0.3)',
      position: 'relative' as const,
      overflow: 'hidden'
    },
    buttonHover: {
      transform: 'translateY(-2px)',
      boxShadow: '0 12px 32px rgba(139, 69, 19, 0.4)'
    },
    buttonActive: {
      transform: 'translateY(0)',
      boxShadow: '0 4px 16px rgba(139, 69, 19, 0.3)'
    },
    buttonDisabled: {
      width: '100%',
      backgroundColor: '#94a3b8',
      color: 'white',
      padding: '20px 32px',
      fontSize: '18px',
      fontWeight: '700',
      border: 'none',
      borderRadius: '16px',
      cursor: 'not-allowed',
      transition: 'all 0.3s ease'
    },
    buttonContent: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '12px'
    },
    spinner: {
      width: '20px',
      height: '20px',
      border: '2px solid rgba(255, 255, 255, 0.3)',
      borderTop: '2px solid white',
      borderRadius: '50%',
      animation: 'spin 1s linear infinite'
    },
    links: {
      textAlign: 'center' as const
    },
    linkText: {
      fontSize: '16px',
      color: '#555555',
      marginBottom: '20px',
      lineHeight: '1.5'
    },
    link: {
      color: '#CD853F',
      textDecoration: 'none',
      fontWeight: '600',
      transition: 'all 0.2s ease',
      padding: '4px 8px',
      borderRadius: '8px',
      marginLeft: '4px'
    },
    linkHover: {
      color: '#CD853F',
      backgroundColor: 'rgba(205, 133, 63, 0.1)'
    },
    socialButtons: {
      display: 'flex',
      flexDirection: 'column' as const,
      gap: '12px',
      marginBottom: '24px'
    },
    socialButton: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '12px',
      width: '100%',
      padding: '14px 24px',
      fontSize: '16px',
      fontWeight: '600',
      borderRadius: '16px',
      border: '1px solid #e2e8f0',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      backgroundColor: 'white',
      color: '#333'
    },
    googleButton: {
      // styles for google button
    },
    facebookButton: {
      backgroundColor: '#1877F2',
      color: 'white',
      border: 'none'
    },
    divider: {
      display: 'flex',
      alignItems: 'center',
      marginBottom: '24px'
    },
    dividerLine: {
      flex: 1,
      height: '1px',
      backgroundColor: '#e2e8f0'
    },
    dividerText: {
      margin: '0 16px',
      color: '#94a3b8',
      fontSize: '14px',
      fontWeight: '500'
    }
  }

  return (
    <div style={styles.container}>
      <div
        style={{
          ...styles.card,
          transform: buttonHovered ? 'translateY(-4px)' : 'translateY(0)'
        }}
      >
        {/* Header */}
        <div style={styles.header}>
          <Logo size={80} />
          <h1 style={styles.title}>{t('auth.login.title')}</h1>
          <p style={styles.subtitle}>{t('auth.login.subtitle')}</p>
        </div>

        {/* Formulário */}
        <div style={styles.socialButtons}>
          <button
            type="button"
            onClick={handleGoogleSignIn}
            style={{ ...styles.socialButton, ...styles.googleButton }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)'
              e.currentTarget.style.boxShadow = '0 6px 16px rgba(0,0,0,0.1)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)'
              e.currentTarget.style.boxShadow = 'none'
            }}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" xmlns="http://www.w3.org/2000/svg">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            {t('auth.login.continueWithGoogle')}
          </button>

          {/* Temporariamente oculto para revisão da Meta
          <button
            type="button"
            onClick={handleFacebookSignIn}
            style={{ ...styles.socialButton, ...styles.facebookButton }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)'
              e.currentTarget.style.boxShadow = '0 6px 16px rgba(24, 119, 242, 0.3)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)'
              e.currentTarget.style.boxShadow = 'none'
            }}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" xmlns="http://www.w3.org/2000/svg">
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.469h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.469h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" fill="white"/>
            </svg>
            Continuar com o Facebook
          </button>
          */}
        </div>

        <div style={styles.divider}>
          <span style={styles.dividerLine}></span>
          <span style={styles.dividerText}>{t('auth.login.orEnterWithEmail')}</span>
          <span style={styles.dividerLine}></span>
        </div>

        <form onSubmit={handleSubmit} style={styles.form}>
          {/* Campo de e-mail */}
          <div style={styles.fieldGroup}>
            <label htmlFor="email" style={styles.label}>
              {t('auth.login.emailLabel')}
            </label>
            <div style={styles.inputContainer}>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onFocus={() => setEmailFocused(true)}
                onBlur={() => setEmailFocused(false)}
                placeholder={t('auth.login.emailPlaceholder')}
                style={{
                  ...styles.inputWithIcon,
                  ...(emailFocused ? styles.inputFocus : {})
                }}
                required
              />
              <Mail
                size={22}
                style={{
                  ...styles.iconRight,
                  ...(emailFocused ? styles.iconHover : {})
                }}
              />
            </div>
          </div>

          {/* Campo de senha */}
          <div style={styles.fieldGroup}>
            <label htmlFor="password" style={styles.label}>
              {t('auth.login.passwordLabel')}
            </label>
            <div style={styles.inputContainer}>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onFocus={() => setPasswordFocused(true)}
                onBlur={() => setPasswordFocused(false)}
                placeholder={t('auth.login.passwordPlaceholder')}
                style={{
                  ...styles.inputWithIcon,
                  ...(passwordFocused ? styles.inputFocus : {})
                }}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  ...styles.iconRight,
                  ...(passwordFocused ? styles.iconHover : {})
                }}
              >
                {showPassword ? <EyeOff size={22} /> : <Eye size={22} />}
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '24px' }}>
            <Turnstile
              siteKey={import.meta.env.VITE_TURNSTILE_SITE_KEY || '1x00000000000000000000AA'}
              onSuccess={(token) => setTurnstileToken(token)}
              onError={() => toast.error(t('common.securityError'))}
              onExpire={() => setTurnstileToken(null)}
            />
          </div>

          {/* Botão de login */}
          <button
            type="submit"
            disabled={isSubmitting}
            onMouseEnter={() => setButtonHovered(true)}
            onMouseLeave={() => setButtonHovered(false)}
            onMouseDown={() => setButtonPressed(true)}
            onMouseUp={() => setButtonPressed(false)}
            style={{
              ...(isSubmitting ? styles.buttonDisabled : styles.button),
              ...(buttonHovered && !isSubmitting ? styles.buttonHover : {}),
              ...(buttonPressed && !isSubmitting ? styles.buttonActive : {})
            }}
          >
            <div style={styles.buttonContent}>
              {isSubmitting && <div style={styles.spinner} />}
              <span>{isSubmitting ? t('auth.login.submitting') : t('auth.login.submit')}</span>
            </div>
          </button>
        </form>

        {/* Links de navegação */}
        <div style={styles.links}>
          <div style={styles.linkText}>
            {t('auth.login.noAccount')}{' '}
            <button
              onClick={() => navigate(entryMarket === 'LATAM'
                ? `${authPath('/register')}?source=hotmart`
                : authPath('/register'))}
              style={styles.link}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = styles.linkHover.color
                e.currentTarget.style.backgroundColor = styles.linkHover.backgroundColor
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = styles.link.color
                e.currentTarget.style.backgroundColor = 'transparent'
              }}
            >
              {t('auth.login.signUp')}
            </button>
          </div>

          <button
            onClick={() => navigate(authPath('/forgot-password'))}
            style={styles.link}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = styles.linkHover.color
              e.currentTarget.style.backgroundColor = styles.linkHover.backgroundColor
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = styles.link.color
              e.currentTarget.style.backgroundColor = 'transparent'
            }}
          >
            {t('auth.login.forgotPassword')}
          </button>
        </div>
      </div>

      {/* CSS Animations */}
      <style>{`
        @keyframes slideIn {
          from {
            opacity: 0;
            transform: translateY(30px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        @keyframes pulse {
          0%, 100% {
            transform: scale(1);
          }
          50% {
            transform: scale(1.05);
          }
        }
        
        @keyframes spin {
          from {
            transform: translateY(-50%) rotate(0deg);
          }
          to {
            transform: translateY(-50%) rotate(360deg);
          }
        }
        
        @media (max-width: 480px) {
          .login-card {
            padding: 24px;
            margin: 16px;
          }
          
          .login-title {
            font-size: 28px;
          }
          
          .login-input {
            padding: 16px 52px 16px 16px;
          }
        }
      `}</style>
    </div>
  )
}
