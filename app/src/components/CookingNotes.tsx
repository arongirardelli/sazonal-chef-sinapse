import { useTranslation } from 'react-i18next'
import { ChefHat } from 'lucide-react'
import { useAppPreferences } from '@/contexts/AppPreferencesContext'
import type { Recipe } from '@/types/supabase'
import { cookingNotes } from '@/lib/smartScaling'

/** O que muda no preparo quando a quantidade da receita muda (forno, pressão, frigideira...). */
export function CookingNotes({ recipe, fator }: { recipe: Recipe; fator: number }) {
  const { t } = useTranslation()
  const { colors, fontSizes } = useAppPreferences()
  const notas = cookingNotes(recipe.instructions, recipe.structured_ingredients, fator)
  if (notas.length === 0) return null
  return (
    <div data-testid="cooking-notes" style={{
      background: colors.surface, border: `1px solid ${colors.border}`, borderRadius: 10,
      padding: 12, margin: '8px 0 12px', fontSize: fontSizes.xs, color: colors.text, lineHeight: 1.5,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, marginBottom: 6, fontSize: fontSizes.sm }}>
        <ChefHat size={15} color={colors.primary} /> {t('scaling.cookingTitle')}
      </div>
      <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4 }}>
        {notas.map(n => <li key={n}>{t(`scaling.cooking.${n}`)}</li>)}
      </ul>
      <div style={{ color: colors.textSecondary, marginTop: 6 }}>{t('scaling.stepsScaled')}</div>
    </div>
  )
}
