import React from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useMarketPath } from '@/hooks/useMarketPath'
import type { RecipeCollectionRef } from '@/types/entities'

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('')

interface CollectionBadgeProps {
  collection: RecipeCollectionRef
  /** Chamado antes de navegar — o modal usa para se fechar. */
  onNavigate?: () => void
}

/** Selo "Receita de Maria Camila" no modal e na página da receita; leva à coleção. */
export const CollectionBadge: React.FC<CollectionBadgeProps> = ({ collection, onNavigate }) => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const appPath = useMarketPath()

  return (
    <button
      type="button"
      className="sc-collection-badge"
      onClick={(e) => {
        e.stopPropagation()
        onNavigate?.()
        navigate(appPath(`/colecao/${collection.slug}`))
      }}
    >
      <span className="sc-collection-avatar" aria-hidden="true">{initials(collection.name)}</span>
      <span>{t('recipePage.byCollection')} <strong>{collection.name}</strong></span>
    </button>
  )
}

/** Versão sobre a foto do card: só rótulo, o clique do card continua abrindo a receita. */
export const CollectionCardLabel: React.FC<{ collection: RecipeCollectionRef }> = ({ collection }) => (
  <span className="recipe-card-collection">
    <span className="sc-collection-avatar" aria-hidden="true">{initials(collection.name)}</span>
    {collection.name}
  </span>
)
