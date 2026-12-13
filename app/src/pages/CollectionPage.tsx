import React, { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, CakeSlice, Instagram, Leaf, Moon, Play, PlayCircle, Sandwich, SlidersHorizontal, Sun, Sunrise, UtensilsCrossed } from 'lucide-react'
import type { Recipe } from '@/types/supabase'
import type { RecipeCollection } from '@/types/entities'
import {
  COLLECTION_CACHE,
  collectionMetaKey,
  collectionRecipesKey,
  getCollectionBySlug,
  loadCollectionRecipesBySlug,
  seedCollectionMeta,
} from '@/services/collectionService'
import { loadRecipeById } from '@/services/menuService'
import { useSavedRecipes } from '@/hooks/useSavedRecipes'
import { useMarketPath } from '@/hooks/useMarketPath'
import { supabase } from '@/integrations/supabase'
import { RecipeCard } from '@/components/RecipeCard'
import { RecipeModal } from '@/components/RecipeModal'
import { useCachedQuery } from '@/lib/queryCache'
import { BottomNav } from '@/components/BottomNav'
import { DIET_LABEL_KEYS, DIET_STYLES, type DietFilter } from '@/lib/dietOptions'
import { collectionCoverImageProps, thumbnailImageProps } from '@/lib/recipeImage'

// Ordem das refeições no dia; a chave é a de categories.meals no i18n.
const MEALS: { values: { pt: string; es: string }; key: string }[] = [
  { values: { pt: 'café da manhã', es: 'desayuno' }, key: 'cafeDaManha' },
  { values: { pt: 'almoço', es: 'almuerzo' }, key: 'almoco' },
  { values: { pt: 'lanche', es: 'merienda' }, key: 'lanche' },
  { values: { pt: 'jantar', es: 'cena' }, key: 'jantar' },
  { values: { pt: 'sobremesa', es: 'postre' }, key: 'sobremesa' },
]
const RECIPE_BATCH_SIZE = 30

// Os mesmos ícones de refeição da página de Categorias.
const MEAL_ICONS: Record<string, React.ReactNode> = {
  cafeDaManha: <Sunrise size={15} />,
  almoco: <Sun size={15} />,
  lanche: <Sandwich size={15} />,
  jantar: <Moon size={15} />,
  sobremesa: <CakeSlice size={15} />,
}

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('')

