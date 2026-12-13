import React, { memo, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { Recipe } from '@/types/supabase';
import { Clock3, Flame, Gauge, RefreshCw, Check, Star, UtensilsCrossed, Play } from 'lucide-react';
import { DietTag } from './DietTag';
import { CollectionCardLabel } from './CollectionBadge';
import { getDifficultyLabelKey } from '@/lib/difficultyLabel';
import { cardImageProps } from '@/lib/recipeImage';
import { prefetchRecipe } from '@/services/menuService';

interface RecipeCardProps {
  recipe: Recipe;
  onClick?: () => void;
  showSelect?: boolean;
  onSelect?: () => void;
  isSelected?: boolean;
  showTakenWarning?: boolean;
  variant?: 'default' | 'compact' | 'detailed' | 'menu';
  className?: string;
  mealType?: string;
  onReplace?: () => void;
  /** Primeiros cards visíveis da tela: imagem com prioridade alta na rede. */
  priority?: boolean;
}

export const RecipeCard: React.FC<RecipeCardProps> = memo(({
  recipe,
  onClick,
  showSelect = false,
  onSelect,
  isSelected = false,
  showTakenWarning = false,
  variant = 'default',
  className = '',
  mealType,
  onReplace,
  priority = false,
}) => {
  const { t } = useTranslation();
  const handleCardClick = () => onClick?.();
  const prefetchTimer = useRef<number | undefined>(undefined);
  const cancelPrefetch = () => {
    if (prefetchTimer.current !== undefined) window.clearTimeout(prefetchTimer.current);
    prefetchTimer.current = undefined;
  };
  // Um pequeno limiar evita disparar dezenas de consultas quando o mouse só
  // atravessa a grade; toque e teclado continuam imediatos.
  const schedulePrefetch = () => {
    if (!onClick || prefetchTimer.current !== undefined) return;
    prefetchTimer.current = window.setTimeout(() => {
      prefetchTimer.current = undefined;
      prefetchRecipe(recipe);
    }, 80);
  };
  const prefetchNow = () => {
    if (!onClick) return;
    cancelPrefetch();
    prefetchRecipe(recipe);
  };
  useEffect(() => () => {
    if (prefetchTimer.current !== undefined) window.clearTimeout(prefetchTimer.current);
  }, []);

  const stopAndRun = (callback?: () => void) => (event: React.MouseEvent) => {
    event.stopPropagation();
    callback?.();
  };

  const categoryLabel = mealType || recipe.category;
  const compact = variant === 'compact';

  return (
    <article
      className={`recipe-card-modern recipe-card-${variant} ${className}`}
      onClick={handleCardClick}
      onPointerEnter={schedulePrefetch}
      onPointerLeave={cancelPrefetch}
      onPointerDown={prefetchNow}
      onFocus={prefetchNow}
      onKeyDown={(event) => {
        if (onClick && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          onClick();
        }
      }}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
    >
      <div className="recipe-card-media" style={{ height: compact ? 132 : variant === 'menu' ? 176 : 194 }}>
        {/*
          Sem loading="lazy": o lazy do navegador só começa a baixar quando o
          card já está quase na tela, e a foto "aparece atrasada" na rolagem.
          As grades já renderizam em lotes (Home 6, coleção 30, catálogo 50),
          então o lote inteiro baixa logo; só os primeiros com prioridade alta.
        */}
        {recipe.image_url ? (
          <img
            {...cardImageProps(recipe.image_url)}
            alt={recipe.title}
            decoding="async"
            fetchPriority={priority ? 'high' : 'low'}
          />
        ) : (
          <div className="recipe-card-placeholder" aria-label={t('recipeCard.noImageAlt')}>
            <UtensilsCrossed size={34} strokeWidth={1.5} />
          </div>
        )}

        <div className="recipe-card-shade" />

        {categoryLabel && <span className="recipe-card-category">{categoryLabel}</span>}

        {recipe.collection && <CollectionCardLabel collection={recipe.collection} />}

        {/* Só as receitas que têm vídeo levam o selo: nem toda receita da coleção tem. */}
        {recipe.video_url && !(variant === 'menu' && onReplace) && (
          <span className="recipe-card-video" aria-label={t('recipeCard.videoAria')}>
            <Play size={11} fill="currentColor" />
            {t('recipeCard.video')}
          </span>
        )}

        {recipe.rating && (
          <span className="recipe-card-rating" aria-label={t('recipeCard.ratingAria', { rating: recipe.rating.toFixed(1) })}>
            <Star size={13} fill="currentColor" />
            {recipe.rating.toFixed(1)}
          </span>
        )}

        {variant === 'menu' && onReplace && (
          <button className="recipe-card-replace" type="button" onClick={stopAndRun(onReplace)}>
            <RefreshCw size={14} />
            {t('recipeCard.replace')}
          </button>
        )}
      </div>

      <div className="recipe-card-body">
        <h3 className="recipe-card-title">{recipe.title}</h3>

        <div className="recipe-card-metrics" aria-label={t('recipeCard.detailsAria')}>
          <span><Clock3 size={15} />{recipe.time} min</span>
          <span><Gauge size={15} />{getDifficultyLabelKey(recipe.difficulty) ? t(`categories.difficulties.${getDifficultyLabelKey(recipe.difficulty)}`) : recipe.difficulty}</span>
          {recipe.calories != null && <span><Flame size={15} />{recipe.calories} kcal</span>}
        </div>

        <DietTag diet={recipe.diet} />

        {showSelect && (
          <div className="recipe-card-actions">
            <button
              type="button"
              className={`recipe-select-button${isSelected ? ' is-selected' : ''}`}
              onClick={stopAndRun(onSelect)}
            >
              {isSelected ? <Check size={17} /> : <UtensilsCrossed size={17} />}
              {isSelected ? t('recipeCard.selected') : t('recipeCard.addToMenu')}
            </button>
            {showTakenWarning && <span className="recipe-card-warning">{t('recipeCard.alreadyInMenu')}</span>}
          </div>
        )}
      </div>
    </article>
  );
});

RecipeCard.displayName = 'RecipeCard';
