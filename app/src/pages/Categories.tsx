import React, { useEffect, useState, useLayoutEffect, useMemo, useCallback, useRef } from 'react'
import { DIET_LABEL_KEYS, DIET_STYLES, type DietFilter } from '@/lib/dietOptions'
import { useTranslation } from 'react-i18next'
import type { Recipe } from '@/types/supabase'
import { loadAllRecipes } from '@/services/menuService'
import { matchesRecipeSearch, sortByRelevance } from '@/lib/foodSearch'
import { RecipeCatalog } from './RecipeCatalog'
import { BottomNav } from '@/components/BottomNav'
import { useAppPreferences } from '../contexts/AppPreferencesContext'
import { useNavigate } from 'react-router-dom'
import { Search, Sunrise, Sun, Sandwich, Moon, CakeSlice, Clock3, Gauge, Leaf, MapPin, SlidersHorizontal, UtensilsCrossed } from 'lucide-react'
import { useMarketPath } from '@/hooks/useMarketPath'

type TimeFilter = 'any'|'<=15'|'15-30'|'30-60'|'>60'
type DifficultyFilter = 'any'|'Fácil'|'Médio'|'Difícil'
type CuisineFilter = 'all'|'brasil'|'latam'|'internacional'

const MEALS = ['Café da manhã','Almoço','Lanche','Jantar','Sobremesa'] as const
const TIME_OPTIONS: readonly TimeFilter[] = ['any','<=15','15-30','30-60','>60'] as const
const DIFFICULTY_OPTIONS: readonly DifficultyFilter[] = ['any','Fácil','Médio','Difícil'] as const
const DIET_OPTIONS: readonly DietFilter[] = ['all', ...DIET_STYLES]
const CUISINE_OPTIONS: readonly CuisineFilter[] = ['all','brasil','latam','internacional'] as const
const MEAL_ICONS: Record<(typeof MEALS)[number], React.ReactNode> = {
  'Café da manhã': <Sunrise size={15} />,
  'Almoço': <Sun size={15} />,
  'Lanche': <Sandwich size={15} />,
  'Jantar': <Moon size={15} />,
  'Sobremesa': <CakeSlice size={15} />,
}

const NAVIGATION_STATE_KEY = 'navigationState-categories'
const SESSION_CACHE_KEY = 'categories-session-cache'
const RECIPE_BATCH_SIZE = 30

const MEAL_LABEL_KEYS: Record<(typeof MEALS)[number], string> = {
  'Café da manhã': 'cafeDaManha', 'Almoço': 'almoco', 'Lanche': 'lanche', 'Jantar': 'jantar', 'Sobremesa': 'sobremesa',
}
const DIFFICULTY_LABEL_KEYS: Record<Exclude<DifficultyFilter, 'any'>, string> = {
  'Fácil': 'facil', 'Médio': 'medio', 'Difícil': 'dificil',
}
const CUISINE_LABEL_KEYS: Record<CuisineFilter, string> = { all: 'all', brasil: 'brasil', latam: 'latam', internacional: 'internacional' }