export const CollectionPage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>()
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const appPath = useMarketPath()
  const { savedRecipeIds, toggleSaved } = useSavedRecipes()

  // Cabeçalho e receitas são consultas separadas e em paralelo. O cabeçalho
  // já vem da Home (seedCollectionMeta) e as receitas costumam ter sido
  // pré-carregadas pelo destaque, então a página abre preenchida; o que
  // estiver guardado aparece na hora e é atualizado por trás.
  seedCollectionMeta(slug)
  const { data: collectionData, loading: loadingMeta } = useCachedQuery<RecipeCollection | null>(
    collectionMetaKey(slug),
    () => getCollectionBySlug(slug),
    COLLECTION_CACHE,
  )
  const { data: recipesData, loading } = useCachedQuery<Recipe[]>(
    collectionRecipesKey(slug),
    () => loadCollectionRecipesBySlug(slug),
    COLLECTION_CACHE,
  )
  const collection = collectionData ?? null
  const recipes = useMemo(() => recipesData ?? [], [recipesData])
  const [meal, setMeal] = useState<string>('all')
  const [onlyVideo, setOnlyVideo] = useState(false)
  const [diet, setDiet] = useState<DietFilter>('all')
  const [visibleCount, setVisibleCount] = useState(RECIPE_BATCH_SIZE)
  const loadMoreRef = useRef<HTMLDivElement>(null)
  const [modalRecipe, setModalRecipe] = useState<Recipe | null>(null)
  const [userId, setUserId] = useState<string | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user?.id ?? null))
  }, [])


  const mealLocale = (i18n.language || '').toLowerCase().startsWith('es') ? 'es' : 'pt'
  const mealsPresentes = useMemo(
    () => MEALS.map((m) => ({ ...m, value: m.values[mealLocale] }))
      .filter((m) => recipes.some((r) => r.category?.toLowerCase() === m.value)),
    [mealLocale, recipes],
  )
  const comVideo = recipes.filter((r) => r.video_url).length
  // Contagem arredondada para baixo ("Mais de 200 receitas"): não precisa
  // mudar a cada receita nova e nunca promete mais do que existe.
  const recipesCountLabel = (count: number) =>
    count > 50
      ? t('collection.recipesCountOver', { count: Math.floor((count - 1) / 50) * 50 })
      : t('collection.recipesCount', { count })
  const heroStyle = collection?.accent_color
    ? ({ '--sc-collection-accent': collection.accent_color } as CSSProperties)
    : undefined

  const filtradas = useMemo(() => recipes.filter((r) => {
    if (meal !== 'all' && r.category?.toLowerCase() !== meal) return false
    if (onlyVideo && !r.video_url) return false
    if (diet !== 'all' && r.diet !== diet) return false
    return true
  }), [recipes, meal, onlyVideo, diet])

  // Só os estilos que existem na coleção (dentro da refeição escolhida):
  // nenhum filtro leva a uma lista vazia. A contagem não aparece na tela, para
  // um filtro específico não passar a impressão de acervo pequeno.
  const dietsPresentes = useMemo(() => {
    const base = recipes.filter((r) => meal === 'all' || r.category?.toLowerCase() === meal)
    return DIET_STYLES
      .map((d) => ({ value: d, count: base.filter((r) => r.diet === d).length }))
      .filter((d) => d.count > 0)
  }, [recipes, meal])

  // Trocou a refeição e o estilo escolhido deixou de existir nela: volta para "Todas".
  useEffect(() => {
    if (diet !== 'all' && !dietsPresentes.some((d) => d.value === diet)) setDiet('all')
  }, [diet, dietsPresentes])
  const visibleRecipes = useMemo(() => filtradas.slice(0, visibleCount), [filtradas, visibleCount])

  useEffect(() => setVisibleCount(RECIPE_BATCH_SIZE), [meal, onlyVideo, diet, recipes])

  useEffect(() => {
    const marker = loadMoreRef.current
    if (!marker || visibleCount >= filtradas.length) return
    if (typeof IntersectionObserver === 'undefined') {
      setVisibleCount(filtradas.length)
      return
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisibleCount((count) => Math.min(count + RECIPE_BATCH_SIZE, filtradas.length))
      }
    }, { rootMargin: '1600px 0px' })
    observer.observe(marker)
    return () => observer.disconnect()
  }, [filtradas.length, visibleCount])

  const abrir = (recipe: Recipe) => {
    setModalRecipe(recipe)
    // A listagem não traz ingredientes/preparo/vídeo completos: completa sob demanda.
    loadRecipeById(recipe.id)
      .then((full) => { if (full) setModalRecipe((prev) => (prev && prev.id === full.id ? full : prev)) })
      .catch((err) => console.error('Erro ao carregar receita completa:', err))
  }

  if (!loadingMeta && !collection) {
    return (
      <main className="sc-collection-page">
        <div className="sc-page sc-collection-empty">
          <UtensilsCrossed size={36} strokeWidth={1.5} />
          <p>{t('collection.notFound')}</p>
          <button type="button" onClick={() => navigate(appPath('/inicio'))}>{t('collection.backHome')}</button>
        </div>
        <BottomNav />
      </main>
    )
  }

  return (
    <main className="sc-collection-page">
      <div className="sc-page">
        <button type="button" className="sc-collection-back" onClick={() => navigate(-1)} aria-label={t('recipePage.backAria')}>
          <ArrowLeft size={18} /> {t('collection.back')}
        </button>

        <header className={`sc-collection-hero${collection?.cover_url ? ' sc-collection-hero--with-cover' : ''}`} style={heroStyle}>
          <div className="sc-collection-hero-copy">
            {!collection && (
              <div className="sc-collection-hero-skeleton" aria-hidden="true">
                <span className="sc-skel is-dark" style={{ width: 110, height: 12 }} />
                <span className="sc-skel is-dark" style={{ width: '70%', height: 40 }} />
                <span className="sc-skel is-dark" style={{ width: '55%', height: 14 }} />
                <span className="sc-skel is-dark" style={{ width: '90%', height: 14 }} />
              </div>
            )}
            <span className="sc-collection-kicker">{t('collection.kicker')}</span>
            <h1 className="sc-display">{collection?.name}</h1>
            {collection?.headline && <p className="sc-collection-headline">{collection.headline}</p>}
            {collection?.bio && <p className="sc-collection-bio">{collection.bio}</p>}
            <div className="sc-collection-stats">
              <span><UtensilsCrossed size={15} /> {recipesCountLabel(recipes.length)}</span>
              {comVideo > 0 && <span><PlayCircle size={15} /> {t('collection.withVideoStat')}</span>}
              {collection?.instagram_url && (
                <a href={collection.instagram_url} target="_blank" rel="noopener noreferrer">
                  <Instagram size={15} /> @{collection.instagram_handle}
                </a>
              )}
            </div>
          </div>
          {collection?.cover_url ? (
            <div className="sc-collection-hero-visual">
              <img
                {...collectionCoverImageProps(collection.cover_url)}
                alt={t('collection.coverAlt', { name: collection.name })}
                width={1600}
                height={800}
                decoding="async"
                fetchPriority="high"
              />
              {collection.slug === 'maria-camila' && (
                <span className="sc-collection-hero-caption">{t('collection.photoCaption')}</span>
              )}
            </div>
          ) : collection?.avatar_url ? (
            <img className="sc-collection-hero-avatar" {...thumbnailImageProps(collection.avatar_url, '116px')} alt={collection.name} decoding="async" />
          ) : (
            <span className="sc-collection-hero-avatar" aria-hidden="true">{collection ? initials(collection.name) : ''}</span>
          )}
        </header>

        <div className="sc-collection-content-head">
          <div>
            <span>{t('collection.recipesKicker')}</span>
            <h2 className="sc-display">{t('collection.recipesTitle', { name: collection?.name })}</h2>
          </div>
        </div>

        {/* Mesmo painel da página de Categorias ("Ajuste sua descoberta"): mesmas
            classes, ícones e chips quebrando linha, sem rolagem lateral. */}
        <section className="sc-filter-panel sc-panel sc-collection-filter-panel" aria-label={t('collection.filtersAria')}>
          <div className="sc-filter-title"><SlidersHorizontal size={18} /><span>{t('categories.filterSectionTitle')}</span></div>

          <div className="sc-collection-filter-block">
            <h3 className="sc-filter-label"><Sunrise size={16} /> {t('categories.mealTypeLabel')}</h3>
            <div className="sc-chip-row">
              {mealsPresentes.map((m) => (
                <button key={m.value} type="button" className="sc-chip" aria-pressed={meal === m.value} onClick={() => setMeal(meal === m.value ? 'all' : m.value)}>
                  {MEAL_ICONS[m.key]} {t(`categories.meals.${m.key}`)}
                </button>
              ))}
            </div>
          </div>

          {dietsPresentes.length > 1 && (
            <div className="sc-collection-filter-block">
              <h3 className="sc-filter-label"><Leaf size={16} /> {t('categories.dietStyleLabel')}</h3>
              <div className="sc-chip-row">
                <button type="button" className="sc-chip" aria-pressed={diet === 'all'} onClick={() => setDiet('all')}>
                  {t('categories.dietAll')}
                </button>
                {dietsPresentes.map((d) => (
                  <button key={d.value} type="button" className="sc-chip" aria-pressed={diet === d.value} onClick={() => setDiet(d.value)}>
                    {t(`categories.diets.${DIET_LABEL_KEYS[d.value]}`)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {comVideo > 0 && (
            <div className="sc-collection-filter-block">
              <h3 className="sc-filter-label"><PlayCircle size={16} /> {t('collection.videoFilterLabel')}</h3>
              <div className="sc-chip-row">
                <button type="button" className="sc-chip" aria-pressed={!onlyVideo} onClick={() => setOnlyVideo(false)}>
                  {t('collection.all')}
                </button>
                <button type="button" className="sc-chip" aria-pressed={onlyVideo} onClick={() => setOnlyVideo(true)}>
                  <Play size={13} fill="currentColor" /> {t('collection.withVideo')}
                </button>
              </div>
            </div>
          )}
        </section>

        {comVideo > 0 && (
          <p className="sc-collection-video-note">
            <span className="recipe-card-video" aria-hidden="true"><Play size={10} fill="currentColor" />{t('recipeCard.video')}</span>
            {t('collection.videoNote', { name: collection?.name })}
          </p>
        )}

        {loading ? (
          <div className="sc-collection-grid" aria-busy="true" aria-label={t('categories.loadingRecipes')}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="sc-card-skeleton" aria-hidden="true">
                <span className="sc-skel sc-card-skeleton-media" />
                <span className="sc-skel sc-card-skeleton-line" />
                <span className="sc-skel sc-card-skeleton-line is-short" />
              </div>
            ))}
          </div>
        ) : filtradas.length === 0 ? (
          <p className="sc-collection-loading">{t('collection.empty')}</p>
        ) : (
          <div className="sc-collection-grid">
            {visibleRecipes.map((r, i) => <RecipeCard key={r.id} recipe={r} priority={i < 4} onClick={() => abrir(r)} />)}
          </div>
        )}

        {visibleCount < filtradas.length && <div ref={loadMoreRef} aria-hidden="true" style={{ height: 1 }} />}

        {collection && <p className="sc-collection-disclosure">{t('collection.partnership', { name: collection.name })}</p>}
      </div>

      <RecipeModal
        recipe={modalRecipe}
        isOpen={!!modalRecipe}
        onClose={() => setModalRecipe(null)}
        onSave={() => { if (modalRecipe) toggleSaved(modalRecipe) }}
        isSaved={modalRecipe ? savedRecipeIds.has(modalRecipe.id) : false}
        userId={userId}
      />
      <BottomNav />
    </main>
  )
}
