import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { FileText, ChevronRight, CalendarDays, Search, Sparkles } from 'lucide-react'
import { supabase } from '@/integrations/supabase'
import type { Recipe } from '@/types/supabase'
import { getUserProfile, type UserProfileRow } from '@/services/userService'
import { getUserSettings, addRecipeViewPoint, addSavedRecipePoint, updateSavedRecipeCount, registerDailyAccessServer } from '@/services/gamificationService'
import { getSavedRecipeIds, setSavedRecipeIds, loadRecipeById, RECIPE_CARD_COLUMNS, recipeMarketFilter } from '@/services/menuService'
import { localizeRecipeList } from '@/services/recipeLocalization'
import { BottomNav } from '@/components/BottomNav'
import { Logo } from '@/components/Logo'
import { RecipeModal } from '@/components/RecipeModal'
import { RecipeCard } from '@/components/RecipeCard'
import { SectionHeader } from '@/components/SectionHeader'
import { CollectionHighlight } from '@/components/CollectionHighlight'
import { SeasonalIcon, QuickIcon, PersonalizedIcon } from '@/components/SectionIcons'
import { useAppPreferences } from '../contexts/AppPreferencesContext'
import { appToast as toast } from '@/lib/appToast'
import { toastStyles } from '@/lib/toastStyles'
import { announceLevelUp } from '@/lib/levelUpCelebration'
import { useMarketPath } from '@/hooks/useMarketPath'
import { fetchCached, peekCache } from '@/lib/queryCache'

// As seções da Home abrem com a última lista guardada no aparelho e são
// revalidadas em segundo plano depois de 5 min.
const HOME_CACHE = { persist: true, maxAge: 5 * 60_000 }

/** Mostra o que já está em cache na hora e troca pelo dado novo quando chegar. */
async function loadSection(key: string, fetcher: () => Promise<Recipe[]>, apply: (list: Recipe[]) => void) {
  const hit = peekCache<Recipe[]>(key, true)
  if (hit) apply(hit)
  apply(await fetchCached(key, fetcher, HOME_CACHE))
}

const SkeletonCard: React.FC = () => {
  const { colors } = useAppPreferences()
  
  return (
    <div style={{ 
      minWidth: '280px',
      width: '280px',
      border: `1px solid ${colors.border}`, 
      borderRadius: '16px', 
      overflow: 'hidden', 
      background: colors.surface,
      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)'
    }}>
      <div style={{ 
        height: '160px', 
        background: `linear-gradient(90deg, ${colors.accent} 25%, ${colors.accent}40 50%, ${colors.accent} 75%)`,
        backgroundSize: '200% 100%',
        animation: 'shimmer 2s infinite'
      }} />
      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ 
          height: '20px', 
          background: `linear-gradient(90deg, ${colors.accent} 25%, ${colors.accent}40 50%, ${colors.accent} 75%)`,
          backgroundSize: '200% 100%',
          borderRadius: '8px',
          animation: 'shimmer 2s infinite'
        }} />
        <div style={{ 
          height: '14px', 
          background: `linear-gradient(90deg, ${colors.accent} 25%, ${colors.accent}40 50%, ${colors.accent} 75%)`,
          backgroundSize: '200% 100%',
          borderRadius: '6px',
          width: '70%',
          animation: 'shimmer 2s infinite'
        }} />
        <div style={{ 
          height: '12px', 
          background: `linear-gradient(90deg, ${colors.accent} 25%, ${colors.accent}40 50%, ${colors.accent} 75%)`,
          backgroundSize: '200% 100%',
          borderRadius: '6px',
          width: '40%',
          animation: 'shimmer 2s infinite'
        }} />
      </div>
      
      <style>
        {`
          @keyframes shimmer {
            0% { background-position: -200% 0; }
            100% { background-position: 200% 0; }
          }
        `}
      </style>
    </div>
  )
}

