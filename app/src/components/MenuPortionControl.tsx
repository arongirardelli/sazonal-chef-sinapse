import React from 'react'
import { useTranslation } from 'react-i18next'
import { Minus, Plus, Users } from 'lucide-react'
import { useAppPreferences } from '@/contexts/AppPreferencesContext'

/**
 * Porções de uma receita no cardápio. A lista de compras é gerada com essa
 * quantidade (menu_recipes.servings). null = rendimento original da receita.
 */
export const MenuPortionControl: React.FC<{
  base: number
  value: number | null | undefined
  onChange: (v: number | null) => void
}> = ({ base, value, onChange }) => {
  const { colors, fontSizes } = useAppPreferences()
  const { t } = useTranslation()
  const atual = value ?? base
  const set = (n: number) => onChange(n === base ? null : n)
  const btn: React.CSSProperties = {
    width: 28, height: 28, borderRadius: 999, border: `1px solid ${colors.border}`,
    background: colors.surface, color: colors.text, cursor: 'pointer',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  }
  return (
    <div
      data-testid="menu-portions"
      onClick={e => e.stopPropagation()}
      style={{
        display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px',
        borderTop: `1px solid ${colors.border}`, fontSize: fontSizes.sm, color: colors.text,
      }}
    >
      <Users size={14} color={colors.primary} />
      <span style={{ fontWeight: 600 }}>{t('menu.portionsLabel')}</span>
      <button aria-label="-1" style={btn} disabled={atual <= 1} onClick={() => set(Math.max(1, atual - 1))}>
        <Minus size={13} />
      </button>
      <strong style={{ minWidth: 18, textAlign: 'center' }}>{atual}</strong>
      <button aria-label="+1" style={btn} disabled={atual >= 60} onClick={() => set(Math.min(60, atual + 1))}>
        <Plus size={13} />
      </button>
      {atual !== base && (
        <button
          onClick={() => onChange(null)}
          style={{
            marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer',
            color: colors.textSecondary, fontSize: fontSizes.xs, textDecoration: 'underline',
          }}
        >
          {t('menu.portionsOriginal', { count: base })}
        </button>
      )}
    </div>
  )
}

/** Atalho: aplica o mesmo número de porções a todas as receitas do cardápio. */
export const MenuPortionsForAll: React.FC<{ onApply: (v: number | null) => void }> = ({ onApply }) => {
  const { colors, fontSizes } = useAppPreferences()
  const { t } = useTranslation()
  const chip: React.CSSProperties = {
    padding: '6px 12px', borderRadius: 999, cursor: 'pointer',
    border: `1px solid ${colors.border}`, background: colors.surface, color: colors.text,
    fontSize: fontSizes.sm, fontWeight: 500,
  }
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap',
      background: colors.surface, border: `1px solid ${colors.border}`, borderRadius: 12, padding: '10px 14px',
    }}>
      <Users size={15} color={colors.primary} />
      <span style={{ fontSize: fontSizes.sm, fontWeight: 700, color: colors.text }}>{t('menu.portionsAllLabel')}</span>
      {[1, 2, 4].map(n => (
        <button key={n} style={chip} onClick={() => onApply(n)}>{t('menu.portionsShort', { count: n })}</button>
      ))}
      <button style={chip} onClick={() => onApply(null)}>{t('menu.portionsAllOriginal')}</button>
      <span style={{ fontSize: fontSizes.xs, color: colors.textSecondary, flexBasis: '100%' }}>{t('menu.portionsHint')}</span>
    </div>
  )
}
