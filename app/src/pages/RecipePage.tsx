// src/pages/RecipePage.tsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import { heroImageUrl } from '@/lib/recipeImage'
import { useTranslation } from 'react-i18next';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase';
import type { Recipe } from '@/types/supabase';
import { RecipeIngredients, type DietPortion } from '@/components/RecipeIngredients';
import type { DietAdjustmentCode } from '@/lib/smartScaling';
import { CookingNotes } from '@/components/CookingNotes';
import { scaleStepText } from '@/lib/smartScaling';
import { useSavedRecipes } from '@/hooks/useSavedRecipes';
import { useAppPreferences } from '@/contexts/AppPreferencesContext';
import { addRecipeViewPoint } from '@/services/gamificationService';
import { announceLevelUp } from '@/lib/levelUpCelebration';
import { getDifficultyLabelKey } from '@/lib/difficultyLabel';
import { ArrowLeft, Heart, Clock, Flame, Star, Users, UtensilsCrossed } from 'lucide-react';
import { CollectionBadge } from '@/components/CollectionBadge';
import { RecipeVideo } from '@/components/RecipeVideo';
import { RecipeMacros } from '@/components/RecipeMacros';
import { MealComplementCard } from '@/components/diet/MealComplementCard';
import { decodeComplements } from '@/services/dietService';
import { loadRecipeById } from '@/services/menuService';
import { formatRecipeSectionTitle, isRecipeSectionTitle } from '@/lib/recipeContent';

const DIET_LABEL_KEYS: Record<string, string> = {
  'Vegano': 'vegano', 'Vegetariano': 'vegetariano', 'Sem Glúten': 'semGluten', 'Sem Lactose': 'semLactose', 'Low Carb': 'lowCarb', 'Proteico': 'proteico', 'Tradicional': 'tradicional',
};

const LoadingSpinner = () => (
  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
    <div style={{ animation: 'spin 1s linear infinite', borderRadius: '50%', width: '8rem', height: '8rem', borderTop: '2px solid #22c55e', borderBottom: '2px solid #22c55e' }}></div>
  </div>
);

// Removido BackIcon - agora usando ArrowLeft do Lucide

