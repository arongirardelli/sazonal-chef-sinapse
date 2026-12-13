import { useTranslation } from 'react-i18next'
import { useAppPreferences } from '@/contexts/AppPreferencesContext'
import type { Recipe } from '@/types/supabase'
import { MacroTiles, EnergySplitBar } from '@/components/diet/DietVisuals'

/**
 * Proteína, carboidrato e gordura por porção, calculados pelos ingredientes
 * (`recipes.macros_porcao`, função `recalc_recipe_nutrition`).
 *
 * Só aparece com macros verificados: cálculo completo (todo ingrediente com
 * composição e peso conhecidos) e caloria calculada a até 15% da publicada, a
 * mesma regra da sugestão por dieta. Receita incompleta não mostra número.
 */
export function macrosVerificados(recipe: Pick<Recipe, 'calories' | 'macros_porcao'>): boolean {
  const m = recipe.macros_porcao
  if (!m || !m.completo || !recipe.calories || m.kcal == null) return false
  return Math.abs(m.kcal - recipe.calories) <= 0.15 * recipe.calories
}

export function RecipeMacros({ recipe, dietPortions, dietMacros }: {
  recipe: Pick<Recipe, 'calories' | 'macros_porcao'>
  /** Aberta pela dieta: porções da receita na refeição prescrita; mostra os macros dela. */
  dietPortions?: number
  /** Macros da refeição calculados pela sugestão, já com os ajustes de preparo; têm prioridade. */
  dietMacros?: { kcal: number; p: number; c: number; g: number }
}) {
  const { t, i18n } = useTranslation()
  const { colors, fontSizes } = useAppPreferences()
  if (!macrosVerificados(recipe)) return null
  const m = recipe.macros_porcao!
  const k = dietPortions && dietPortions > 0 ? dietPortions : 1

  const dm = dietPortions ? dietMacros : undefined
  const v = {
    kcal: Math.round(dm ? dm.kcal : (recipe.calories ?? m.kcal) * k),
    p: Math.round(dm ? dm.p : m.proteina * k),
    c: Math.round(dm ? dm.c : m.carboidrato * k),
    g: Math.round(dm ? dm.g : m.gordura * k),
  }

  return (
    <div data-testid="recipe-macros" style={{ marginBottom: 20 }}>
      <div style={{
        fontSize: fontSizes.xs, color: colors.textSecondary, fontWeight: 700,
        textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8,
      }}>
        {dietPortions
          ? `${t('scaling.dietMacrosTitle')} (${t('recipePage.portionsTotal', { count: k }).replace(String(k), k.toLocaleString(i18n.language, { maximumFractionDigits: 2 }))})`
          : t('recipeMacros.title')}
      </div>
      <MacroTiles kcal={v.kcal} p={v.p} c={v.c} g={v.g} />
      <div style={{ marginTop: 10 }}>
        <div style={{ fontSize: fontSizes.xs, color: colors.textSecondary, fontWeight: 600, marginBottom: 5 }}>
          {t('recipeMacros.energyShare')}
        </div>
        <EnergySplitBar p={v.p} c={v.c} g={v.g} />
      </div>
      <div style={{ fontSize: fontSizes.xs, color: colors.textSecondary, marginTop: 6, opacity: 0.85 }}>
        {t('recipeMacros.source')}
      </div>
    </div>
  )
}
