import { supabase } from '@/integrations/supabase'
import type { Recipe } from '@/types/supabase'
import type { RecipeCollection } from '@/types/entities'
import { RECIPE_CARD_COLUMNS, currentRecipeMarket } from '@/services/menuService'
import { localizeRecipeList } from '@/services/recipeLocalization'
import i18n from '@/i18n'
import { fetchCached, peekCache, setCache } from '@/lib/queryCache'
import { collectionCoverImageProps, preloadImage } from '@/lib/recipeImage'

const COLLECTION_COLUMNS =
  'id,slug,name,headline,bio,avatar_url,cover_url,instagram_handle,instagram_url,accent_color,markets'

const COLLECTION_COPY_ES: Record<string, Pick<RecipeCollection, 'headline' | 'bio'>> = {
  'maria-camila': {
    headline: 'Nutrición, entrenamiento y comida de verdad',
    bio: 'Corredora que ama cocinar. Recetas prácticas para comer bien y entrenar mejor, desde el desayuno hasta la cena, con ingredientes de verdad.',
  },
}

function localizeCollection(collection: RecipeCollection): RecipeCollection {
  if (!(i18n.language || '').toLowerCase().startsWith('es')) return collection
  return { ...collection, ...COLLECTION_COPY_ES[collection.slug] }
}

/** Coleção pelo slug, só se ela valer para o mercado atual. */
export async function getCollectionBySlug(slug: string): Promise<RecipeCollection | null> {
  const { data, error } = await supabase
    .from('recipe_collections')
    .select(COLLECTION_COLUMNS)
    .eq('slug', slug)
    .contains('markets', [currentRecipeMarket()])
    .maybeSingle()
  // Erro de rede sobe (o cache mantém o que já tinha); "não existe" é null.
  if (error) throw error
  if (!data) return null
  return localizeCollection(data as unknown as RecipeCollection)
}

/** Receitas da coleção, com a URL do vídeo para o filtro "com vídeo". */
export async function loadCollectionRecipes(collectionId: string): Promise<Recipe[]> {
  const { data, error } = await supabase
    .from('recipes')
    .select(RECIPE_CARD_COLUMNS)
    .eq('collection_id', collectionId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return localizeRecipeList((data || []) as unknown as Recipe[], i18n.language)
}

export interface FeaturedCollection {
  collection: RecipeCollection
  total: number
  withVideo: number
  preview: Recipe[]
}

/**
 * Coleções do mercado atual para o destaque da Home, com contagem e prévia.
 * As contagens vêm do banco (count exato, sem trazer linhas) e a prévia são só
 * 3 receitas — antes a Home baixava a coleção inteira só para contar.
 */
export async function loadFeaturedCollections(): Promise<FeaturedCollection[]> {
  const { data, error } = await supabase
    .from('recipe_collections')
    .select(`${COLLECTION_COLUMNS},preview_recipe_ids`)
    .contains('markets', [currentRecipeMarket()])
    .order('sort_order')
  if (error) throw error
  if (!data?.length) return []

  const result = await Promise.all((data as unknown as RecipeCollection[]).map(async (rawCollection) => {
    const collection = localizeCollection(rawCollection)
    const base = () => supabase.from('recipes').select('id', { count: 'exact', head: true }).eq('collection_id', collection.id)
    // Miniaturas escolhidas a dedo (preview_recipe_ids, na ordem da tela);
    // sem escolha, as 3 mais recentes com imagem.
    const curated = rawCollection.preview_recipe_ids?.filter(Boolean) ?? []
    const previewQuery = supabase.from('recipes').select('id,image_url')
      .eq('collection_id', collection.id)
      .not('image_url', 'is', null)
    const [total, withVideo, preview] = await Promise.all([
      base(),
      base().not('video_url', 'is', null),
      curated.length
        ? previewQuery.in('id', curated)
        : previewQuery.order('created_at', { ascending: false }).limit(3),
    ])
    const previewRows = (preview.data || []) as unknown as Recipe[]
    if (curated.length) previewRows.sort((a, b) => curated.indexOf(a.id) - curated.indexOf(b.id))
    return {
      collection,
      total: total.count ?? 0,
      withVideo: withVideo.count ?? 0,
      preview: previewRows,
    }
  }))
  return result.filter((c) => c.total > 0)
}

// ---------- Página da coleção: abertura instantânea ----------

const COLLECTION_CACHE = { persist: true, maxAge: 5 * 60_000 }
export const featuredCollectionsKey = () => `featured-collections:v3:${i18n.language}`
export const collectionMetaKey = (slug: string) => `collection-meta:v1:${i18n.language}:${slug}`
export const collectionRecipesKey = (slug: string) => `collection-recipes:v1:${i18n.language}:${slug}`

/**
 * Receitas da coleção direto pelo slug (join com recipe_collections), para
 * rodar em paralelo com a consulta do cabeçalho: antes a página esperava a
 * coleção chegar para só então pedir as receitas.
 */
export async function loadCollectionRecipesBySlug(slug: string): Promise<Recipe[]> {
  const { data, error } = await supabase
    .from('recipes')
    .select(RECIPE_CARD_COLUMNS.replace('recipe_collections(', 'recipe_collections!inner('))
    .eq('collection.slug', slug)
    .order('created_at', { ascending: false })
  if (error) throw error
  return localizeRecipeList((data || []) as unknown as Recipe[], i18n.language)
}

/**
 * Se a Home já carregou o destaque, o cabeçalho da coleção (nome, bio, capa,
 * Instagram) já está no aparelho: grava como dado da página para ela abrir
 * preenchida, sem esperar a rede.
 */
export function seedCollectionMeta(slug: string) {
  const key = collectionMetaKey(slug)
  if (peekCache(key, true) !== undefined) return
  const featured = peekCache<FeaturedCollection[]>(featuredCollectionsKey(), true)
  const hit = featured?.find((f) => f.collection.slug === slug)
  if (hit) setCache(key, hit.collection, true)
}

/**
 * Chamado pela Home assim que o destaque aparece (e de novo no toque): baixa
 * cabeçalho, receitas e a capa antes da pessoa abrir a coleção.
 */
export function prefetchCollectionPage(slug: string, coverUrl?: string | null) {
  seedCollectionMeta(slug)
  fetchCached(collectionMetaKey(slug), () => getCollectionBySlug(slug), COLLECTION_CACHE).catch(() => {})
  fetchCached(collectionRecipesKey(slug), () => loadCollectionRecipesBySlug(slug), COLLECTION_CACHE).catch(() => {})
  if (coverUrl) {
    const cover = collectionCoverImageProps(coverUrl)
    preloadImage(cover.src, cover.srcSet, cover.sizes)
  }
}

export { COLLECTION_CACHE }
