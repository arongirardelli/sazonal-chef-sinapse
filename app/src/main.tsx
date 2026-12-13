import React, { Suspense, useEffect } from 'react'
import ReactDOM from 'react-dom/client'
import './i18n'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import ScrollToTop from './components/ScrollToTop'
import DocumentTitleSync from './components/DocumentTitleSync'
import './index.css'
import './styles/collections.css'
import { lazyPage, prefetchPages } from './lib/lazyPage'
import { AppPreferencesProvider, useAppPreferences } from './contexts/AppPreferencesContext'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { PaywallProvider } from './contexts/PaywallContext'
import { ProtectedRoute } from './components/ProtectedRoute'
import { MarketScopedRoute } from './components/MarketScopedRoute'
import { PWAInstallPrompt } from './components/PWAInstallPrompt'
import { TrialBanner } from './components/TrialBanner'
import { LevelUpCelebration } from './components/LevelUpCelebration'
import { AppToaster } from './components/AppToaster'
import { useTranslation } from 'react-i18next'

// Páginas carregadas sob demanda. A ordem define a prioridade do
// pré-carregamento em segundo plano: primeiro as abas do menu inferior e o
// detalhe da receita, que são a navegação do dia a dia.
const HomePage = lazyPage(() => import('./pages/HomePage'), 'HomePage', { key: 'home' })
const Categories = lazyPage(() => import('./pages/Categories'), 'Categories', { key: 'categories' })
const MenuPage = lazyPage(() => import('./pages/MenuPage'), 'MenuPage', { key: 'menu' })
const ShoppingList = lazyPage(() => import('./pages/ShoppingList'), 'ShoppingList', { key: 'shopping' })
const Saved = lazyPage(() => import('./pages/Saved'), 'Saved', { key: 'saved' })
const RecipePage = lazyPage(() => import('./pages/RecipePage'), 'default', { key: 'recipe' })
const DietPage = lazyPage(() => import('./pages/DietPage'), 'DietPage', { key: 'diet' })
const CollectionPage = lazyPage(() => import('./pages/CollectionPage'), 'CollectionPage', { key: 'collection' })
const Profile = lazyPage(() => import('./pages/Profile'), 'Profile', { key: 'profile' })
// Telas secundárias: carregam por intenção/clique, sem consumir banda no boot.
const Preferences = lazyPage(() => import('./pages/Preferences'), 'default', { prefetch: false, key: 'preferences' })
const NotificationSettings = lazyPage(() => import('./pages/NotificationSettings'), 'NotificationSettings', { prefetch: false, key: 'notifications' })
const PrivacySecurity = lazyPage(() => import('./pages/PrivacySecurity'), 'PrivacySecurity', { prefetch: false, key: 'privacy' })
const HelpSupport = lazyPage(() => import('./pages/HelpSupport'), 'HelpSupport', { prefetch: false, key: 'help' })
const AssinaturaPage = lazyPage(() => import('./pages/AssinaturaPage'), 'AssinaturaPage', { prefetch: false, key: 'subscription' })
// Telas de conta/entrada: só baixam quando alguém abre (não entram no pré-carregamento).
const LoginPage = lazyPage(() => import('./pages/LoginPage'), 'LoginPage', { prefetch: false })
const RegisterPage = lazyPage(() => import('./pages/RegisterPage'), 'RegisterPage', { prefetch: false })
const ForgotPasswordPage = lazyPage(() => import('./pages/ForgotPasswordPage'), 'ForgotPasswordPage', { prefetch: false })
const UpdatePasswordPage = lazyPage(() => import('./pages/UpdatePasswordPage'), 'UpdatePasswordPage', { prefetch: false })
const FinalizeAccountPage = lazyPage(() => import('./pages/FinalizeAccountPage'), 'default', { prefetch: false })
const LatamPurchaseSuccessPage = lazyPage(() => import('./pages/LatamPurchaseSuccessPage'), 'default', { prefetch: false })
const PurchaseSuccessPage = lazyPage(() => import('./pages/PurchaseSuccessPage'), 'default', { prefetch: false })
const PrivacyPolicy = lazyPage(() => import('./pages/PrivacyPolicy'), 'PrivacyPolicy', { prefetch: false })
const TermsOfService = lazyPage(() => import('./pages/TermsOfService'), 'TermsOfService', { prefetch: false })


