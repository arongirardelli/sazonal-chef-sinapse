import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAppPreferences } from '../contexts/AppPreferencesContext'
import { BottomNav } from '../components/BottomNav'
import { ArrowLeft } from 'lucide-react'
import { CulinaryMedallionIcon } from '@/components/CulinaryMedallionIcon'

export const HelpSupport: React.FC = () => {
  const { colors, fontSizes, theme } = useAppPreferences()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [openFAQ, setOpenFAQ] = useState<number | null>(null)

  const faqItems = t('helpSupport.faq', { returnObjects: true }) as { question: string; answer: string }[]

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
              <CulinaryMedallionIcon name="faq" size={42} className="sc-page-medallion-header" />
              <h1 style={{
                margin: 0,
                color: 'white',
                fontSize: '24px',
                fontWeight: 700,
                textShadow: '0 2px 4px rgba(0,0,0,0.3)'
              }}>
                {t('helpSupport.headerTitle')}
              </h1>
            </div>
          </div>
        </div>

        {/* Conteúdo rolável */}
        <div style={{ flex: 1, overflow: 'auto' }}>
          <div style={{
            maxWidth: 1080,
            margin: '0 auto',
            padding: '24px 20px',
            display: 'grid',
            gap: 32,
            paddingBottom: '120px'
          }}>

            {/* Card Principal */}
            <div style={{
              background: theme === 'dark' ? '#2d2d2d' : 'white',
              borderRadius: 20,
              padding: 32,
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
                <CulinaryMedallionIcon name="faq" size={52} />
                <div>
                  <h3 style={{
                    margin: 0,
                    color: theme === 'dark' ? '#CD853F' : '#000000',
                    fontSize: '20px',
                    fontWeight: 700
                  }}>
                    {t('helpSupport.faqCardTitle')}
                  </h3>
                  <p style={{
                    margin: 0,
                    color: colors.textSecondary,
                    fontSize: '14px'
                  }}>
                    {t('helpSupport.faqCardSubtitle')}
                  </p>
                </div>
              </div>

              {/* Subtítulo Introdutório */}
              <div style={{
                marginBottom: 24,
                padding: '16px',
                background: `linear-gradient(135deg, ${colors.primary}10, ${colors.accent}10)`,
                borderRadius: 16,
                border: `1px solid ${colors.primary}20`
              }}>
                <p style={{
                  fontSize: fontSizes.lg,
                  color: colors.text,
                  lineHeight: 1.6,
                  margin: 0,
                  fontWeight: 500
                }}>
                  {t('helpSupport.faqIntro')}
                </p>
              </div>

              {/* FAQ Accordion Modernizado */}
              <div style={{ display: 'grid', gap: 12 }}>
                {faqItems.map((item, index) => (
                  <div key={index} style={{
                    borderRadius: 16,
                    overflow: 'hidden',
                    border: `1px solid ${openFAQ === index ? colors.primary : 'rgba(44,85,48,0.1)'}`,
                    background: openFAQ === index ? `${colors.primary}05` : (theme === 'dark' ? '#1a1a1a' : 'white'),
                    transition: 'all 0.3s ease',
                    boxShadow: openFAQ === index ? '0 8px 24px rgba(44,85,48,0.1)' : '0 2px 8px rgba(0,0,0,0.04)'
                  }}>
                    <button
                      onClick={() => setOpenFAQ(openFAQ === index ? null : index)}
                      style={{
                        width: '100%',
                        padding: '24px',
                        background: 'transparent',
                        border: 'none',
                        color: colors.text,
                        fontSize: fontSizes.lg,
                        fontWeight: 700,
                        cursor: 'pointer',
                        textAlign: 'left',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        transition: 'all 0.3s ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = `${colors.primary}05`;
                      }}
                      onMouseLeave={(e) => {
                        if (openFAQ !== index) {
                          e.currentTarget.style.background = 'transparent';
                        }
                      }}
                    >
                      <span style={{
                        fontSize: fontSizes.lg,
                        fontWeight: 700,
                        color: colors.text,
                        lineHeight: 1.4
                      }}>
                        {item.question}
                      </span>
                      <div style={{
                        width: 32,
                        height: 32,
                        borderRadius: '50%',
                        background: openFAQ === index ? colors.primary : 'rgba(44,85,48,0.1)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: openFAQ === index ? 'white' : colors.primary,
                        fontSize: '18px',
                        fontWeight: 'bold',
                        transition: 'all 0.3s ease',
                        transform: openFAQ === index ? 'rotate(45deg)' : 'rotate(0deg)'
                      }}>
                        +
                      </div>
                    </button>

                    {openFAQ === index && (
                      <div style={{
                        padding: '0 20px 20px 20px',
                        background: 'transparent',
                        fontSize: fontSizes.base,
                        color: colors.text,
                        lineHeight: 1.6,
                        animation: 'slideIn 0.3s ease-out'
                      }}>
                        {item.answer}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Seção Sobre o Sazonal Chef */}
            <div style={{
              background: theme === 'dark' ? '#2d2d2d' : 'white',
              borderRadius: 20,
              padding: 32,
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

              {/* Título da Seção */}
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
                    {t('helpSupport.aboutTitle')}
                  </h3>
                  <p style={{
                    margin: 0,
                    color: colors.textSecondary,
                    fontSize: '14px'
                  }}>
                    {t('helpSupport.aboutSubtitle')}
                  </p>
                </div>
              </div>

              {/* Cards */}
              <div style={{ display: 'grid', gap: 20 }}>
                {/* Card 1: Nossa Cozinha tem Alma */}
                <div style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 16,
                  padding: '24px',
                  borderRadius: 16,
                  background: `linear-gradient(135deg, ${colors.primary}05, ${colors.accent}05)`,
                  border: `1px solid ${colors.primary}20`,
                  transition: 'all 0.3s ease'
                }}>
                  <CulinaryMedallionIcon name="soul" size={48} />
                  <div style={{ flex: 1 }}>
                    <h4 style={{
                      fontWeight: 700,
                      color: colors.text,
                      fontSize: '18px',
                      marginBottom: 12,
                      margin: 0
                    }}>
                      {t('helpSupport.soulCardTitle')}
                    </h4>
                    <p style={{
                      fontSize: '15px',
                      color: colors.text,
                      lineHeight: 1.6,
                      margin: 0,
                      whiteSpace: 'pre-wrap'
                    }}>
                      {t('helpSupport.soulCardBody')}
                      <br />
                      <br />
                      <strong>{t('helpSupport.founderName')}</strong>, {t('helpSupport.founderRole')}

                    </p>
                  </div>
                </div>

                {/* Card 2: Contato & Suporte */}
                <div style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 16,
                  padding: '24px',
                  borderRadius: 16,
                  background: `linear-gradient(135deg, ${colors.primary}05, ${colors.accent}05)`,
                  border: `1px solid ${colors.primary}20`,
                  transition: 'all 0.3s ease'
                }}>
                  <CulinaryMedallionIcon name="contact" size={48} />
                  <div style={{ flex: 1 }}>
                    <h4 style={{
                      fontWeight: 700,
                      color: theme === 'dark' ? '#CD853F' : colors.text,
                      fontSize: '18px',
                      marginBottom: 12,
                      margin: 0
                    }}>
                      {t('helpSupport.contactCardTitle')}
                    </h4>
                    <p style={{
                      fontSize: '15px',
                      color: colors.text,
                      lineHeight: 1.6,
                      margin: 0
                    }}>
                      {t('helpSupport.contactBodyPrefix')}<strong>{t('helpSupport.contactEmail')}</strong>{t('helpSupport.contactBodySuffix')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Rodapé da Seção */}
              <div style={{
                marginTop: 32,
                padding: '20px',
                borderRadius: 12,
                background: `linear-gradient(135deg, ${colors.primary}08, ${colors.accent}08)`,
                border: `1px solid ${colors.primary}15`,
                textAlign: 'center'
              }}>
                <p style={{
                  fontSize: '14px',
                  color: colors.textSecondary,
                  margin: 0,
                  fontWeight: 500
                }}>
                  <strong>{t('helpSupport.footerVersion')}</strong><br />
                  {t('helpSupport.footerDeveloperLabel')} <strong>{t('helpSupport.founderName')}</strong>
                </p>
              </div>
            </div>

          </div>
        </div>

        <BottomNav />
      </div>
    </>
  )
}