export const Categories: React.FC = () => {
  const { colors, fontSizes } = useAppPreferences()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const appPath = useMarketPath()

  const [catalog, setCatalog] = useState<Recipe[]>([])
  const [displayedRecipes, setDisplayedRecipes] = useState<Recipe[]>([])
  const [filters, setFilters] = useState<{ q: string; category: string; time: TimeFilter; difficulty: DifficultyFilter; diet: DietFilter; cuisine: CuisineFilter }>({ q: '', category: '', time: 'any', difficulty: 'any', diet: 'all', cuisine: 'all' })
  const [isLoading, setIsLoading] = useState(true)
  const [isRestoring, setIsRestoring] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(true)

  const [screenSize, setScreenSize] = useState({ width: window.innerWidth, height: window.innerHeight })
  const observerRef = useRef<IntersectionObserver | null>(null)
  const loadMoreRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const handleResize = () => setScreenSize({ width: window.innerWidth, height: window.innerHeight })
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  // Cache de sessão: guarda só QUANTAS receitas estavam carregadas e a posição de
  // rolagem, nunca as receitas em si. Guardar os dados fazia com que receita nova
  // publicada não aparecesse por até 30 minutos, mesmo recarregando a página.
  const saveSessionCache = useCallback(() => {
    const cacheData = {
      totalLoaded: displayedRecipes.length,
      scrollPosition: window.scrollY,
      filters: filters,
      timestamp: Date.now()
    }
    sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(cacheData))
  }, [displayedRecipes.length, filters])

  const restoreSessionCache = useCallback((recipesFiltradas: Recipe[]) => {
    const cached = sessionStorage.getItem(SESSION_CACHE_KEY)
    if (!cached) return false

    try {
      const data = JSON.parse(cached)
      const maxAge = 30 * 60 * 1000 // 30 minutos

      if ((Date.now() - data.timestamp) > maxAge) {
        sessionStorage.removeItem(SESSION_CACHE_KEY)
        return false
      }

      // Validar filtros
      if (JSON.stringify(filters) !== JSON.stringify(data.filters)) {
        sessionStorage.removeItem(SESSION_CACHE_KEY)
        return false
      }

      // Repõe a mesma QUANTIDADE, mas a partir da lista atual — assim o que foi
      // publicado depois já entra, e a rolagem continua sendo restaurada.
      const quantos = Math.max(RECIPE_BATCH_SIZE, Number(data.totalLoaded) || RECIPE_BATCH_SIZE)
      setDisplayedRecipes(recipesFiltradas.slice(0, quantos))
      setHasMore(recipesFiltradas.length > quantos)

      return true
    } catch (error) {
      console.error('Erro ao restaurar cache de sessão:', error)
      sessionStorage.removeItem(SESSION_CACHE_KEY)
      return false
    }
  }, [filters])

  const clearSessionCache = useCallback(() => {
    sessionStorage.removeItem(SESSION_CACHE_KEY)
  }, [])

  // Carregamento inicial e lógica de restauração híbrida (não bloqueante)
  useEffect(() => {
    const savedStateJSON = sessionStorage.getItem(NAVIGATION_STATE_KEY);
    let restoredFilters = null;

    if (savedStateJSON) {
      setIsRestoring(true); // Ativa o modo de restauração imediatamente
      try {
        restoredFilters = JSON.parse(savedStateJSON).filters;
      } catch (e) {
        console.error("Failed to parse saved state:", e);
        sessionStorage.removeItem(NAVIGATION_STATE_KEY);
      }
    } else {
      window.scrollTo(0, 0);
      clearSessionCache(); // Limpar cache ao vir de outra página
    }

    // Carregamento assíncrono não bloqueante (como na página Salvos)
    (async () => {
      if (!savedStateJSON) {
        setIsLoading(true);
      }
      const recipes = await loadAllRecipes(); // Usa o cache, é rápido na volta
      setCatalog(recipes);
      if (restoredFilters) {
        setFilters(restoredFilters);
      }
      setIsLoading(false);
    })();
  }, [clearSessionCache]);

  const filteredRecipes = useMemo(() => {
    const q = filters.q.trim().toLowerCase()
    const hasSearch = q.length > 0
    const hasCategory = filters.category.length > 0
    const hasDifficulty = filters.difficulty !== 'any'
    const hasDiet = filters.diet !== 'all'
    const hasTime = filters.time !== 'any'
    const hasCuisine = filters.cuisine !== 'all'

    const lista = catalog.filter(r => {
      if (hasCategory && r.category.toLowerCase() !== filters.category.toLowerCase()) return false
      if (hasDifficulty && r.difficulty !== filters.difficulty) return false
      if (hasDiet && r.diet !== filters.diet) return false
      if (hasCuisine && (r.cuisine_origin || 'brasil') !== filters.cuisine) return false
      if (hasTime) {
        if (filters.time === '<=15' && !(r.time <= 15)) return false
        if (filters.time === '15-30' && !(r.time > 15 && r.time <= 30)) return false
        if (filters.time === '30-60' && !(r.time > 30 && r.time <= 60)) return false
        if (filters.time === '>60' && !(r.time > 60)) return false
      }
      if (hasSearch) {
        return matchesRecipeSearch(r, q)
      }
      return true
    })
    // Com busca ativa, quem tem o alimento no título vem antes de quem só
    // casa no meio de outra palavra ("cará" vs "macarrão", "caracol").
    return hasSearch ? sortByRelevance(lista, q) : lista
  }, [catalog, filters])

  // Resetar receitas exibidas quando os filtros mudarem (com cache híbrido otimizado)
  useEffect(() => {
    // Tentar restaurar cache primeiro (não bloqueante)
    if (!restoreSessionCache(filteredRecipes)) {
      setDisplayedRecipes(filteredRecipes.slice(0, RECIPE_BATCH_SIZE))
      setHasMore(filteredRecipes.length > RECIPE_BATCH_SIZE)
    }
  }, [filteredRecipes, restoreSessionCache])

  // Restaura o scroll após a renderização, se necessário (otimizado para navegação imediata)
  useLayoutEffect(() => {
    if (isRestoring && catalog.length > 0 && displayedRecipes.length > 0) {
      const savedStateJSON = sessionStorage.getItem(NAVIGATION_STATE_KEY);
      if (savedStateJSON) {
        try {
          const savedState = JSON.parse(savedStateJSON);
          if (savedState.scrollPosition) {
            // Usar requestAnimationFrame para restauração suave
            requestAnimationFrame(() => {
              window.scrollTo(0, savedState.scrollPosition);
            });
          }
          sessionStorage.removeItem(NAVIGATION_STATE_KEY);
        } catch (e) {
          console.error("Failed to parse or use saved state for scrolling:", e);
        }
      }
      // Revelar conteúdo imediatamente após restauração
      setIsRestoring(false);
    }
  }, [isRestoring, catalog, displayedRecipes]);

  const handleOpenDetails = useCallback((recipe: Recipe) => {
    // Salvar cache de sessão antes de navegar
    saveSessionCache()
    
    const stateToSave = {
      scrollPosition: window.scrollY,
      filters: filters,
    }
    sessionStorage.setItem(NAVIGATION_STATE_KEY, JSON.stringify(stateToSave))
    sessionStorage.setItem('isReturningToCategories', 'true');
    navigate(appPath(`/receita/${recipe.id}`))
  }, [appPath, filters, navigate, saveSessionCache])

  const handleFilterChange = useCallback((filterType: string, value: string) => {
    // Salvar posição atual do scroll antes de aplicar filtro
    const currentScrollPosition = window.scrollY;
    
    clearSessionCache(); // Limpar cache ao mudar filtros
    setFilters(prev => ({ ...prev, [filterType]: value }))
    
    // Restaurar posição do scroll após a atualização dos filtros
    requestAnimationFrame(() => {
      window.scrollTo(0, currentScrollPosition);
    });
  }, [clearSessionCache])

  const handleSearchChange = useCallback((value: string) => {
    // Salvar posição atual do scroll antes de aplicar busca
    const currentScrollPosition = window.scrollY;
    
    clearSessionCache(); // Limpar cache ao mudar busca
    setFilters(prev => ({ ...prev, q: value }))
    
    // Restaurar posição do scroll após a atualização da busca
    requestAnimationFrame(() => {
      window.scrollTo(0, currentScrollPosition);
    });
  }, [clearSessionCache])

  // Acrescenta um bloco pequeno somente quando ele está perto da viewport. Isso
  // evita montar centenas de cards e imagens no DOM durante a primeira pintura.
  const loadMoreRecipes = useCallback(() => {
    if (isLoadingMore || !hasMore) return
    setIsLoadingMore(true)

    const nextCount = Math.min(displayedRecipes.length + RECIPE_BATCH_SIZE, filteredRecipes.length)
    setDisplayedRecipes(filteredRecipes.slice(0, nextCount))
    setHasMore(nextCount < filteredRecipes.length)
    requestAnimationFrame(() => setIsLoadingMore(false))
  }, [displayedRecipes.length, filteredRecipes, isLoadingMore, hasMore])

  // Intersection Observer para detectar quando chegar ao final
  useEffect(() => {
    if (loadMoreRef.current) {
      observerRef.current = new IntersectionObserver(
        (entries) => {
          if (entries[0].isIntersecting) {
            loadMoreRecipes();
          }
        },
        { threshold: 0, rootMargin: '1600px 0px' }
      );
      observerRef.current.observe(loadMoreRef.current);
    }
    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
    };
  }, [loadMoreRecipes]);

  function noop() {}

  const isMobile = screenSize.width < 768
  const searchConfig = {
    containerPadding: isMobile ? '12px 16px' : '20px 24px',
    inputPadding: isMobile ? '12px 16px' : '16px 20px',
    borderRadius: isMobile ? '8px' : '12px',
    fontSize: isMobile ? fontSizes.sm : fontSizes.base,
    iconSize: isMobile ? '16px' : '18px',
    iconRight: isMobile ? '12px' : '16px'
  }

  return (
    <>
      <style>{`
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        body { background-color: ${colors.background}; }
      `}</style>
      <main className="sc-categories-page sc-page" style={{ 
        maxWidth: 1080, 
        margin: '0 auto', 
        padding: '24px 16px 100px 16px',
        minHeight: '100vh',
        backgroundColor: colors.background,
        opacity: isRestoring ? 0 : 1,
        transition: 'opacity 0.2s ease-in-out',
      }}>
      {isRestoring && (
        <div style={{ 
          position: 'fixed', 
          top: '50%', 
          left: '50%', 
          transform: 'translate(-50%, -50%)',
          color: colors.textSecondary,
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          fontSize: fontSizes.sm,
          zIndex: 100, // Garante que fique por cima de tudo
        }}>
          <div style={{
            width: '20px',
            height: '20px',
            border: `2px solid ${colors.border}`,
            borderTop: `2px solid ${colors.primary}`,
            borderRadius: '50%',
            animation: 'spin 1s linear infinite'
          }} />
          {t('categories.restoring')}
        </div>
      )}
      {/* Header */}
      <header className="sc-categories-hero" style={{ 
        padding: '32px 24px', 
        background: `linear-gradient(135deg, ${colors.surface} 0%, ${colors.accent}05 100%)`,
        borderRadius: '16px',
        marginBottom: '24px',
        border: `1px solid ${colors.border}`,
        position: 'relative',
        overflow: 'hidden'
      }}>
        <div style={{ position: 'absolute', top: '-30px', right: '-30px', width: '80px', height: '80px', background: `radial-gradient(circle, ${colors.primary}10 0%, transparent 70%)`, borderRadius: '50%', opacity: 0.6 }} />
        <div style={{ position: 'absolute', bottom: '-20px', left: '-20px', width: '60px', height: '60px', background: `radial-gradient(circle, ${colors.secondary}10 0%, transparent 70%)`, borderRadius: '50%', opacity: 0.4 }} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ width: '40px', height: '3px', background: `linear-gradient(90deg, ${colors.primary} 0%, ${colors.primary}40 100%)`, borderRadius: '2px', marginBottom: '16px' }} />
          <span className="sc-categories-kicker"><UtensilsCrossed size={14} /> {t('categories.kicker')}</span>
          <h1 className="sc-display" style={{ margin: '10px 0 8px 0', color: '#FFFFFF', fontSize: fontSizes['3xl'], fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.1 }}>
            {t('categories.title')}
          </h1>
          <p style={{ color: 'rgba(255,255,255,.72)', fontSize: fontSizes.lg, margin: 0, fontWeight: 500, lineHeight: 1.5, maxWidth: '560px' }}>
            {t('categories.subtitle')}
          </p>
        </div>
      </header>

      {/* Barra de Pesquisa */}
      <div className="sc-search-panel sc-panel" style={{ padding: searchConfig.containerPadding, background: colors.surface, borderRadius: '16px', marginBottom: '20px', border: `1px solid ${colors.border}`, boxShadow: `0 2px 8px ${colors.border}20`, width: '100%', boxSizing: 'border-box' }}>
        <div style={{ position: 'relative', width: '100%' }}>
          <input 
            value={filters.q} 
            onChange={(e) => handleSearchChange(e.target.value)} 
            placeholder={isMobile ? t('categories.searchPlaceholderMobile') : t('categories.searchPlaceholderFull')}
            style={{ 
              width: '100%',
              minWidth: isMobile ? '150px' : '200px',
              padding: searchConfig.inputPadding, 
              border: `2px solid ${colors.border}`, 
              borderRadius: searchConfig.borderRadius,
              background: colors.background,
              color: colors.text,
              fontSize: searchConfig.fontSize,
              fontWeight: 500,
              outline: 'none',
              transition: 'all 0.2s ease',
              boxShadow: `0 2px 4px ${colors.border}10`,
              boxSizing: 'border-box'
            }}
            onFocus={(e) => { e.target.style.borderColor = colors.primary; e.target.style.boxShadow = `0 4px 12px ${colors.primary}20`; }}
            onBlur={(e) => { e.target.style.borderColor = colors.border; e.target.style.boxShadow = `0 2px 4px ${colors.border}10`; }}
          />
          <div style={{ position: 'absolute', right: searchConfig.iconRight, top: '50%', transform: 'translateY(-50%)', color: colors.primary, fontSize: searchConfig.iconSize, pointerEvents: 'none', display: 'grid' }}>
            <Search size={isMobile ? 18 : 20} />
          </div>
        </div>
      </div>

      {/* Filtros */}
      <section className="sc-filter-panel sc-panel" style={{ padding: '24px', background: colors.surface, borderRadius: '16px', marginBottom: '24px', border: `1px solid ${colors.border}`, boxShadow: `0 2px 8px ${colors.border}20` }}>
        <div className="sc-filter-title"><SlidersHorizontal size={18} /><span>{t('categories.filterSectionTitle')}</span></div>
        {/* Tipo de Refeição */}
        <div style={{ marginBottom: '24px' }}>
          <h3 className="sc-filter-label"><Sunrise size={16} /> {t('categories.mealTypeLabel')}</h3>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {MEALS.map(c => (
              <button className="sc-chip" aria-pressed={filters.category === c} key={c} onClick={() => handleFilterChange('category', c === filters.category ? '' : c)} style={{ fontSize: fontSizes.sm }}>
                {MEAL_ICONS[c]} {t(`categories.meals.${MEAL_LABEL_KEYS[c]}`)}
              </button>
            ))}
          </div>
        </div>
        {/* Tempo de Preparo */}
        <div style={{ marginBottom: '24px' }}>
          <h3 className="sc-filter-label"><Clock3 size={16} /> {t('categories.prepTimeLabel')}</h3>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {TIME_OPTIONS.map(opt => (
              <button className="sc-chip" aria-pressed={filters.time === opt} key={opt} onClick={() => handleFilterChange('time', opt)} style={{ fontSize: fontSizes.sm }}>
                {opt === 'any' ? t('categories.timeAny') : opt === '<=15' ? t('categories.timeUpTo15') : opt === '15-30' ? t('categories.time15to30') : opt === '30-60' ? t('categories.time30to60') : t('categories.timeOver60')}
              </button>
            ))}
          </div>
        </div>
        {/* Dificuldade */}
        <div style={{ marginBottom: '24px' }}>
          <h3 className="sc-filter-label"><Gauge size={16} /> {t('categories.difficultyLabel')}</h3>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {DIFFICULTY_OPTIONS.map(d => (
              <button className="sc-chip" aria-pressed={filters.difficulty === d} key={d} onClick={() => handleFilterChange('difficulty', d)} style={{ fontSize: fontSizes.sm }}>
                {d === 'any' ? t('categories.difficultyAny') : t(`categories.difficulties.${DIFFICULTY_LABEL_KEYS[d]}`)}
              </button>
            ))}
          </div>
        </div>
        {/* Tipo de Dieta */}
        <div style={{ marginBottom: '24px' }}>
          <h3 className="sc-filter-label"><Leaf size={16} /> {t('categories.dietStyleLabel')}</h3>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {DIET_OPTIONS.map(d => (
              <button className="sc-chip" aria-pressed={filters.diet === d} key={d} onClick={() => handleFilterChange('diet', d)} style={{ fontSize: fontSizes.sm }}>
                {d === 'all' ? t('categories.dietAll') : t(`categories.diets.${DIET_LABEL_KEYS[d]}`)}
              </button>
            ))}
          </div>
        </div>
        {/* Origem */}
        <div>
          <h3 className="sc-filter-label"><MapPin size={16} /> {t('categories.originLabel')}</h3>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {CUISINE_OPTIONS.map(c => (
              <button className="sc-chip" aria-pressed={filters.cuisine === c} key={c} onClick={() => handleFilterChange('cuisine', c)} style={{ fontSize: fontSizes.sm }}>
                {t(`categories.cuisines.${CUISINE_LABEL_KEYS[c]}`)}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Seção de Receitas */}
      <section className="sc-results-panel sc-panel" style={{ padding: '24px', background: colors.surface, borderRadius: '16px', marginBottom: '24px', border: `1px solid ${colors.border}`, boxShadow: `0 2px 8px ${colors.border}20` }}>
        {/* Sem contador de resultados: com o acervo ainda crescendo, um filtro
            específico mostrando "3 receitas" passa a impressão de acervo pequeno. */}
        {!isLoading && <div className="sc-results-heading"><small>{t('categories.resultsHint')}</small></div>}
        {isLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '40px', color: colors.textSecondary, fontSize: fontSizes.sm }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ width: '20px', height: '20px', border: `2px solid ${colors.border}`, borderTop: `2px solid ${colors.primary}`, borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
              {t('categories.loadingRecipes')}
            </div>
          </div>
        ) : (
          <>
            <RecipeCatalog
              data={displayedRecipes} // Renderiza apenas as receitas exibidas
              filters={filters}
              onSelect={noop}
              userTaken={new Set()}
              onOpenDetails={handleOpenDetails}
              showSelect={false}
              hasMore={hasMore}
              isLoadingMore={isLoadingMore}
              totalFilteredCount={filteredRecipes.length}
            />
            {hasMore && (
              <div ref={loadMoreRef} style={{ 
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                marginTop: 16,
                padding: '20px',
                color: colors.textSecondary,
                fontSize: fontSizes.sm
              }}>
                {/* Mensagem de carregamento removida - já exibida no RecipeCatalog */}
              </div>
            )}
          </>
        )}
      </section>
      
      <BottomNav />
      </main>
    </>
  )
}