// Componente para redirecionar usuários baseado no status de autenticação
const RootRedirect: React.FC<{ loginPath?: string }> = ({ loginPath = '/login' }) => {
  const { user, loading, checkingSubscription, billingMarket } = useAuth()
  const { t } = useTranslation()

  if (loading || checkingSubscription) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #F5F5DC 0%, #F0E68C 50%, #D2B48C 100%)',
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
          <p style={{ color: '#2F2F2F', fontSize: '16px', margin: 0 }}>{t('common.loading')}</p>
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

  // Se usuário está logado, redirecionar para início
  if (user) {
    return <Navigate to={billingMarket === 'LATAM' ? '/es/inicio' : '/inicio'} replace />
  }

  // Se não está logado, redirecionar para login
  return <Navigate to={loginPath} replace />
}

/**
 * Enquanto o chunk da página chega (só na primeira visita a ela, e raramente,
 * porque o pré-carregamento já trouxe as principais): uma faixa fina no topo
 * em vez de tela de carregamento, para a troca de página não "piscar".
 */
const RouteFallback: React.FC = () => (
  <div className="sc-route-progress" role="progressbar" aria-busy="true" aria-label="Carregando" />
)

const SpanishEntry: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { setEntryLocale } = useAppPreferences()
  const applied = React.useRef(false)

  useEffect(() => {
    if (applied.current) return
    applied.current = true
    // Não persiste (ver `setEntryLocale`) — /es é sinal de rota, não
    // preferência salva, então não deve vazar pra rota canônica pt-BR.
    setEntryLocale('es-419')
  }, [setEntryLocale])

  return <>{children}</>
}

