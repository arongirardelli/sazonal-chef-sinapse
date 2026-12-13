import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAppPreferences } from '../contexts/AppPreferencesContext'
import { BottomNav } from '../components/BottomNav'
import { ArrowLeft, FileText } from 'lucide-react'

export const TermsOfService: React.FC = () => {
    const { colors, fontSizes, theme } = useAppPreferences()
    const { t } = useTranslation()
    const navigate = useNavigate()

    return (
        <>
            <style>
                {`
          @keyframes float {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-10px); }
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
                            <FileText size={24} color="white" />
                            <h1 style={{
                                margin: 0,
                                color: 'white',
                                fontSize: '24px',
                                fontWeight: 700,
                                textShadow: '0 2px 4px rgba(0,0,0,0.3)'
                            }}>
                                {t('termsOfService.headerTitle')}
                            </h1>
                        </div>
                    </div>
                </div>

                {/* Conteúdo rolável */}
                <div style={{ flex: 1, overflow: 'auto' }}>
                    <div style={{
                        maxWidth: 1080,
                        margin: '0 auto',
                        padding: '24px 16px',
                        display: 'grid',
                        gap: 24,
                        paddingBottom: '120px'
                    }}>

                        {/* Card Principal */}
                        <div style={{
                            background: theme === 'dark' ? '#2d2d2d' : 'white',
                            borderRadius: 20,
                            padding: '32px 24px',
                            border: theme === 'dark' ? '1px solid #374151' : '1px solid rgba(44,85,48,0.1)',
                            boxShadow: theme === 'dark' ? '0 2px 8px rgba(55, 65, 81, 0.125)' : '0 8px 32px rgba(0,0,0,0.05)',
                            position: 'relative',
                            overflow: 'hidden'
                        }}>

                            <div style={{
                                color: colors.text,
                                fontSize: fontSizes.base,
                                lineHeight: 1.7,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '20px'
                            }}>
                                <h3 style={{
                                    fontSize: fontSizes.xl,
                                    color: theme === 'dark' ? '#CD853F' : colors.primary,
                                    fontWeight: 700,
                                    marginTop: '0',
                                    marginBottom: '8px'
                                }}>{t('termsOfService.section1Title')}</h3>
                                <p>{t('termsOfService.section1Body')}</p>

                                <h3 style={{
                                    fontSize: fontSizes.xl,
                                    color: theme === 'dark' ? '#CD853F' : colors.primary,
                                    fontWeight: 700,
                                    marginTop: '16px',
                                    marginBottom: '8px'
                                }}>{t('termsOfService.section2Title')}</h3>
                                <p>{t('termsOfService.section2Intro')}</p>

                                <ul style={{ paddingLeft: '24px', margin: 0, display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                    <li>{t('termsOfService.section2Item1')}</li>
                                    <li>{t('termsOfService.section2Item2')}</li>
                                    <li>{t('termsOfService.section2Item3')}</li>
                                    <li>{t('termsOfService.section2Item4')}</li>
                                    <li>{t('termsOfService.section2Item5')}</li>
                                </ul>

                                <p>{t('termsOfService.section2Outro')}</p>

                                <h3 style={{
                                    fontSize: fontSizes.xl,
                                    color: theme === 'dark' ? '#CD853F' : colors.primary,
                                    fontWeight: 700,
                                    marginTop: '16px',
                                    marginBottom: '8px'
                                }}>{t('termsOfService.section3Title')}</h3>
                                <p>{t('termsOfService.section3Body1')}</p>
                                <p>{t('termsOfService.section3Body2')}</p>

                                <h3 style={{
                                    fontSize: fontSizes.xl,
                                    color: theme === 'dark' ? '#CD853F' : colors.primary,
                                    fontWeight: 700,
                                    marginTop: '16px',
                                    marginBottom: '8px'
                                }}>{t('termsOfService.section4Title')}</h3>
                                <p>{t('termsOfService.section4Body')}</p>

                                <h3 style={{
                                    fontSize: fontSizes.xl,
                                    color: theme === 'dark' ? '#CD853F' : colors.primary,
                                    fontWeight: 700,
                                    marginTop: '16px',
                                    marginBottom: '8px'
                                }}>{t('termsOfService.section5Title')}</h3>
                                <p>{t('termsOfService.section5Body')}</p>

                                <h3 style={{
                                    fontSize: fontSizes.xl,
                                    color: theme === 'dark' ? '#CD853F' : colors.primary,
                                    fontWeight: 700,
                                    marginTop: '16px',
                                    marginBottom: '8px'
                                }}>{t('termsOfService.section6Title')}</h3>
                                <p>{t('termsOfService.section6Body')}</p>

                                <h3 style={{
                                    fontSize: fontSizes.xl,
                                    color: theme === 'dark' ? '#CD853F' : colors.primary,
                                    fontWeight: 700,
                                    marginTop: '16px',
                                    marginBottom: '8px'
                                }}>{t('termsOfService.section7Title')}</h3>
                                <p>{t('termsOfService.section7Body')}</p>

                                <h3 style={{
                                    fontSize: fontSizes.xl,
                                    color: theme === 'dark' ? '#CD853F' : colors.primary,
                                    fontWeight: 700,
                                    marginTop: '16px',
                                    marginBottom: '8px'
                                }}>{t('termsOfService.section8Title')}</h3>
                            </div>
                        </div>
                    </div>
                </div>

                <BottomNav />
            </div>
        </>
    )
}