export default function RecipePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(true);
  const { savedRecipeIds, toggleSaved } = useSavedRecipes();
  const { colors, fontSizes, theme } = useAppPreferences();
  const { t, i18n } = useTranslation();
  const [searchParams] = useSearchParams();
  // Aberta pela tela /dieta: a porção que equivale à refeição prescrita.
  const diet = useMemo<DietPortion | null>(() => {
    const p = Number(searchParams.get('porcao_dieta'));
    if (!Number.isFinite(p) || p <= 0) return null;
    const g = Number(searchParams.get('g')); const gr = Number(searchParams.get('gr'));
    const ajustes = (searchParams.get('aj') || '').split(',')
      .filter((c): c is DietAdjustmentCode => ['adocante', 'air_fryer', 'menos_oleo', 'leite_vegetal'].includes(c));
    const num = (k: string) => Number(searchParams.get(k));
    const macros = searchParams.has('mk') && [num('mk'), num('mp'), num('mc'), num('mg')].every(Number.isFinite)
      ? { kcal: num('mk'), p: num('mp'), c: num('mc'), g: num('mg') } : undefined;
    return {
      portions: p, item: searchParams.get('ancora') || undefined,
      g: g > 0 ? g : undefined, gr: gr > 0 ? gr : undefined, ajustes, macros,
    };
  }, [searchParams]);
  // o que falta no prato para fechar a refeição da dieta
  const complementos = useMemo(() => decodeComplements(searchParams.get('cp')), [searchParams]);
  const [fator, setFator] = useState(1);
  const onFactorChange = useCallback((f: number) => setFator(f), []);

  useEffect(() => {
    if (!id) return;
    let ativo = true;
    // loadRecipeById usa o cache (e o pré-carregamento feito no toque do card).
    loadRecipeById(id)
      .then((full) => { if (ativo) setRecipe(full); })
      .finally(() => { if (ativo) setLoading(false); });
    return () => { ativo = false; };
  }, [id, i18n.language]);

  // Aplica gamificação por visualizar receita (assíncrona e não bloqueante)
  useEffect(() => {
    if (!recipe) return;
    
    // Executa a gamificação de forma assíncrona para não bloquear a UI
    const applyGamificationAsync = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const uid = session?.user?.id || null;
        
        if (uid) {
          // Usa setTimeout para garantir que a operação seja não-bloqueante
          setTimeout(async () => {
            try {
              const res = await addRecipeViewPoint(uid);
              if (res?.leveledUp) {
                announceLevelUp(res.total_points);
              }
            } catch (error) {
              console.error('Erro ao adicionar pontos por visualização:', error);
            }
          }, 0);
        }
      } catch (error) {
        console.error('Erro ao obter sessão do usuário:', error);
      }
    };
    
    // Executa imediatamente de forma assíncrona
    applyGamificationAsync();
  }, [recipe, i18n]);

  if (loading) return <LoadingSpinner />;
  if (!recipe) return <div style={{ textAlign: 'center', marginTop: '2.5rem' }}>{t('recipePage.notFound')}</div>;

  const isSaved = savedRecipeIds.has(recipe.id);

  return (
    <main className="sc-recipe-page" style={{ 
      background: `linear-gradient(135deg, ${colors.background} 0%, ${colors.accent}05 100%)`, 
      color: colors.text, 
      minHeight: '100vh', 
      paddingBottom: '2rem',
      fontFamily: 'Nunito, system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, "Helvetica Neue", sans-serif'
    }}>
      {/* Imagem da receita modernizada */}
      <div className="sc-recipe-cover" style={{ 
        position: 'relative', 
        width: '100%', 
        height: '320px',
        overflow: 'hidden'
      }}>
        {recipe.image_url ? (
          <img 
            src={heroImageUrl(recipe.image_url)}
              decoding="async"
              fetchPriority="high"
            alt={recipe.title} 
            style={{ 
              width: '100%', 
              height: '100%', 
              objectFit: 'cover',
              transition: 'transform 0.3s ease'
            }} 
          />
        ) : (
          <div style={{ 
            width: '100%', 
            height: '100%', 
            background: `linear-gradient(135deg, ${colors.accent} 0%, ${colors.accent}80 100%)`, 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            opacity: 0.8
          }}>
            <UtensilsCrossed size={52} color={colors.primary} strokeWidth={1.4} />
          </div>
        )}
        
        {/* Overlay gradiente */}
        <div style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: '100px',
          background: 'linear-gradient(transparent, rgba(0,0,0,0.4))',
          pointerEvents: 'none'
        }} />
        
        {/* Botão de voltar modernizado */}
        <div style={{ position: 'absolute', top: '16px', left: '16px', zIndex: 20 }}>
          <button className="sc-recipe-floating-action"
            onClick={() => navigate(-1)}
            aria-label={t('recipePage.backAria')}
            style={{ 
              width: '44px', 
              height: '44px', 
              borderRadius: '50%', 
              border: 'none', 
              background: 'rgba(255, 255, 255, 0.95)', 
              color: theme === 'dark' ? '#CD853F' : '#2F2F2F', 
              cursor: 'pointer', 
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
              backdropFilter: 'blur(8px)',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'scale(1.1)';
              e.currentTarget.style.background = 'rgba(255, 255, 255, 1)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'scale(1)';
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.95)';
            }}
          >
            <ArrowLeft size={20} />
          </button>
        </div>

        {/* Botão de salvar modernizado */}
        <div style={{ position: 'absolute', bottom: '16px', right: '16px', zIndex: 20 }}>
          <button className="sc-recipe-floating-action sc-recipe-save-action"
            onClick={() => toggleSaved(recipe)}
            aria-label={t('recipePage.saveAria')}
            title={isSaved ? t('recipePage.removeSavedTitle') : t('recipePage.addSavedTitle')}
            style={{ 
              width: '52px', 
              height: '52px', 
              borderRadius: '50%', 
              border: 'none', 
              background: isSaved ? '#dc2626' : colors.primary, 
              color: '#fff', 
              cursor: 'pointer', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              boxShadow: '0 8px 20px rgba(0,0,0,0.3)',
              transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'scale(1.1)';
              e.currentTarget.style.boxShadow = '0 12px 25px rgba(0,0,0,0.4)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'scale(1)';
              e.currentTarget.style.boxShadow = '0 8px 20px rgba(0,0,0,0.3)';
            }}
          >
            <Heart size={22} fill={isSaved ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      {/* Container modernizado */}
      <article className="sc-recipe-content" style={{ 
        maxWidth: '900px', 
        margin: '-40px auto 0 auto', 
        background: colors.surface, 
        borderRadius: '24px 24px 0 0', 
        boxShadow: '0 -10px 30px rgba(0,0,0,0.1)', 
        position: 'relative', 
        zIndex: 10, 
        padding: '32px 24px 24px 24px',
        border: `1px solid ${colors.border}`,
        borderBottom: 'none'
      }}>
        {recipe.collection && <CollectionBadge collection={recipe.collection} />}

        {/* Título modernizado */}
        <h1 className="sc-display" style={{
          fontSize: fontSizes['3xl'], 
          color: colors.primary, 
          fontWeight: 800, 
          marginBottom: '12px', 
          marginTop: '0',
          lineHeight: 1.2,
          letterSpacing: '-0.02em'
        }}>
          {recipe.title}
        </h1>
        
        {/* Descrição modernizada */}
        {recipe.description && (
          <p style={{
            fontSize: fontSizes.lg, 
            color: colors.textSecondary, 
            marginBottom: '24px',
            lineHeight: 1.5,
            fontWeight: 500
          }}>
            {recipe.description}
          </p>
        )}

        {/* Tags de informações modernizadas */}
        <div style={{ 
          display: 'flex', 
          flexWrap: 'wrap', 
          gap: '12px', 
          marginBottom: '32px', 
          color: colors.text 
        }}>
          <div style={{ 
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            background: `${colors.primary}15`, 
            color: colors.primary, 
            padding: '8px 12px', 
            borderRadius: '12px', 
            fontSize: fontSizes.sm,
            fontWeight: 600,
            border: `1px solid ${colors.primary}30`
          }}>
            <Clock size={16} />
            <span>{recipe.time} min</span>
          </div>
          
          <div style={{ 
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            background: `${colors.secondary}15`, 
            color: colors.secondary, 
            padding: '8px 12px', 
            borderRadius: '12px', 
            fontSize: fontSizes.sm,
            fontWeight: 600,
            border: `1px solid ${colors.secondary}30`
          }}>
            <Flame size={16} />
            <span>{getDifficultyLabelKey(recipe.difficulty) ? t(`categories.difficulties.${getDifficultyLabelKey(recipe.difficulty)}`) : recipe.difficulty}</span>
          </div>
          
          {recipe.calories && (
            <div style={{ 
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              background: `${colors.accent}`, 
              color: colors.text, 
              padding: '8px 12px', 
              borderRadius: '12px', 
              fontSize: fontSizes.sm,
              fontWeight: 600,
              border: `1px solid ${colors.border}`
            }}>
              <span>🔥</span>
              <span>{recipe.calories} kcal</span>
            </div>
          )}
          
          {recipe.rating && (
            <div style={{ 
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              background: `${colors.accent}`, 
              color: colors.text, 
              padding: '8px 12px', 
              borderRadius: '12px', 
              fontSize: fontSizes.sm,
              fontWeight: 600,
              border: `1px solid ${colors.border}`
            }}>
              <Star size={16} fill="currentColor" />
              <span>{recipe.rating.toFixed(1)}</span>
            </div>
          )}
          
          {recipe.servings && (
            <div style={{ 
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              background: `${colors.accent}`, 
              color: colors.text, 
              padding: '8px 12px', 
              borderRadius: '12px', 
              fontSize: fontSizes.sm,
              fontWeight: 600,
              border: `1px solid ${colors.border}`
            }}>
              <Users size={16} />
              <span>{recipe.servings} {recipe.servings > 1 ? t('recipePage.servingsPlural') : t('recipePage.servingsSingular')}</span>
            </div>
          )}
          
          <div style={{ 
            background: `${colors.accent}`, 
            color: colors.text, 
            padding: '8px 12px', 
            borderRadius: '12px', 
            fontSize: fontSizes.sm,
            fontWeight: 600,
            border: `1px solid ${colors.border}`
          }}>
            {recipe.diet && DIET_LABEL_KEYS[recipe.diet] ? t(`categories.diets.${DIET_LABEL_KEYS[recipe.diet]}`) : recipe.diet}
          </div>
        </div>

        <RecipeMacros recipe={recipe} dietPortions={diet?.portions} dietMacros={diet?.macros} />

        {complementos.length > 0 && <MealComplementCard recipeId={recipe.id} complementos={complementos} />}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '2rem' }}>
            <RecipeIngredients key={recipe.id} recipe={recipe} diet={diet} onFactorChange={onFactorChange} />

            <div className={recipe.video_url ? 'sc-steps-with-video' : undefined}>
              {recipe.video_url && <RecipeVideo recipe={recipe} />}
            <div>
                <h4 style={{ 
                  margin: '0 0 6px', 
                  color: colors.primary, 
                  fontSize: fontSizes.base 
                }}>
                  {t('recipePage.instructionsTitle')}
                </h4>
                <CookingNotes recipe={recipe} fator={fator} />
                <div style={{ color: colors.text }}>
                  {(() => {
                    let stepCounter = 0;
                    return (recipe.instructions || []).map((line, index) => {
                      const isSectionTitle = isRecipeSectionTitle(line);
                      
                      if (isSectionTitle) {
                        return (
                          <h4 key={index} style={{ 
                            marginTop: '1.5em', 
                            marginBottom: '0.5em', 
                            fontWeight: 'bold', 
                            color: colors.primary,
                            fontSize: fontSizes.base
                          }}>
                            {formatRecipeSectionTitle(line)}
                          </h4>
                        );
                      } else {
                        stepCounter++;
                        const isTip = line.startsWith('💡');
                        const content = scaleStepText(isTip ? line.substring(1).trim() : line, fator, i18n.language);
                        
                        return (
                          <div key={index} style={{ display: 'flex', alignItems: 'flex-start', margin: '0.5em 0', lineHeight: 1.5, fontSize: fontSizes.sm }}>
                            <span style={{ minWidth: '2em', fontWeight: 'bold', color: colors.primary }}>{stepCounter}.</span>
                            <span>{isTip ? <i>💡 {content}</i> : content}</span>
                          </div>
                        );
                      }
                    });
                  })()}
                </div>
            </div>
            </div>
        </div>

        {recipe.tips && Array.isArray(recipe.tips) && recipe.tips.length > 0 && (
            <div style={{ marginTop: '2rem' }}>
                <h4 style={{ 
                  margin: '16px 0 6px', 
                  color: colors.primary, 
                  fontSize: fontSizes.base,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}>
                  <span style={{ fontSize: '20px' }}>👨‍🍳</span>
                  {t('recipePage.chefTipsTitle')}
                </h4>
                <div style={{ 
                  background: colors.accent, 
                  padding: 12, 
                  borderRadius: 8, 
                  border: `1px solid ${colors.border}`,
                  marginBottom: 8
                }}>
                  <div style={{ color: colors.text, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {(recipe.tips || []).map((tip, idx) => {
                      const parts = tip.split(/:(.*)/s); // Divide no primeiro ":" e captura o resto
                      const hasTitle = parts.length > 1;

                      return (
                        <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', fontSize: fontSizes.sm, lineHeight: 1.5 }}>
                          <span style={{ marginRight: '8px', color: colors.primary, fontSize: '16px' }}>💡</span>
                          <div>
                            {hasTitle ? (
                              <>
                                <strong style={{ fontWeight: 'bold' }}>{parts[0]}:</strong>
                                <span>{parts[1]}</span>
                              </>
                            ) : (
                              <span>{tip}</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
            </div>
        )}
      </article>
    </main>
  );
}
