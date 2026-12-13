import React, { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Minus, Plus, Users } from 'lucide-react'
import { DietIcon, AdjustPills } from '@/components/diet/DietVisuals'
import type { Recipe } from '@/types/supabase'
import { useAppPreferences } from '@/contexts/AppPreferencesContext'
import { scaleIngredientSmart, adjustmentFor, type DietAdjustmentCode } from '@/lib/smartScaling'

/** Porção da dieta com que a receita foi aberta (vem da tela /dieta pela URL). */
export interface DietPortion {
  /** Porções da receita que equivalem à refeição da dieta (ex.: 1,35). */
  portions: number
  /** Alimento da dieta que define a equivalência ("Peito de frango"). */
  item?: string
  /** Gramas prescritas e gramas por porção da receita, ambos já prontos (cozidos). */
  g?: number
  gr?: number
  /** Trocas de preparo que a sugestão já descontou (adoçante, air fryer, menos óleo, bebida vegetal). */
  ajustes?: DietAdjustmentCode[]
  /** kcal e macros da refeição já com os ajustes, os mesmos do card da dieta. */
  macros?: { kcal: number; p: number; c: number; g: number }
}

type Escolha = { tipo: 'dieta' } | { tipo: 'porcoes'; n: number }

/**
 * Lista de ingredientes com seletor de porções (modal e página da receita).
 * Aberta pela dieta, começa em "Minha refeição da dieta": a receita inteira
 * recalculada para a quantidade prescrita. Também dá para escolher 1, 2, 4 ou o
 * rendimento original, vezes dias. A escala corrige o que não é proporcional
 * (ovo inteiro, óleo de fritura, mínimo de gordura, tempero); ver smartScaling.ts.
 */
