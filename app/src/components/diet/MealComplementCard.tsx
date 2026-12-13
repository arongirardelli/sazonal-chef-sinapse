import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppPreferences } from '@/contexts/AppPreferencesContext'
import type { DietComplement } from '@/services/dietService'
import { ComplementList, DietIcon } from '@/components/diet/DietVisuals'

/**
 * Página da receita aberta pela dieta: o que falta no prato para fechar a refeição prescrita
 * (mais da proteína da receita, o carboidrato, a fruta). A pessoa confirma cada item antes de
 * cozinhar; a confirmação fica na sessão, para não sumir ao rolar ou voltar à receita.
 */
export function MealComplementCard({ recipeId, complementos }: { recipeId: string; complementos: DietComplement[] }) {
  const { colors, fontSizes, theme } = useAppPreferences()
  const { t } = useTranslation()
  const chave = `dieta-complemento:${recipeId}:${complementos.length}`
  const [checked, setChecked] = useState<boolean[]>(() => {
    try {
      const v = JSON.parse(sessionStorage.getItem(chave) || '[]')
      return Array.isArray(v) ? v.map(Boolean) : []
    } catch {
      return []
    }
  })
  useEffect(() => {
    try { sessionStorage.setItem(chave, JSON.stringify(checked)) } catch { /* sem storage: só não lembra */ }
  }, [chave, checked])

  if (!complementos.length) return null
  const feitos = complementos.filter((_, i) => checked[i]).length
  const faltam = complementos.length - feitos
  const dark = theme === 'dark'

  return (
    <section
      data-testid="meal-complement"
      aria-labelledby="meal-complement-title"
      style={{
        margin: '0 0 1.5rem', padding: 16, borderRadius: 18, display: 'grid', gap: 12,
        background: colors.surface, border: `1.5px solid ${faltam === 0 ? colors.primary : colors.border}`,
        boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <DietIcon name="complemento" size={40} />
        <div style={{ display: 'grid', gap: 2 }}>
          <h3 id="meal-complement-title" style={{ margin: 0, fontSize: fontSizes.base, color: colors.primary, fontWeight: 800 }}>
            {t('diet.complementTitle')}
          </h3>
          <span style={{ fontSize: fontSizes.xs, color: colors.textSecondary, lineHeight: 1.35 }}>
            {t('diet.complementIntro')}
          </span>
        </div>
      </div>
      <ComplementList
        complementos={complementos}
        checked={checked}
        onToggle={(i) => setChecked(prev => {
          const n = complementos.map((_, k) => !!prev[k])
          n[i] = !n[i]
          return n
        })}
      />
      <div
        role="status"
        style={{
          fontSize: fontSizes.xs, fontWeight: 700, padding: '8px 12px', borderRadius: 12,
          background: faltam === 0 ? (dark ? '#1E3326' : '#E8F3EC') : (dark ? '#3A2A14' : '#FEF3C7'),
          color: faltam === 0 ? colors.primary : (dark ? '#FCD9A0' : '#92400E'),
        }}
      >
        {faltam === 0 ? t('diet.complementDone') : t('diet.complementPending', { count: faltam })}
      </div>
    </section>
  )
}
