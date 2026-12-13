import React, { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChevronRight, PlayCircle } from 'lucide-react'
import { featuredCollectionsKey, loadFeaturedCollections, prefetchCollectionPage, type FeaturedCollection } from '@/services/collectionService'
import { prefetchPage } from '@/lib/lazyPage'
import { useMarketPath } from '@/hooks/useMarketPath'
import { useCachedQuery } from '@/lib/queryCache'
import { thumbnailImageProps } from '@/lib/recipeImage'

/**
 * Destaque das coleções de parceiras na Home. Só aparece quando existe
 * uma coleção publicada para o mercado e idioma atuais.
 */
export const CollectionHighlight: React.FC = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const appPath = useMarketPath()
  const { data } = useCachedQuery<FeaturedCollection[]>(
    featuredCollectionsKey(),
    loadFeaturedCollections,
    { persist: true, maxAge: 10 * 60_000 },
  )
  const items = data ?? []

  // Assim que o destaque aparece, adianta a página da coleção (código, dados
  // e capa) em segundo plano: o toque abre a página já preenchida.
  useEffect(() => {
    if (!items.length) return
    const run = () => {
      prefetchPage('collection')
      items.forEach(({ collection }) => prefetchCollectionPage(collection.slug, collection.cover_url))
    }
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
    if (w.requestIdleCallback) w.requestIdleCallback(run, { timeout: 1500 })
    else setTimeout(run, 300)
  }, [items])

  if (!items.length) return null

  return (
    <div className="sc-page sc-collection-highlight">
      {items.map(({ collection, total, withVideo, preview }) => (
        <button
          key={collection.id}
          type="button"
          className="sc-collection-highlight-card"
          onPointerDown={() => prefetchCollectionPage(collection.slug, collection.cover_url)}
          onClick={() => navigate(appPath(`/colecao/${collection.slug}`))}
        >
          <div className="sc-collection-highlight-copy">
            <span className="sc-collection-kicker">{t('home.collectionKicker')}</span>
            <strong className="sc-display">{t('home.collectionTitle', { name: collection.name })}</strong>
            {collection.headline && <span className="sc-collection-highlight-headline">{collection.headline}</span>}
            <span className="sc-collection-highlight-meta">
              <span>{total > 50 ? t('collection.recipesCountOver', { count: Math.floor((total - 1) / 50) * 50 }) : t('collection.recipesCount', { count: total })}</span>
              {withVideo > 0 && (
                <>
                  <span className="sc-collection-highlight-sep" aria-hidden="true">·</span>
                  <span className="sc-collection-highlight-video"><PlayCircle size={14} /> {t('collection.withVideoStat')}</span>
                </>
              )}
            </span>
            <span className="sc-collection-highlight-cta">{t('home.collectionCta')} <ChevronRight size={16} /></span>
          </div>
          <div className="sc-collection-highlight-thumbs" aria-hidden="true">
            {/* As 3 melhores fotos da coleção (preview_recipe_ids); a do meio fica em destaque. */}
            {preview.slice(0, 3).map((r) => <img key={r.id} {...thumbnailImageProps(r.image_url, '230px')} alt="" loading="lazy" decoding="async" />)}
          </div>
        </button>
      ))}
    </div>
  )
}
