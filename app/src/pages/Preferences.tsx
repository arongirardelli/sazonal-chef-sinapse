import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAppPreferences, type ThemeType, type FontSizeType } from '../contexts/AppPreferencesContext'
import type { SupportedLocale } from '@/i18n'
import { useAuth } from '../contexts/AuthContext'
import { appToast as toast } from '@/lib/appToast'
import { BottomNav } from '../components/BottomNav'
import { Eye, EyeOff, ArrowLeft } from 'lucide-react'
import { CulinaryMedallionIcon, type CulinaryMedallionIconName } from '@/components/CulinaryMedallionIcon'
import { useTranslation } from 'react-i18next'

export default function Preferences() {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { theme, fontSize, locale, setTheme, setFontSize, setLocale, colors, fontSizes } = useAppPreferences()
  const { user, updatePassword, updateProfile } = useAuth()
  const [showClearCacheConfirm, setShowClearCacheConfirm] = useState(false)

  // State for password management
  const [isPasswordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  // State for name management
  const [isNameDialogOpen, setNameDialogOpen] = useState(false);
  const [newName, setNewName] = useState(user?.user_metadata?.display_name || '');
  const [isUpdatingName, setIsUpdatingName] = useState(false);

  const handleThemeToggle = () => {
    const newTheme: ThemeType = theme === 'light' ? 'dark' : 'light'
    setTheme(newTheme)
  }

  const handleFontSizeChange = (size: FontSizeType) => {
    setFontSize(size)
  }

  const handleLocaleChange = (newLocale: SupportedLocale) => {
    setLocale(newLocale)
  }

  const handleClearCache = () => {
    setShowClearCacheConfirm(false)
    setShowClearCacheConfirm(false)
    toast.success(t('appPreferences.clearCacheSuccess'))
  }

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error(t('appPreferences.passwordMinLength'));
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.error(t('appPreferences.passwordMismatch'));
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const result = await updatePassword(newPassword);

      if (result.success) {
        toast.success(t('appPreferences.passwordSuccess'));
        setPasswordDialogOpen(false);
        setNewPassword('');
        setConfirmNewPassword('');
      } else {
        throw new Error(result.message || t('appPreferences.passwordUpdateError'));
      }

    } catch (error: any) {
      console.error('Erro ao atualizar senha:', error);

      // Verifica se o erro é relacionado à senha ser igual à anterior
      const errorMessage = error.message || error.toString();
      const isSamePassword = errorMessage.includes('same') ||
        errorMessage.includes('igual') ||
        errorMessage.includes('anterior') ||
        errorMessage.includes('New password should be different');

      const message = isSamePassword
        ? t('appPreferences.passwordSameAsPrevious')
        : t('appPreferences.passwordUpdateError');

      toast.error(message);
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleNameUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      toast.error(t('appPreferences.nameRequired'));
      return;
    }

    setIsUpdatingName(true);
    try {
      const result = await updateProfile(newName.trim());

      if (result.success) {
        toast.success(t('appPreferences.nameSuccess'));
        setNameDialogOpen(false);
      } else {
        throw new Error(result.message || t('appPreferences.nameUpdateError'));
      }

    } catch (error: any) {
      console.error('Erro ao atualizar nome:', error);
      toast.error(t('appPreferences.nameUpdateError'));
    } finally {
      setIsUpdatingName(false);
    }
  };

  return (
    <>
      <style>
        {`
          @keyframes float {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-10px); }
          }
          
          @keyframes pulse {
            0%, 100% { transform: scale(1); }
            50% { transform: scale(1.05); }
          }
          
          @keyframes slideIn {
            from { opacity: 0; transform: translateY(20px); }
            to { opacity: 1; transform: translateY(0); }
          }
          
          .float-animation {
            animation: float 6s ease-in-out infinite;
          }
          
          .pulse-animation {
            animation: pulse 2s ease-in-out infinite;
          }
          
          .slide-in {
            animation: slideIn 0.6s ease-out;
          }
        `}
      </style>

      <div style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: `linear-gradient(135deg, ${colors.background} 0%, ${colors.accent} 100%)`,
        fontFamily: 'Nunito, system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, "Helvetica Neue", sans-serif'
      }}>
        {/* Header moderno com gradiente */}
        <div style={{
          position: 'sticky',
          top: 0,
          background: `linear-gradient(135deg, ${colors.primary} 0%, #1a4d1f 100%)`,
          zIndex: 50,
          boxShadow: '0 4px 20px rgba(0,0,0,0.1)'
        }}>
          <div style={{
            maxWidth: 1080,
            margin: '0 auto',
            padding: '20px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            position: 'relative',
            overflow: 'hidden'
          }}>
            {/* Elementos decorativos flutuantes */}
            <div style={{
              position: 'absolute',
              top: '10px',
              left: '20px',
              width: '20px',
              height: '20px',
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.1)',
              animation: 'float 4s ease-in-out infinite'
            }} />
            <div style={{
              position: 'absolute',
              top: '30px',
              right: '30px',
              width: '15px',
              height: '15px',
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.08)',
              animation: 'float 5s ease-in-out infinite reverse'
            }} />

            <button
              onClick={() => navigate(-1)}
              style={{
                background: 'rgba(255,255,255,0.1)',
                border: 'none',
                padding: 12,
                borderRadius: 12,
                cursor: 'pointer',
                color: 'white',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.3s ease',
                backdropFilter: 'blur(10px)'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(255,255,255,0.2)';
                e.currentTarget.style.transform = 'scale(1.05)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(255,255,255,0.1)';
                e.currentTarget.style.transform = 'scale(1)';
              }}
            >
              <ArrowLeft size={20} />
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <CulinaryMedallionIcon name="appearance" size={42} className="sc-page-medallion-header" />
              <h1 style={{
                margin: 0,
                color: 'white',
                fontSize: '24px',
                fontWeight: 700,
                textShadow: '0 2px 4px rgba(0,0,0,0.3)'
              }}>
                {t('appPreferences.headerTitle')}
              </h1>
            </div>
          </div>
        </div>

        {/* Conteúdo rolável */}
        <div style={{ flex: 1, overflow: 'auto' }}>
          <div style={{
            maxWidth: 1080,
            margin: '0 auto',
            padding: '20px 16px',
            display: 'grid',
            gap: 20,
            paddingBottom: '100px'
          }}>

            {/* Seção Aparência */}
            <div style={{
              background: theme === 'dark' ? '#2d2d2d' : 'white',
              borderRadius: 20,
              padding: 24,
              border: theme === 'dark' ? '1px solid #374151' : '1px solid rgba(44,85,48,0.1)',
              boxShadow: theme === 'dark' ? '0 2px 8px rgba(55, 65, 81, 0.125)' : '0 8px 32px rgba(0,0,0,0.08)',
              position: 'relative',
              overflow: 'hidden'
            }}>
              {/* Elemento decorativo */}
              <div style={{
                position: 'absolute',
                top: '-20px',
                right: '-20px',
                width: '80px',
                height: '80px',
                borderRadius: '50%',
                background: `linear-gradient(135deg, ${colors.primary}20, ${colors.accent}20)`,
                animation: 'pulse 3s ease-in-out infinite'
              }} />

              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                marginBottom: 24,
                position: 'relative',
                zIndex: 1
              }}>
                <CulinaryMedallionIcon name="appearance" size={52} />
                <div>
                  <h3 style={{
                    margin: 0,
                    color: theme === 'dark' ? '#CD853F' : '#000000',
                    fontSize: '20px',
                    fontWeight: 700
                  }}>
                    {t('appPreferences.appearanceTitle')}
                  </h3>
                  <p style={{
                    margin: 0,
                    color: colors.textSecondary,
                    fontSize: '14px'
                  }}>
                    {t('appPreferences.appearanceSubtitle')}
                  </p>
                </div>
              </div>

              <div style={{ display: 'grid', gap: 20 }}>
                {/* Toggle Tema */}
                <PreferenceItem
                  icon="theme"
                  title={t('appPreferences.darkModeTitle')}
                  description={t('appPreferences.darkModeSubtitle')}
                  theme={theme}
                  colors={colors}
                  action={
                    <button
                      onClick={handleThemeToggle}
                      style={{
                        width: 52,
                        height: 28,
                        borderRadius: 14,
                        background: theme === 'dark' ? colors.primary : '#e5e7eb',
                        border: 'none',
                        position: 'relative',
                        transition: 'all 0.3s ease',
                        cursor: 'pointer',
                        boxShadow: theme === 'dark' ? '0 2px 8px rgba(44,85,48,0.3)' : '0 1px 3px rgba(0,0,0,0.1)'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.transform = 'scale(1.05)';
                        e.currentTarget.style.boxShadow = theme === 'dark'
                          ? '0 4px 12px rgba(44,85,48,0.4)'
                          : '0 2px 6px rgba(0,0,0,0.15)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = 'scale(1)';
                        e.currentTarget.style.boxShadow = theme === 'dark'
                          ? '0 2px 8px rgba(44,85,48,0.3)'
                          : '0 1px 3px rgba(0,0,0,0.1)';
                      }}
                    >
                      <span style={{
                        position: 'absolute',
                        top: 3,
                        left: theme === 'dark' ? 28 : 3,
                        width: 22,
                        height: 22,
                        borderRadius: '50%',
                        background: '#fff',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                        transition: 'left 0.3s ease, transform 0.3s ease',
                        transform: theme === 'dark' ? 'scale(1.1)' : 'scale(1)'
                      }} />
                    </button>
                  }
                />

                {/* Tamanho da Fonte */}
                <div>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    marginBottom: 16
                  }}>
                    <CulinaryMedallionIcon name="textSize" size={42} />
                    <div>
                      <div style={{
                        fontSize: '16px',
                        fontWeight: 700,
                        color: colors.text,
                        marginBottom: 4
                      }}>
                        {t('appPreferences.fontSizeTitle')}
                      </div>
                      <div style={{
                        fontSize: '14px',
                        color: colors.textSecondary
                      }}>
                        {t('appPreferences.fontSizeSubtitle')}
                      </div>
                    </div>
                  </div>

                  <div style={{
                    display: 'flex',
                    gap: 12,
                    flexWrap: 'wrap'
                  }}>
                    {(['small', 'medium', 'large'] as FontSizeType[]).map((size) => {
                      const labels = {
                        small: t('appPreferences.fontSizeSmall'),
                        medium: t('appPreferences.fontSizeMedium'),
                        large: t('appPreferences.fontSizeLarge')
                      }

                      const isSelected = fontSize === size

                      return (
                        <button
                          key={size}
                          onClick={() => handleFontSizeChange(size)}
                          style={{
                            padding: '12px 20px',
                            borderRadius: 16,
                            border: `2px solid ${isSelected ? colors.primary : 'rgba(44,85,48,0.1)'}`,
                            background: isSelected ? colors.primary : (theme === 'dark' ? '#1a1a1a' : 'white'),
                            color: isSelected ? 'white' : colors.text,
                            fontSize: '14px',
                            fontWeight: isSelected ? 700 : 600,
                            cursor: 'pointer',
                            transition: 'all 0.3s ease',
                            minWidth: '80px',
                            boxShadow: isSelected ? '0 4px 16px rgba(44,85,48,0.3)' : '0 2px 8px rgba(0,0,0,0.04)'
                          }}
                          onMouseEnter={(e) => {
                            if (!isSelected) {
                              e.currentTarget.style.transform = 'translateY(-2px)';
                              e.currentTarget.style.boxShadow = '0 8px 24px rgba(0,0,0,0.08)';
                              e.currentTarget.style.borderColor = colors.primary;
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (!isSelected) {
                              e.currentTarget.style.transform = 'translateY(0)';
                              e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.04)';
                              e.currentTarget.style.borderColor = 'rgba(44,85,48,0.1)';
                            }
                          }}
                        >
                          {labels[size]}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Idioma */}
                <div style={{ marginTop: 32 }}>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    marginBottom: 16
                  }}>
                    <CulinaryMedallionIcon name="language" size={42} />
                    <div>
                      <div style={{
                        fontSize: '16px',
                        fontWeight: 700,
                        color: colors.text,
                        marginBottom: 4
                      }}>
                        {t('appPreferences.languageTitle')}
                      </div>
                      <div style={{
                        fontSize: '14px',
                        color: colors.textSecondary
                      }}>
                        {t('appPreferences.languageSubtitle')}
                      </div>
                    </div>
                  </div>

                  <div style={{
                    display: 'flex',
                    gap: 12,
                    flexWrap: 'wrap'
                  }}>
                    {([
                      { value: 'pt-BR', label: 'Português' },
                      { value: 'es-419', label: 'Español' },
                    ] as { value: SupportedLocale; label: string }[]).map(({ value, label }) => {
                      const isSelected = locale === value

                      return (
                        <button
                          key={value}
                          onClick={() => handleLocaleChange(value)}
                          style={{
                            padding: '12px 20px',
                            borderRadius: 16,
                            border: `2px solid ${isSelected ? colors.primary : 'rgba(44,85,48,0.1)'}`,
                            background: isSelected ? colors.primary : (theme === 'dark' ? '#1a1a1a' : 'white'),
                            color: isSelected ? 'white' : colors.text,
                            fontSize: '14px',
                            fontWeight: isSelected ? 700 : 600,
                            cursor: 'pointer',
                            transition: 'all 0.3s ease',
                            minWidth: '80px',
                            boxShadow: isSelected ? '0 4px 16px rgba(44,85,48,0.3)' : '0 2px 8px rgba(0,0,0,0.04)'
                          }}
                          onMouseEnter={(e) => {
                            if (!isSelected) {
                              e.currentTarget.style.transform = 'translateY(-2px)';
                              e.currentTarget.style.boxShadow = '0 8px 24px rgba(0,0,0,0.08)';
                              e.currentTarget.style.borderColor = colors.primary;
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (!isSelected) {
                              e.currentTarget.style.transform = 'translateY(0)';
                              e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.04)';
                              e.currentTarget.style.borderColor = 'rgba(44,85,48,0.1)';
                            }
                          }}
                        >
                          {label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Seção Segurança */}
            <div style={{
              background: theme === 'dark' ? '#2d2d2d' : 'white',
              borderRadius: 20,
              padding: 24,
              border: theme === 'dark' ? '1px solid #374151' : '1px solid rgba(44,85,48,0.1)',
              boxShadow: theme === 'dark' ? '0 2px 8px rgba(55, 65, 81, 0.125)' : '0 8px 32px rgba(0,0,0,0.08)',
              position: 'relative',
              overflow: 'hidden'
            }}>
              {/* Elemento decorativo */}
              <div style={{
                position: 'absolute',
                top: '-20px',
                right: '-20px',
                width: '80px',
                height: '80px',
                borderRadius: '50%',
                background: `linear-gradient(135deg, ${colors.primary}20, ${colors.accent}20)`,
                animation: 'pulse 3s ease-in-out infinite'
              }} />

              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                marginBottom: 24,
                position: 'relative',
                zIndex: 1
              }}>
                <CulinaryMedallionIcon name="security" size={52} />
                <div>
                  <h3 style={{
                    margin: 0,
                    color: theme === 'dark' ? '#CD853F' : '#000000',
                    fontSize: '20px',
                    fontWeight: 700
                  }}>
                    {t('appPreferences.accountTitle')}
                  </h3>
                  <p style={{
                    margin: 0,
                    color: colors.textSecondary,
                    fontSize: '14px'
                  }}>
                    {t('appPreferences.accountSubtitle')}
                  </p>
                </div>
              </div>

              <div style={{ display: 'grid', gap: 20 }}>
                <PreferenceItem
                  icon="chefProfile"
                  title={t('appPreferences.changeNameTitle')}
                  description={t('appPreferences.changeNameSubtitle')}
                  theme={theme}
                  colors={colors}
                  action={
                    <button
                      onClick={() => setNameDialogOpen(true)}
                      className="py-3 px-6 rounded-2xl bg-[#D35400] text-white font-bold cursor-pointer transition-all duration-300 shadow-md hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0"
                    >
                      {t('appPreferences.changeAction')}
                    </button>
                  }
                />

                <PreferenceItem
                  icon="security"
                  title={t('appPreferences.changePasswordTitle')}
                  description={t('appPreferences.changePasswordSubtitle')}
                  theme={theme}
                  colors={colors}
                  action={
                    <button
                      onClick={() => setPasswordDialogOpen(true)}
                      className="py-3 px-6 rounded-2xl bg-[#D35400] text-white font-bold cursor-pointer transition-all duration-300 shadow-md hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0"
                    >
                      {t('appPreferences.changeAction')}
                    </button>
                  }
                />
              </div>
            </div>

            {/* Seção Sistema */}
            <div style={{
              background: theme === 'dark' ? '#2d2d2d' : 'white',
              borderRadius: 20,
              padding: 24,
              border: theme === 'dark' ? '1px solid #374151' : '1px solid rgba(44,85,48,0.1)',
              boxShadow: theme === 'dark' ? '0 2px 8px rgba(55, 65, 81, 0.125)' : '0 8px 32px rgba(0,0,0,0.08)',
              position: 'relative',
              overflow: 'hidden'
            }}>
              {/* Elemento decorativo */}
              <div style={{
                position: 'absolute',
                top: '-20px',
                right: '-20px',
                width: '80px',
                height: '80px',
                borderRadius: '50%',
                background: `linear-gradient(135deg, ${colors.primary}20, ${colors.accent}20)`,
                animation: 'pulse 3s ease-in-out infinite'
              }} />

              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                marginBottom: 24,
                position: 'relative',
                zIndex: 1
              }}>
                <CulinaryMedallionIcon name="about" size={52} />
                <div>
                  <h3 style={{
                    margin: 0,
                    color: theme === 'dark' ? '#CD853F' : '#000000',
                    fontSize: '20px',
                    fontWeight: 700
                  }}>
                    {t('appPreferences.systemTitle')}
                  </h3>
                  <p style={{
                    margin: 0,
                    color: colors.textSecondary,
                    fontSize: '14px'
                  }}>
                    {t('appPreferences.systemSubtitle')}
                  </p>
                </div>
              </div>

              <PreferenceItem
                icon="clearData"
                title={t('appPreferences.clearCache')}
                description={t('appPreferences.clearCacheSubtitle')}
                theme={theme}
                colors={colors}
                action={
                  <button
                    onClick={() => setShowClearCacheConfirm(true)}
                    style={{
                      padding: '12px 20px',
                      borderRadius: 16,
                      border: `2px solid #dc2626`,
                      background: theme === 'dark' ? '#2d2d2d' : 'white',
                      color: '#dc2626',
                      fontSize: '14px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      transition: 'all 0.3s ease',
                      boxShadow: '0 4px 16px rgba(220,38,38,0.1)'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = '#dc2626';
                      e.currentTarget.style.color = 'white';
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.boxShadow = '0 8px 24px rgba(220,38,38,0.2)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = theme === 'dark' ? '#1a1a1a' : 'white';
                      e.currentTarget.style.color = '#dc2626';
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.boxShadow = '0 4px 16px rgba(220,38,38,0.1)';
                    }}
                  >
                    {t('appPreferences.clearAction')}
                  </button>
                }
              />
            </div>
          </div>
        </div>

        {/* Modal de Confirmação para Limpar Cache */}
        {showClearCacheConfirm && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '20px'
          }}>
            <div style={{
              background: colors.surface,
              borderRadius: '12px',
              padding: '24px',
              maxWidth: '400px',
              width: '100%',
              border: `1px solid ${colors.border}`
            }}>
              <h3 style={{
                fontSize: '18px',
                fontWeight: 600,
                marginBottom: '12px',
                color: colors.text
              }}>
                {t('appPreferences.clearCacheConfirmTitle')}
              </h3>
              <p style={{
                fontSize: '16px',
                color: colors.textSecondary,
                marginBottom: '20px',
                lineHeight: 1.5
              }}>
                {t('appPreferences.clearCacheConfirmBody')}
              </p>

              <div style={{
                display: 'flex',
                gap: '12px',
                justifyContent: 'flex-end'
              }}>
                <button
                  onClick={() => setShowClearCacheConfirm(false)}
                  className="py-3 px-5 rounded-xl border border-gray-200 bg-white text-gray-700 font-semibold cursor-pointer hover:bg-gray-50 transition-colors"
                >
                  {t('appPreferences.cancel')}
                </button>
                <button
                  onClick={handleClearCache}
                  className="py-3 px-5 rounded-xl bg-red-500 text-white font-bold cursor-pointer hover:bg-red-600 transition-colors"
                >
                  {t('appPreferences.confirm')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Password Dialog */}
        {isPasswordDialogOpen && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ background: colors.surface, padding: 24, borderRadius: 12, width: '90%', maxWidth: 400, border: `1px solid ${colors.border}` }}>
              <h2 style={{ marginTop: 0, color: colors.primary, fontSize: fontSizes.lg }}>{t('appPreferences.passwordDialogTitle')}</h2>
              <form onSubmit={handlePasswordUpdate} style={{ display: 'grid', gap: 16 }}>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    placeholder={t('appPreferences.newPasswordPlaceholder')}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    style={{ width: '100%', padding: '12px 40px 12px 12px', borderRadius: 8, border: `1px solid ${colors.border}`, boxSizing: 'border-box' }}
                  />
                  <button type="button" onClick={() => setShowNewPassword(!showNewPassword)} style={{ position: 'absolute', right: 8, top: 8, background: 'transparent', border: 'none', cursor: 'pointer' }}>
                    {showNewPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
                <input
                  type="password"
                  placeholder={t('appPreferences.confirmPasswordPlaceholder')}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  style={{ width: '100%', padding: 12, borderRadius: 8, border: `1px solid ${colors.border}`, boxSizing: 'border-box' }}
                />
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" onClick={() => setPasswordDialogOpen(false)} style={{ padding: '10px 14px', borderRadius: 8, border: `1px solid ${colors.border}`, background: colors.surface, color: colors.text, cursor: 'pointer' }}>{t('appPreferences.cancel')}</button>
                  <button type="submit" disabled={isUpdatingPassword} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: colors.primary, color: colors.surface, cursor: 'pointer', opacity: isUpdatingPassword ? 0.7 : 1 }}>
                    {isUpdatingPassword ? t('appPreferences.saving') : t('appPreferences.savePassword')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Name Dialog */}
        {isNameDialogOpen && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ background: colors.surface, padding: 24, borderRadius: 12, width: '90%', maxWidth: 400, border: `1px solid ${colors.border}` }}>
              <h2 style={{ marginTop: 0, color: colors.primary, fontSize: fontSizes.lg }}>{t('appPreferences.nameDialogTitle')}</h2>
              <form onSubmit={handleNameUpdate} style={{ display: 'grid', gap: 16 }}>
                <input
                  type="text"
                  placeholder={t('appPreferences.namePlaceholder')}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  style={{ width: '100%', padding: '12px', borderRadius: 8, border: `1px solid ${colors.border}`, boxSizing: 'border-box' }}
                />
                <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                  <button type="button" onClick={() => setNameDialogOpen(false)} style={{ padding: '10px 14px', borderRadius: 8, border: `1px solid ${colors.border}`, background: colors.surface, color: colors.text, cursor: 'pointer' }}>{t('appPreferences.cancel')}</button>
                  <button type="submit" disabled={isUpdatingName} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: colors.primary, color: colors.surface, cursor: 'pointer', opacity: isUpdatingName ? 0.7 : 1 }}>
                    {isUpdatingName ? t('appPreferences.saving') : t('appPreferences.saveName')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <BottomNav />
      </div>
    </>
  )
}

