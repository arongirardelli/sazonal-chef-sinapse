import React from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Home, BookOpen, Utensils, Heart, User } from 'lucide-react'
import { useAppPreferences } from '../contexts/AppPreferencesContext'
import './BottomNav.css'
import { prefetchPage } from '@/lib/lazyPage'

export const BottomNav: React.FC = () => {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { fontSizes } = useAppPreferences()
  const { t } = useTranslation()
  const marketPathPrefix = /^\/es(?:\/|$)/i.test(pathname) ? '/es' : ''
  const canonicalPathname = pathname.replace(/^\/es(?=\/|$)/i, '') || '/'

  const items: { label: string; icon: React.ReactNode; to: string; chunk: string; match: (p: string)=>boolean }[] = [
    { label: t('nav.home'), icon: <Home className="icon" />, to: `${marketPathPrefix}/inicio`, chunk: 'home', match: (p) => p === '/' || p.startsWith('/inicio') },
    { label: t('nav.categories'), icon: <BookOpen className="icon" />, to: `${marketPathPrefix}/categorias`, chunk: 'categories', match: (p) => p.startsWith('/categorias') },
    { label: t('nav.menu'), icon: <Utensils className="icon" />, to: `${marketPathPrefix}/menu`, chunk: 'menu', match: (p) => p.startsWith('/menu') || p.startsWith('/shopping') },
    { label: t('nav.saved'), icon: <Heart className="icon" />, to: `${marketPathPrefix}/salvos`, chunk: 'saved', match: (p) => p.startsWith('/salvos') },
    { label: t('nav.profile'), icon: <User className="icon" />, to: `${marketPathPrefix}/perfil`, chunk: 'profile', match: (p) => p.startsWith('/perfil') || p.startsWith('/notifications') || p.startsWith('/preferences') || p.startsWith('/privacy') || p.startsWith('/help') },
  ]

  return (
    <nav className="bottom-nav-modern" aria-label={t('nav.ariaLabel')}>
      <div className="nav-container">
        {items.map((item) => {
          const active = item.match(canonicalPathname)
          return (
            <button 
              key={item.label} 
              onClick={() => navigate(item.to)} 
              onPointerEnter={() => prefetchPage(item.chunk)}
              onPointerDown={() => prefetchPage(item.chunk)}
              onFocus={() => prefetchPage(item.chunk)}
              className={`nav-item${active ? ' active' : ''}`}
              aria-current={active ? 'page' : undefined}
            >
              <div className="icon-container">
                {item.icon}
              </div>
              <div 
                className="nav-label"
                style={{ 
                  fontSize: fontSizes.xs,
                  fontWeight: active ? 800 : 600
                }}
              >
                {item.label}
              </div>
              {active && <div className="active-indicator" />}
            </button>
          )
        })}
      </div>
    </nav>
  )
}