const RecipeSection: React.FC<{
  title: string
  subtitle: string
  recipes: Recipe[]
  loading: boolean
  onRecipeClick: (recipe: Recipe) => void
  icon: React.ReactNode
}> = ({ title, subtitle, recipes, loading, onRecipeClick, icon }) => {
  return (
    <section className="sc-home-section" style={{ marginBottom: '54px' }}>
      <SectionHeader 
        title={title}
        subtitle={subtitle}
        icon={icon}
      />
      
      <div className="sc-recipe-grid" style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
        gap: '20px',
        paddingLeft: '24px',
        paddingRight: '24px',
        paddingBottom: '12px'
      }}>
        {loading ? (
          Array.from({ length: 4 }).map((_, index) => (
            <SkeletonCard key={index} />
          ))
        ) : (
          recipes.map((recipe, index) => (
            <RecipeCard 
              key={recipe.id} 
              recipe={recipe} 
              priority={index < 2}
              onClick={() => onRecipeClick(recipe)}
            />
          ))
        )}
      </div>
    </section>
  )
}

export const HomePage: React.FC = () => {
  const { colors, fontSizes } = useAppPreferences()
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const appPath = useMarketPath()
  const [profile, setProfile] = useState<UserProfileRow | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [seasonalRecipes, setSeasonalRecipes] = useState<Recipe[]>([])
  const [quickRecipes, setQuickRecipes] = useState<Recipe[]>([])
  const [personalizedRecipes, setPersonalizedRecipes] = useState<Recipe[]>([])
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set())
  const [modalRecipe, setModalRecipe] = useState<Recipe | null>(null)
  const [loading, setLoading] = useState({
    seasonal: true,
    quick: true,
    personalized: true
  })
  // A página não espera mais todas as consultas: cada seção tem o próprio
  // esqueleto (ou já abre com o cache), então o conteúdo aparece na hora.
  const [isLoading, setIsLoading] = useState(false)
  const [isInitialized, setIsInitialized] = useState(false)

  // Carregar dados de forma otimizada
  useEffect(() => {
    const loadData = async () => {
      try {
        await Promise.all([
          loadUserData(),
          loadSeasonalRecipes(),
          loadQuickRecipes(),
          loadPersonalizedRecipes()
        ])
        setIsInitialized(true)
      } catch (error) {
        console.error('Erro ao carregar dados da página inicial:', error)
      } finally {
        setIsLoading(false)
      }
    }

    loadData()
  }, [])

  // Delay para renderização suave
  useEffect(() => {
    if (isInitialized && userId) {
      const timer = setTimeout(() => {
        setIsLoading(false)
      }, 200)
      return () => clearTimeout(timer)
    }
  }, [isInitialized, userId])

  // Registrar acesso diário quando o usuário for identificado
  useEffect(() => {
    if (userId) {
      console.log('🚀 [HomePage] Usuário identificado, registrando acesso diário...');
      registerDailyAccessServer()
        .then(result => {
          if (result?.leveledUp && typeof result.total_points === 'number') announceLevelUp(result.total_points)
        })
        .catch(error => {
          console.error('💥 [HomePage] Falha ao registrar acesso diário:', error.message);
        });
    }
  }, [userId]); // Executa sempre que o userId mudar (de null para um valor)

  const loadUserData = async () => {
    const { data } = await supabase.auth.getSession()
    const uid = data.session?.user?.id
    setUserId(uid || null)
    if (uid) {
      const profileKey = `profile:${uid}`
      const cachedProfile = peekCache<UserProfileRow | null>(profileKey, true)
      if (cachedProfile) setProfile(cachedProfile)
      const [userProfile, saved] = await Promise.all([
        fetchCached(profileKey, () => getUserProfile(uid), { persist: true, maxAge: 0 }),
        getSavedRecipeIds(uid),
      ])
      setProfile(userProfile)
      setSavedIds(new Set(saved))
    }
  }

  const getCurrentSeason = () => {
    const month = new Date().getMonth() + 1 // 1-12
    
    if (month >= 12 || month <= 2) return 'verão'
    if (month >= 3 && month <= 5) return 'outono'
    if (month >= 6 && month <= 8) return 'inverno'
    if (month >= 9 && month <= 11) return 'primavera'
    
    return 'verão'
  }

  const getSeasonalKeywords = (season: string) => {
    const keywords = {
      verão: ['salada', 'morango', 'manga', 'melancia', 'sorvete', 'gelado', 'fresco'],
      outono: ['abóbora', 'castanha', 'maçã', 'pêra', 'canela'],
      inverno: ['sopa', 'caldo', 'ensopado', 'chocolate', 'quente', 'mingau'],
      primavera: ['aspargo', 'ervilha', 'brócolis', 'couve-flor', 'leve']
    }
    return keywords[season as keyof typeof keywords] || keywords.verão
  }

  const loadSeasonalRecipes = async () => {
    try {
      const season = getCurrentSeason()
      const keywords = getSeasonalKeywords(season)
      
      // Busca receitas que contenham palavras-chave sazonais no título ou ingredientes
      await loadSection(`home:seasonal:${i18n.language}:${season}`, async () => {
        const { data, error } = await supabase
          .from('recipes')
          .select(RECIPE_CARD_COLUMNS)
          .or(recipeMarketFilter())
          .or(keywords.map(keyword => `title.ilike.%${keyword}%`).join(','))
          .limit(6)
        if (error) throw error
        return localizeRecipeList((data || []) as unknown as Recipe[], i18n.language)
      }, (list) => {
        setSeasonalRecipes(list)
        setLoading(prev => ({ ...prev, seasonal: false }))
      })
    } catch (error) {
      console.error('Erro ao carregar receitas sazonais:', error)
    } finally {
      setLoading(prev => ({ ...prev, seasonal: false }))
    }
  }

  const loadQuickRecipes = async () => {
    try {
      // Busca receitas com tempo <= 30 minutos
      await loadSection(`home:quick:${i18n.language}`, async () => {
        const { data, error } = await supabase
          .from('recipes')
          .select(RECIPE_CARD_COLUMNS)
          .or(recipeMarketFilter())
          .lte('time', 30)
          .order('rating', { ascending: false })
          .limit(6)
        if (error) throw error
        return localizeRecipeList((data || []) as unknown as Recipe[], i18n.language)
      }, (list) => {
        setQuickRecipes(list)
        setLoading(prev => ({ ...prev, quick: false }))
      })
    } catch (error) {
      console.error('Erro ao carregar receitas rápidas:', error)
    } finally {
      setLoading(prev => ({ ...prev, quick: false }))
    }
  }

  const loadPersonalizedRecipes = async () => {
    try {
      const { data } = await supabase.auth.getSession()
      const uid = data.session?.user?.id
      
      if (!uid) {
        setPersonalizedRecipes([])
        setLoading(prev => ({ ...prev, personalized: false }))
        return
      }

      await loadSection(`home:personalized:${i18n.language}:${uid}`, () => fetchPersonalizedRecipes(uid), (list) => {
        setPersonalizedRecipes(list)
        setLoading(prev => ({ ...prev, personalized: false }))
      })
    } catch (error) {
      console.error('Erro ao carregar receitas personalizadas:', error)
    } finally {
      setLoading(prev => ({ ...prev, personalized: false }))
    }
  }

  const fetchPersonalizedRecipes = async (uid: string): Promise<Recipe[]> => {
      // Busca as configurações do usuário para obter receitas salvas
      const userSettings = await getUserSettings(uid)
      const savedRecipeIds = userSettings?.saved_recipes || []
      
      if (savedRecipeIds.length === 0) {
        // Se não há receitas salvas, mostra receitas populares
        const { data: popularRecipes, error } = await supabase
          .from('recipes')
          .select(RECIPE_CARD_COLUMNS)
          .or(recipeMarketFilter())
          .order('rating', { ascending: false })
          .limit(6)
        
        if (error) throw error
        return localizeRecipeList((popularRecipes || []) as unknown as Recipe[], i18n.language)
      }
      // Busca receitas salvas para analisar padrões
      const { data: savedRecipes, error: savedError } = await supabase
        .from('recipes')
        .select(`${RECIPE_CARD_COLUMNS},tags`)
        .in('id', savedRecipeIds.slice(0, 10)) // Pega até 10 receitas salvas para análise

      if (savedError) throw savedError

      // Extrai tags mais comuns das receitas salvas
      const allTags: string[] = []
      const mealTypes: string[] = []

      // As colunas reais são `tags` e `category` — o código anterior lia
      // `dietary_tags`/`meal_type`, que não existem no schema, então a
      // personalização nunca chegava a acontecer.
      savedRecipes?.forEach(recipe => {
        if (Array.isArray(recipe.tags)) {
          allTags.push(...recipe.tags)
        }
        if (recipe.category) {
          mealTypes.push(recipe.category)
        }
      })

      // Encontra as tags mais comuns
      const tagCounts = allTags.reduce((acc, tag) => {
        acc[tag] = (acc[tag] || 0) + 1
        return acc
      }, {} as Record<string, number>)

      const popularTags = Object.entries(tagCounts)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 3)
        .map(([tag]) => tag)

      // Busca receitas similares que o usuário ainda não salvou
      let query = supabase
        .from('recipes')
        .select(RECIPE_CARD_COLUMNS)
        .or(recipeMarketFilter())
        .not('id', 'in', `(${savedRecipeIds.join(',')})`)

      if (popularTags.length > 0) {
        query = query.or(popularTags.map(tag => `tags.cs.{${tag}}`).join(','))
      }

      const { data: recommendedRecipes, error: recError } = await query
        .order('rating', { ascending: false })
        .limit(6)

      if (recError) throw recError
      return localizeRecipeList((recommendedRecipes || []) as unknown as Recipe[], i18n.language)
  }

  const handleRecipeClick = async (recipe: Recipe) => {
    setModalRecipe(recipe)
    // A listagem não traz instructions/tips/structured_ingredients: completa sob demanda.
    loadRecipeById(recipe.id)
      .then(full => { if (full) setModalRecipe(prev => (prev && prev.id === full.id ? full : prev)) })
      .catch(err => console.error('Erro ao carregar receita completa:', err))
    // Pontos por visualizar receita
    if (userId) {
      try {
        const res = await addRecipeViewPoint(userId)
        if (res?.leveledUp) {
          announceLevelUp(res.total_points)
        }
      } catch (error) {
        console.error('Erro ao adicionar pontos:', error)
      }
    }
  }

  const handleSaveRecipe = async (recipeId: string) => {
    if (!userId) return
    
    try {
      const next = new Set(savedIds)
      if (next.has(recipeId)) {
        next.delete(recipeId)
      } else {
        next.add(recipeId)
      }
      setSavedIds(new Set(next))
      await setSavedRecipeIds(userId, Array.from(next))
      
      // Confirma a persistência
      const confirmIds = await getSavedRecipeIds(userId)
      setSavedIds(new Set(confirmIds))
      
      const saved = confirmIds.includes(recipeId)
      if (saved) {
        const res = await addSavedRecipePoint(userId, confirmIds.length)
        if (res?.leveledUp) {
          announceLevelUp(res.total_points)
        } else {
          toast.success(t('home.recipeAdded'), {
            style: toastStyles.success
          })
        }
              } else {
          await updateSavedRecipeCount(userId, confirmIds.length)
          toast.info(t('home.recipeRemoved'), {
            style: toastStyles.success
          })
        }
    } catch {
      // Reverte a mudança otimista em caso de erro
      const refresh = await getSavedRecipeIds(userId)
      setSavedIds(new Set(refresh))
      toast.error(t('home.saveError'), {
        style: toastStyles.error
      })
    }
  }

  const registeredName = (profile?.display_name || profile?.full_name || '').trim()
  // O título "Chef" pertence à experiência do app; removemos um eventual
  // prefixo já digitado no cadastro para nunca exibir "Chef Chef Maria".
  const chefName = registeredName.replace(/^chef\s+/i, '').trim()

  return (
    <>
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
      <main className="sc-home-page" style={{
        minHeight: '100vh',
        backgroundColor: colors.background,
        color: colors.text,
        paddingBottom: '88px',
        fontFamily: 'Nunito, system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, "Helvetica Neue", sans-serif',
        opacity: isLoading ? 0 : 1,
        transition: 'opacity 0.15s ease-in'
      }}>
        {isLoading ? (
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            minHeight: '100vh',
            flexDirection: 'column',
            gap: '16px',
            color: colors.textSecondary,
            fontSize: fontSizes.lg
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px'
            }}>
              <div style={{
                width: '24px',
                height: '24px',
                border: `3px solid ${colors.border}`,
                borderTop: `3px solid ${colors.primary}`,
                borderRadius: '50%',
                animation: 'spin 1s linear infinite'
              }} />
              {t('home.loadingMenu')}
            </div>
          </div>
        ) : (
          <>
            <header className="sc-home-hero">
              <div className="sc-home-hero-copy">
                <div className="sc-home-brand-row">
                  <Logo size={52} />
                  <span className="sc-home-kicker"><Sparkles size={14} /> {t('home.kicker')}</span>
                </div>
                <h1 className="sc-display" style={{ fontSize: `clamp(${fontSizes['3xl']}, 6vw, 48px)` }}>
                  {t('home.greetingPrefix')}{chefName ? `\u00A0${chefName}` : ''}.<br /><span>{t('home.titleQuestion')}</span>
                </h1>
                <p style={{ fontSize: fontSizes.lg }}>
                  {t('home.subtitle')}
                </p>
                <div className="sc-home-actions">
                  <button type="button" onClick={() => navigate(appPath('/categorias'))}>
                    <Search size={18} /> {t('home.exploreRecipes')}
                  </button>
                  <button type="button" onClick={() => navigate(appPath('/menu'))}>
                    <CalendarDays size={18} /> {t('home.viewMenu')}
                  </button>
                </div>
              </div>
              <div className="sc-home-hero-mark" aria-hidden="true">
                <Logo size={190} />
              </div>
            </header>

      {/* Destaque: leitura da dieta prescrita */}
      <div className="sc-page sc-diet-feature">
        <button
          onClick={() => navigate(appPath('/dieta'))}
          className="sc-diet-feature-button"
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            textAlign: 'left',
            padding: '18px',
            borderRadius: '20px',
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
          }}
        >
          <div style={{
            flexShrink: 0,
            width: '44px',
            height: '44px',
            borderRadius: '15px',
            background: 'rgba(255,255,255,.13)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <FileText size={22} color="#F4C27C" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <strong style={{ display: 'block', fontSize: fontSizes.base, color: '#FFFFFF' }}>
              {t('home.dietFeatureTitle')}
            </strong>
            <span style={{ fontSize: fontSizes.sm, color: 'rgba(255,255,255,.72)', lineHeight: 1.45 }}>
              {t('home.dietFeatureSubtitle')}
            </span>
          </div>
          <ChevronRight size={20} color="#F4C27C" style={{ flexShrink: 0 }} />
        </button>
      </div>

      {/* Coleções de parceiras (ex.: Maria Camila) — só no mercado em que valem */}
      <CollectionHighlight />

      {/* Seções de Receitas */}
      <div style={{ paddingTop: '24px' }}>
        <RecipeSection
          title={t('home.seasonalTitle')}
          subtitle={t('home.seasonalSubtitle')}
          recipes={seasonalRecipes}
          loading={loading.seasonal}
          onRecipeClick={handleRecipeClick}
          icon={<SeasonalIcon />}
        />

        <RecipeSection
          title={t('home.quickTitle')}
          subtitle={t('home.quickSubtitle')}
          recipes={quickRecipes}
          loading={loading.quick}
          onRecipeClick={handleRecipeClick}
          icon={<QuickIcon />}
        />

        <RecipeSection
          title={t('home.personalizedTitle')}
          subtitle={t('home.personalizedSubtitle')}
          recipes={personalizedRecipes}
          loading={loading.personalized}
          onRecipeClick={handleRecipeClick}
          icon={<PersonalizedIcon />}
        />
      </div>

      {/* Modal de Receita */}
      <RecipeModal
        recipe={modalRecipe}
        isOpen={!!modalRecipe}
        onClose={() => setModalRecipe(null)}
        onSave={handleSaveRecipe}
        isSaved={modalRecipe ? savedIds.has(modalRecipe.id) : false}
        userId={userId}
      />

      <BottomNav />
      </>
        )}
      </main>
    </>
  )
}