interface PreferenceItemProps {
  icon: CulinaryMedallionIconName;
  title: string;
  description: string;
  action: React.ReactNode;
  colors: any;
  theme: 'light' | 'dark';
}

const PreferenceItem: React.FC<PreferenceItemProps> = ({
  icon,
  title,
  description,
  action,
  colors,
  theme
}) => {
  return (
    <div className="sc-settings-medallion-card sc-preference-medallion-card" style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '16px',
      borderRadius: 16,
      background: theme === 'dark' ? 'rgb(55, 65, 81)' : 'transparent',
      border: theme === 'dark' ? '1px solid rgb(55, 65, 81)' : '1px solid rgba(44,85,48,0.1)',
      transition: 'all 0.3s ease',
      gap: '20px' // Espaçamento entre conteúdo e ação
    }}>
      <div className="sc-settings-medallion-row" style={{
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        flex: 1, // Permite que o conteúdo ocupe o espaço disponível
        minWidth: 0 // Permite que o texto seja truncado se necessário
      }}>
        <CulinaryMedallionIcon name={icon} size={48} />
        <div style={{
          minWidth: 0, // Permite truncamento do texto
          flex: 1, // Ocupa o espaço restante
          maxWidth: 'calc(100% - 80px)' // Garante espaço para o botão
        }}>
          <div style={{
            fontWeight: 700,
            color: theme === 'dark' ? '#F9FAFB' : colors.text,
            fontSize: '16px',
            marginBottom: 4,
            whiteSpace: 'nowrap'
            // Removido overflow e textOverflow para evitar abreviação
          }}>
            {title}
          </div>
          <div style={{
            fontSize: '14px',
            color: theme === 'dark' ? '#D1D5DB' : colors.textSecondary,
            lineHeight: '1.4'
          }}>
            {description}
          </div>
        </div>
      </div>
      <div style={{
        flexShrink: 0, // Evita que o botão seja comprimido
        marginLeft: '12px' // Espaçamento adicional do botão
      }}>
        {action}
      </div>
    </div>
  )
}