export const RecipeIngredients: React.FC<{
  recipe: Recipe
  diet?: DietPortion | null
  onFactorChange?: (fator: number) => void
}> = ({ recipe, diet, onFactorChange }) => {
  const { colors, fontSizes, theme } = useAppPreferences()
  const { t, i18n } = useTranslation()
  const base = Math.max(1, Number(recipe.servings) || 1)
  const [escolha, setEscolha] = useState<Escolha>(diet ? { tipo: 'dieta' } : { tipo: 'porcoes', n: base })
  const [days, setDays] = useState(1)

  const perDay = escolha.tipo === 'dieta' && diet ? diet.portions : escolha.tipo === 'porcoes' ? escolha.n : base
  const total = perDay * days
  const fator = total / base
  const options = useMemo(() => Array.from(new Set([1, 2, 4, base])).sort((a, b) => a - b), [base])
  const fmt = (n: number) => n.toLocaleString(i18n.language, { maximumFractionDigits: 2 })

  useEffect(() => { onFactorChange?.(fator) }, [fator, onFactorChange])

  const chip = (active: boolean): React.CSSProperties => ({
    padding: '6px 12px', borderRadius: 999, cursor: 'pointer',
    border: `1px solid ${active ? colors.primary : colors.border}`,
    background: active ? colors.primary : colors.surface,
    color: active ? '#fff' : colors.text,
    fontSize: fontSizes.sm, fontWeight: active ? 700 : 500,
  })
  const stepBtn: React.CSSProperties = {
    width: 30, height: 30, borderRadius: 999, border: `1px solid ${colors.border}`,
    background: colors.surface, color: colors.text, cursor: 'pointer',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  }
  const dietActive = escolha.tipo === 'dieta'

  return (
    <div>
      <h4 style={{ margin: '0 0 6px', color: colors.primary, fontSize: fontSizes.base }}>
        {t('recipePage.ingredientsTitle')}
      </h4>

      <div
        data-testid="portion-selector"
        style={{
          background: colors.surface, border: `1px solid ${colors.border}`, borderRadius: 10,
          padding: 12, marginBottom: 8, display: 'grid', gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: fontSizes.sm, fontWeight: 700, color: colors.text }}>
            <Users size={15} color={colors.primary} /> {t('recipePage.portionsLabel')}
          </span>
          <div role="radiogroup" aria-label={t('recipePage.portionsLabel')} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {diet && (
              <button
                role="radio" aria-checked={dietActive} data-testid="portion-diet"
                onClick={() => setEscolha({ tipo: 'dieta' })} style={chip(dietActive)}
              >
                {t('scaling.dietChip')}
              </button>
            )}
            {options.map(n => {
              const active = escolha.tipo === 'porcoes' && escolha.n === n
              return (
                <button key={n} role="radio" aria-checked={active} onClick={() => setEscolha({ tipo: 'porcoes', n })} style={chip(active)}>
                  {n === base ? t('recipePage.portionsOriginal', { count: n }) : t('recipePage.portionsTotal', { count: n })}
                </button>
              )
            })}
          </div>
        </div>

        {diet && dietActive && diet.item && diet.g && diet.gr ? (
          <div
            data-testid="diet-equivalence"
            role="note"
            aria-label={t('scaling.dietEquivalence', {
              count: diet.portions, g: diet.g, item: diet.item, gr: diet.gr, portions: fmt(diet.portions),
            })}
            title={t('scaling.dietEquivalence', {
              count: diet.portions, g: diet.g, item: diet.item, gr: diet.gr, portions: fmt(diet.portions),
            })}
            style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}
          >
            {[
              { k: 'diet', top: t('scaling.eqDiet'), main: `${diet.g} g`, sub: diet.item, icon: true },
              { k: 'rec', top: t('scaling.eqRecipe'), main: `${diet.gr} g`, sub: t('scaling.eqPerPortion'), icon: false },
            ].map(b => (
              <div key={b.k} style={{
                background: colors.background, border: `1px solid ${colors.border}`, borderRadius: 12,
                padding: '6px 8px', lineHeight: 1.15, minWidth: 0, position: 'relative',
              }}>
                <div style={{ fontSize: 10, color: colors.textSecondary, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4 }}>{b.top}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  {b.icon && <DietIcon name="balanca" size={18} />}
                  <span style={{ fontSize: fontSizes.base, fontWeight: 800, color: colors.text }}>{b.main}</span>
                </div>
                <div style={{ fontSize: 10, color: colors.textSecondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.sub}</div>
              </div>
            ))}
            <div style={{
              background: colors.primary, color: theme === 'dark' ? '#101713' : '#fff', borderRadius: 12, padding: '6px 8px', lineHeight: 1.15, minWidth: 0,
            }}>
              <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4, opacity: 0.85, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t('scaling.eqResult')}</div>
              <div style={{ fontSize: fontSizes.base, fontWeight: 800 }}>{fmt(diet.portions)}</div>
              <div style={{ fontSize: 10, opacity: 0.85 }}>{t('scaling.eqPortions', { count: diet.portions > 1 ? 2 : 1 })}</div>
            </div>
          </div>
        ) : null}

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: fontSizes.sm, color: colors.text }}>
          <button aria-label="-1" style={stepBtn} onClick={() => setDays(d => Math.max(1, d - 1))} disabled={days <= 1}>
            <Minus size={14} />
          </button>
          <strong data-testid="portion-days" style={{ minWidth: 18, textAlign: 'center' }}>{days}</strong>
          <button aria-label="+1" style={stepBtn} onClick={() => setDays(d => Math.min(14, d + 1))}>
            <Plus size={14} />
          </button>
          <span>{t('recipePage.portionsDays')}</span>
        </div>

        <div style={{ fontSize: fontSizes.xs, color: colors.textSecondary, lineHeight: 1.5 }}>
          <strong style={{ color: colors.text }}>{t('recipePage.portionsTotal', { count: total }).replace(String(total), fmt(total))}</strong>
          {days > 1 && <> {t('recipePage.portionsForDays', { count: days })}</>}
          {dietActive && diet?.macros
            // refeição da dieta: as calorias já com os ajustes de preparo, as mesmas do card e dos blocos de macros
            ? <> · {Math.round(diet.macros.kcal * days)} kcal</>
            : recipe.calories ? <> · {recipe.calories} {t('recipePage.kcalPerPortion')} · {Math.round(recipe.calories * total)} kcal</> : null}
          {Math.abs(fator - 1) > 1e-9 && <div>{t('recipePage.portionsScaledNote', { count: total })}</div>}
        </div>
      </div>

      {dietActive && (recipe.structured_ingredients || []).some(ing => adjustmentFor(ing, diet?.ajustes)) && (
        <div data-testid="diet-adjust-intro" style={{
          display: 'flex', gap: 10, alignItems: 'center',
          background: theme === 'dark' ? '#2A2114' : '#FFF8E6', border: `1px solid ${theme === 'dark' ? '#5C4320' : '#FDE68A'}`,
          borderRadius: 12, padding: 10, marginBottom: 8,
        }}>
          <DietIcon name="ajuste" size={40} />
          <div style={{ display: 'grid', gap: 5, minWidth: 0 }}>
            <div style={{ fontSize: fontSizes.sm, fontWeight: 800, color: theme === 'dark' ? '#FCD9A0' : '#92400E' }}>
              {t('scaling.adjustTitle')}
            </div>
            <AdjustPills
              compact
              ajustes={Array.from(new Set((recipe.structured_ingredients || [])
                .map(ing => adjustmentFor(ing, diet?.ajustes))
                .filter((c): c is DietAdjustmentCode => !!c)))
                .map(codigo => ({ codigo }))}
            />
          </div>
        </div>
      )}

      <div style={{ background: colors.accent, padding: 12, borderRadius: 8, border: `1px solid ${colors.border}`, marginBottom: 8 }}>
        {(recipe.structured_ingredients || []).map((ing, idx) => {
          const s = scaleIngredientSmart(ing, fator, i18n.language)
          const ajuste = dietActive ? adjustmentFor(ing, diet?.ajustes) : undefined
          return (
            <div key={idx} style={{
              display: 'flex', alignItems: 'center', gap: '8px', fontSize: fontSizes.sm, marginBottom: 8,
              padding: '8px 12px', background: colors.surface, borderRadius: 6, border: `1px solid ${colors.border}`,
              boxShadow: ajuste ? 'inset 3px 0 0 #D97706' : undefined,
            }}>
              <input type="checkbox" id={`ingredient-${idx}`} style={{ width: '18px', height: '18px', accentColor: colors.primary }} />
              <label htmlFor={`ingredient-${idx}`} style={{ flex: 1, cursor: 'pointer', color: colors.text, fontWeight: 500 }}>
                <span style={ajuste === 'air_fryer' ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}>{s.text}</span>
                {s.note && !ajuste && (
                  <span data-testid="scaling-note" style={{ display: 'block', fontSize: fontSizes.xs, color: colors.textSecondary, fontWeight: 400 }}>
                    {t(`scaling.notes.${s.note}`, { exact: s.exact })}
                  </span>
                )}
                {ajuste && (
                  <span data-testid="diet-adjust-note" style={{ display: 'block', fontSize: fontSizes.xs, color: theme === 'dark' ? '#FCD9A0' : '#92400E', fontWeight: 600 }}>
                    {t(`scaling.adjustIng.${ajuste}`)}
                  </span>
                )}
              </label>
              {ajuste && <DietIcon name={ajuste} size={30} title={t(`diet.adjustShort.${ajuste}`)} />}
            </div>
          )
        })}
      </div>
    </div>
  )
}