const App = () => {
  // ============================================================================
  // CORREÇÃO CRÍTICA: REMOÇÃO DA CHAMADA AUTOMÁTICA DE GAMIFICAÇÃO
  // ============================================================================
  // A lógica de gamificação foi removida da inicialização global para evitar
  // travamentos na página de finalização de cadastro. Será reintegrada de forma
  // inteligente na página "Início" em uma implementação futura.
  // ============================================================================
  // Limpeza de URL para remover parâmetros de rastreamento do Google Analytics (_gl, _ga) da barra de endereços
  React.useEffect(() => {
    if (window.location.search) {
      const url = new URL(window.location.href)
      const params = new URLSearchParams(url.search)
      let changed = false

      // Remove parâmetros feios de tracking
      const paramsToRemove = ['_gl', '_ga', 'fbclid', 'gclid']
      const keys = Array.from(params.keys())
      keys.forEach(param => {
        if (paramsToRemove.includes(param) || param.startsWith('_ga_')) {
          params.delete(param)
          changed = true
        }
      })

      if (changed) {
        const newUrl = url.pathname + (params.toString() ? `?${params.toString()}` : '') + url.hash
        window.history.replaceState({}, '', newUrl)
      }
    }
  }, [])

  return (
    <AuthProvider>
      <AppPreferencesProvider>
        <PaywallProvider>
          <BrowserRouter>
            <ScrollToTop />
            <DocumentTitleSync />
          <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/inicio" element={<MarketScopedRoute><ProtectedRoute accessLevel="catalog"><TrialBanner /><HomePage /></ProtectedRoute></MarketScopedRoute>} />
            <Route path="/menu" element={<MarketScopedRoute><ProtectedRoute><TrialBanner /><MenuPage /></ProtectedRoute></MarketScopedRoute>} />
            <Route path="/login" element={<MarketScopedRoute><LoginPage /></MarketScopedRoute>} />
            <Route path="/register" element={<MarketScopedRoute><RegisterPage /></MarketScopedRoute>} />
            <Route path="/forgot-password" element={<MarketScopedRoute><ForgotPasswordPage /></MarketScopedRoute>} />
            <Route path="/update-password" element={<MarketScopedRoute><UpdatePasswordPage /></MarketScopedRoute>} />
            <Route path="/assinatura" element={<MarketScopedRoute><AssinaturaPage /></MarketScopedRoute>} />
            <Route path="/finalizar-cadastro" element={<MarketScopedRoute><FinalizeAccountPage /></MarketScopedRoute>} />
            <Route path="/obrigado" element={<PurchaseSuccessPage />} />
            <Route path="/shopping" element={<MarketScopedRoute><ProtectedRoute><TrialBanner /><ShoppingList /></ProtectedRoute></MarketScopedRoute>} />
            <Route path="/categorias" element={<MarketScopedRoute><ProtectedRoute accessLevel="catalog"><TrialBanner /><Categories /></ProtectedRoute></MarketScopedRoute>} />
            <Route path="/salvos" element={<MarketScopedRoute><ProtectedRoute accessLevel="catalog"><TrialBanner /><Saved /></ProtectedRoute></MarketScopedRoute>} />
            <Route path="/dieta" element={<MarketScopedRoute><ProtectedRoute><TrialBanner /><DietPage /></ProtectedRoute></MarketScopedRoute>} />
            <Route path="/receita/:id" element={<MarketScopedRoute><ProtectedRoute accessLevel="catalog"><RecipePage /></ProtectedRoute></MarketScopedRoute>} />
            <Route path="/colecao/:slug" element={<MarketScopedRoute><ProtectedRoute accessLevel="catalog"><CollectionPage /></ProtectedRoute></MarketScopedRoute>} />
            <Route path="/perfil" element={<MarketScopedRoute><ProtectedRoute accessLevel="account"><Profile /></ProtectedRoute></MarketScopedRoute>} />
            <Route path="/notifications" element={<MarketScopedRoute><ProtectedRoute accessLevel="account"><NotificationSettings /></ProtectedRoute></MarketScopedRoute>} />
            <Route path="/preferences" element={<MarketScopedRoute><ProtectedRoute accessLevel="account"><Preferences /></ProtectedRoute></MarketScopedRoute>} />
            <Route path="/privacy" element={<MarketScopedRoute><ProtectedRoute accessLevel="account"><PrivacySecurity /></ProtectedRoute></MarketScopedRoute>} />
            <Route path="/help" element={<MarketScopedRoute><ProtectedRoute accessLevel="account"><HelpSupport /></ProtectedRoute></MarketScopedRoute>} />
            <Route path="/privacidade" element={<PrivacyPolicy />} />
            <Route path="/termos" element={<TermsOfService />} />
            <Route path="/termos-de-uso" element={<TermsOfService />} />
            <Route path="/es" element={<SpanishEntry><RootRedirect loginPath="/es/login" /></SpanishEntry>} />
            <Route path="/es/login" element={<SpanishEntry><MarketScopedRoute><LoginPage /></MarketScopedRoute></SpanishEntry>} />
            <Route path="/es/register" element={<SpanishEntry><MarketScopedRoute><RegisterPage /></MarketScopedRoute></SpanishEntry>} />
            <Route path="/es/forgot-password" element={<SpanishEntry><MarketScopedRoute><ForgotPasswordPage /></MarketScopedRoute></SpanishEntry>} />
            <Route path="/es/update-password" element={<SpanishEntry><MarketScopedRoute><UpdatePasswordPage /></MarketScopedRoute></SpanishEntry>} />
            <Route path="/es/assinatura" element={<SpanishEntry><MarketScopedRoute><AssinaturaPage /></MarketScopedRoute></SpanishEntry>} />
            <Route path="/es/gracias" element={<SpanishEntry><LatamPurchaseSuccessPage /></SpanishEntry>} />
            <Route path="/es/finalizar-cadastro" element={<SpanishEntry><MarketScopedRoute><FinalizeAccountPage /></MarketScopedRoute></SpanishEntry>} />
            <Route path="/es/inicio" element={<SpanishEntry><MarketScopedRoute><ProtectedRoute accessLevel="catalog"><HomePage /></ProtectedRoute></MarketScopedRoute></SpanishEntry>} />
            <Route path="/es/menu" element={<SpanishEntry><MarketScopedRoute><ProtectedRoute><MenuPage /></ProtectedRoute></MarketScopedRoute></SpanishEntry>} />
            <Route path="/es/shopping" element={<SpanishEntry><MarketScopedRoute><ProtectedRoute><ShoppingList /></ProtectedRoute></MarketScopedRoute></SpanishEntry>} />
            <Route path="/es/categorias" element={<SpanishEntry><MarketScopedRoute><ProtectedRoute accessLevel="catalog"><Categories /></ProtectedRoute></MarketScopedRoute></SpanishEntry>} />
            <Route path="/es/salvos" element={<SpanishEntry><MarketScopedRoute><ProtectedRoute accessLevel="catalog"><Saved /></ProtectedRoute></MarketScopedRoute></SpanishEntry>} />
            <Route path="/es/dieta" element={<SpanishEntry><MarketScopedRoute><ProtectedRoute><DietPage /></ProtectedRoute></MarketScopedRoute></SpanishEntry>} />
            <Route path="/es/receita/:id" element={<SpanishEntry><MarketScopedRoute><ProtectedRoute accessLevel="catalog"><RecipePage /></ProtectedRoute></MarketScopedRoute></SpanishEntry>} />
            <Route path="/es/colecao/:slug" element={<SpanishEntry><MarketScopedRoute><ProtectedRoute accessLevel="catalog"><CollectionPage /></ProtectedRoute></MarketScopedRoute></SpanishEntry>} />
            <Route path="/es/perfil" element={<SpanishEntry><MarketScopedRoute><ProtectedRoute accessLevel="account"><Profile /></ProtectedRoute></MarketScopedRoute></SpanishEntry>} />
            <Route path="/es/notifications" element={<SpanishEntry><MarketScopedRoute><ProtectedRoute accessLevel="account"><NotificationSettings /></ProtectedRoute></MarketScopedRoute></SpanishEntry>} />
            <Route path="/es/preferences" element={<SpanishEntry><MarketScopedRoute><ProtectedRoute accessLevel="account"><Preferences /></ProtectedRoute></MarketScopedRoute></SpanishEntry>} />
            <Route path="/es/privacy" element={<SpanishEntry><MarketScopedRoute><ProtectedRoute accessLevel="account"><PrivacySecurity /></ProtectedRoute></MarketScopedRoute></SpanishEntry>} />
            <Route path="/es/help" element={<SpanishEntry><MarketScopedRoute><ProtectedRoute accessLevel="account"><HelpSupport /></ProtectedRoute></MarketScopedRoute></SpanishEntry>} />
            <Route path="/es/privacidade" element={<SpanishEntry><PrivacyPolicy /></SpanishEntry>} />
            <Route path="/es/termos" element={<SpanishEntry><TermsOfService /></SpanishEntry>} />
            <Route path="/es/termos-de-uso" element={<SpanishEntry><TermsOfService /></SpanishEntry>} />
            <Route path="/es/*" element={<SpanishEntry><RootRedirect loginPath="/es/login" /></SpanishEntry>} />
            <Route path="*" element={<RootRedirect />} />
          </Routes>
          </Suspense>
          <PWAInstallPrompt />
          <LevelUpCelebration />
          <AppToaster />
        </BrowserRouter>
        </PaywallProvider>
      </AppPreferencesProvider>
    </AuthProvider>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(<App />)

// Depois do primeiro carregamento, adianta os chunks das outras páginas.
if (document.readyState === 'complete') prefetchPages()
else window.addEventListener('load', () => prefetchPages(), { once: true })

// Registrar Service Worker para PWA e Push Notifications
if ('serviceWorker' in navigator) {
  // Quando um novo SW assume o controle da página (clients.claim), a aba já aberta
  // continua rodando o JS antigo em memória até recarregar. Sem isso, um usuário com
  // uma aba aberta desde antes do deploy fica "preso" na versão anterior indefinidamente.
  let refreshingAfterControllerChange = false
  const wasControlledAtStartup = Boolean(navigator.serviceWorker.controller)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // A primeira instalação não deve carregar a página duas vezes. Só recarregamos
    // quando um worker que já controlava a aba é substituído por uma nova versão.
    if (!wasControlledAtStartup || refreshingAfterControllerChange) return
    refreshingAfterControllerChange = true
    window.location.reload()
  })

  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data?.type !== 'SC_CHUNK_MISSING') return
    const key = 'sc:chunk-reload-at'
    const lastReload = Number(sessionStorage.getItem(key) || 0)
    if (Date.now() - lastReload < 30_000) return
    sessionStorage.setItem(key, String(Date.now()))
    window.location.reload()
  })

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' })
      .then(reg => {
        console.log('[SW] Registrado com sucesso:', reg.scope)
        // Verifica se ha uma versao mais nova assim que a pagina carrega
        reg.update()
        // Forçar atualização se houver nova versão
        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                newWorker.postMessage({ type: 'SKIP_WAITING' })
              }
            })
          }
        })
      })
      .catch(err => console.error('[SW] Falha ao registrar:', err))
  })
}
