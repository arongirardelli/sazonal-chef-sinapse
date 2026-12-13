import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { supabase } from '@/integrations/supabase'
import { BottomNav } from '@/components/BottomNav'
import { useAppPreferences } from '../contexts/AppPreferencesContext'
import { appToast as toast } from '@/lib/appToast'
import { toastStyles } from '@/lib/toastStyles'
import {
  uploadAndParseDiet, getUserDiet, deleteUserDiet, authorizedFoods, suggestRecipesForDietMeal,
  getMealTargets, getDietProfile, formatPortions, dietRecipeQuery,
  fallbackMealTime, mealSlotFromLabel,
  type ParsedDiet, type DietMeal, type DietSuggestion, type MealTarget, type DietProfile,
} from '@/services/dietService'
import { UploadCloud, FileText, Sparkles, Trash2, Clock, Flame, ChevronRight, AlertCircle, Target } from 'lucide-react'
import { DietIcon, MacroInline, MacroTiles, EnergySplitBar, KcalMeter, AdjustPills, KcalChip, ComplementList } from '@/components/diet/DietVisuals'
import { useMarketPath } from '@/hooks/useMarketPath'
import { cardImageProps } from '@/lib/recipeImage'
import { prefetchRecipe } from '@/services/menuService'

type Stage = 'loading' | 'empty' | 'processing' | 'confirming' | 'ready'

const MAX_MB = 15

// Filtro de tempo nas sugestões da dieta (pedido do nutricionista: "só receitas de até 15 min").
const TIME_OPTIONS: (number | null)[] = [15, 30, 45, null]
const TIME_KEY = 'diet-max-time'

function readStoredMaxTime(): number | null {
  try {
    const v = Number(localStorage.getItem(TIME_KEY))
    return TIME_OPTIONS.includes(v) ? v : null
  } catch {
    return null
  }
}

export const DietPage: React.FC = () => {
  const { colors, fontSizes } = useAppPreferences()
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const appPath = useMarketPath()
  const fileRef = useRef<HTMLInputElement>(null)

  const [userId, setUserId] = useState<string | null>(null)
  const [stage, setStage] = useState<Stage>('loading')
  const [diet, setDiet] = useState<ParsedDiet | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [activeMeal, setActiveMeal] = useState(0)
  const [suggestions, setSuggestions] = useState<DietSuggestion[]>([])
  const [loadingSuggestions, setLoadingSuggestions] = useState(false)
  const [maxTime, setMaxTime] = useState<number | null>(readStoredMaxTime)
  const [targets, setTargets] = useState<MealTarget[]>([])
  // undefined = ainda calculando; o perfil vale para a dieta inteira.
  const [profile, setProfile] = useState<DietProfile | undefined>(undefined)

  useEffect(() => {
    window.scrollTo(0, 0)
    ;(async () => {
      const { data } = await supabase.auth.getSession()
      const uid = data.session?.user?.id || null
      setUserId(uid)
      if (!uid) { setStage('empty'); return }
      const existing = await getUserDiet(uid)
      if (existing) { setDiet(existing); setStage('ready') } else { setStage('empty') }
    })()
  }, [])

  const meals = diet?.meals ?? []
  const currentMeal: DietMeal | undefined = meals[activeMeal]

  // Busca sugestões sempre que a refeição selecionada muda.
  // O horário vai junto para o motor: às 7h30 não faz sentido sugerir macarrão.
  // Quando a dieta não informa a hora, distribui as refeições pela ordem do dia.
  // Também refaz a busca quando muda o tempo máximo ou chega o perfil da dieta.
  useEffect(() => {
    if (stage !== 'ready' || !currentMeal || profile === undefined) return
    let cancelled = false
    setLoadingSuggestions(true)
    const mealTime = currentMeal.time || fallbackMealTime(activeMeal, meals.length)
    const mealCategory = mealSlotFromLabel(currentMeal.label)
    suggestRecipesForDietMeal(currentMeal, { limit: 24, mealTime, mealCategory, maxTime, dietProfile: profile })
      .then(res => { if (!cancelled) setSuggestions(res) })
      .finally(() => { if (!cancelled) setLoadingSuggestions(false) })
    return () => { cancelled = true }
  }, [stage, currentMeal, activeMeal, meals.length, maxTime, profile])

  // Perfil de proteína da dieta inteira (vegetariana/vegana bloqueiam ingrediente animal).
  useEffect(() => {
    if (stage !== 'ready' || !diet) return
    let cancelled = false
    setProfile(undefined)
    getDietProfile(diet).then(p => { if (!cancelled) setProfile(p) })
    return () => { cancelled = true }
  }, [stage, diet])

  // Macros-alvo de cada opção da refeição, pelas quantidades da dieta.
  useEffect(() => {
    if (stage !== 'ready' || !currentMeal) return
    let cancelled = false
    setTargets([])
    getMealTargets(currentMeal).then(res => { if (!cancelled) setTargets(res) })
    return () => { cancelled = true }
  }, [stage, currentMeal])

  const chooseMaxTime = useCallback((v: number | null) => {
    setMaxTime(v)
    try {
      if (v == null) localStorage.removeItem(TIME_KEY)
      else localStorage.setItem(TIME_KEY, String(v))
    } catch { /* armazenamento indisponível: o filtro vale só nesta visita */ }
  }, [])

  const handleFile = useCallback(async (file: File) => {
    setError(null)
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(t('diet.fileTooLarge', { maxMb: MAX_MB }))
      return
    }
    setStage('processing')
    try {
      const parsed = await uploadAndParseDiet(file)
      setDiet(parsed)
      setActiveMeal(0)
      setStage('confirming')
    } catch (e) {
      setError(e instanceof Error ? e.message : t('diet.parseError'))
      setStage('empty')
    }
  }, [t])

  const handleRemove = useCallback(async () => {
    if (!userId) return
    try {
      await deleteUserDiet(userId)
      setDiet(null); setSuggestions([]); setStage('empty')
      toast.success(t('diet.removedToast'), { style: toastStyles.success })
    } catch {
      toast.error(t('diet.removeErrorToast'), { style: toastStyles.error })
    }
  }, [userId, t])

  const totalFoods = useMemo(
    () => meals.reduce((acc, m) => acc + authorizedFoods(m).length, 0),
    [meals],
  )

  // ---------- estilos compartilhados ----------
  const page: React.CSSProperties = {
    minHeight: '100vh', background: colors.background, color: colors.text, paddingBottom: 90,
  }
  const wrap: React.CSSProperties = { maxWidth: 900, margin: '0 auto', padding: '20px 16px' }
  const card: React.CSSProperties = {
    background: colors.surface, border: `1px solid ${colors.border}`,
    borderRadius: 16, padding: 20,
  }
  const primaryBtn: React.CSSProperties = {
    background: colors.primary, color: '#fff', border: 'none', borderRadius: 12,
    padding: '14px 22px', fontSize: fontSizes.base, fontWeight: 700, cursor: 'pointer',
  }
  const ghostBtn: React.CSSProperties = {
    background: 'transparent', color: colors.textSecondary,
    border: `1px solid ${colors.border}`, borderRadius: 12,
    padding: '10px 16px', fontSize: fontSizes.sm, cursor: 'pointer',
  }

  const Header = (
    <div style={{ marginBottom: 20 }}>
      <h1 style={{ fontSize: fontSizes.xl, fontWeight: 800, margin: 0, color: colors.text }}>
        {t('diet.headerTitle')}
      </h1>
      <p style={{ fontSize: fontSizes.sm, color: colors.textSecondary, margin: '6px 0 0' }}>
        {t('diet.headerSubtitle')}
      </p>
    </div>
  )

  // ---------- upload ----------
  if (stage === 'loading') {
    return (
      <div style={page}>
        <div style={{ ...wrap, textAlign: 'center', paddingTop: 80, color: colors.textSecondary }}>
          {t('diet.loading')}
        </div>
        <BottomNav />
      </div>
    )
  }

  if (stage === 'empty' || stage === 'processing') {
    const busy = stage === 'processing'
    return (
      <div style={page}>
        <div style={wrap}>
          {Header}

          {error && (
            <div style={{
              ...card, padding: 14, marginBottom: 16, display: 'flex', gap: 10,
              alignItems: 'flex-start', borderColor: '#e0b4b4', background: '#fdf3f3',
            }}>
              <AlertCircle size={18} color="#b45309" style={{ flexShrink: 0, marginTop: 2 }} />
              <span style={{ fontSize: fontSizes.sm, color: '#7c2d12' }}>{error}</span>
            </div>
          )}

          <div
            onClick={() => !busy && fileRef.current?.click()}
            onDragOver={e => { e.preventDefault() }}
            onDrop={e => {
              e.preventDefault()
              if (busy) return
              const f = e.dataTransfer.files?.[0]
              if (f) handleFile(f)
            }}
            style={{
              ...card, textAlign: 'center', padding: '48px 24px',
              borderStyle: 'dashed', borderWidth: 2, cursor: busy ? 'default' : 'pointer',
              opacity: busy ? 0.75 : 1,
            }}
          >
            {busy ? (
              <>
                <Sparkles size={40} color={colors.primary} />
                <h2 style={{ fontSize: fontSizes.lg, margin: '14px 0 6px', color: colors.text }}>
                  {t('diet.processingTitle')}
                </h2>
                <p style={{ fontSize: fontSizes.sm, color: colors.textSecondary, margin: 0 }}>
                  {t('diet.processingSubtitle')}
                </p>
              </>
            ) : (
              <>
                <UploadCloud size={40} color={colors.primary} />
                <h2 style={{ fontSize: fontSizes.lg, margin: '14px 0 6px', color: colors.text }}>
                  {t('diet.uploadTitle')}
                </h2>
                <p style={{ fontSize: fontSizes.sm, color: colors.textSecondary, margin: '0 0 18px' }}>
                  {t('diet.uploadSubtitle', { maxMb: MAX_MB })}
                </p>
                <span style={primaryBtn}>{t('diet.chooseFile')}</span>
              </>
            )}
          </div>

          <input
            ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp"
            style={{ display: 'none' }}
            onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = '' }}
          />

          <p style={{
            fontSize: fontSizes.xs, color: colors.textSecondary,
            marginTop: 16, textAlign: 'center', lineHeight: 1.6,
          }}>
            {t('diet.privacyNote')}
          </p>
        </div>
        <BottomNav />
      </div>
    )
  }

  // ---------- confirmação ----------
  if (stage === 'confirming' && diet) {
    return (
      <div style={page}>
        <div style={wrap}>
          {Header}
          <div style={{ ...card, marginBottom: 16 }}>
            <h2 style={{ fontSize: fontSizes.lg, margin: '0 0 4px', color: colors.text }}>
              {t('diet.confirmTitle')}
            </h2>
            <p style={{ fontSize: fontSizes.sm, color: colors.textSecondary, margin: 0 }}>
              {t('diet.confirmSubtitle', { meals: meals.length, foods: totalFoods })}
            </p>
          </div>

          {meals.map((meal, i) => (
            <div key={i} style={{ ...card, marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 10 }}>
                <strong style={{ fontSize: fontSizes.base, color: colors.text }}>{meal.label}</strong>
                {meal.time && (
                  <span style={{ fontSize: fontSizes.xs, color: colors.textSecondary }}>{meal.time}</span>
                )}
              </div>

              {meal.options.map((opt, oi) => (
                <div key={oi} style={{ marginBottom: oi < meal.options.length - 1 ? 12 : 0 }}>
                  {meal.options.length > 1 && (
                    <div style={{
                      fontSize: fontSizes.xs, color: colors.primary,
                      fontWeight: 700, marginBottom: 6,
                    }}>
                      {t('diet.optionLabel', { letter: String.fromCharCode(65 + oi) })}
                    </div>
                  )}
                  {opt.items.map((item, ii) => (
                    <div key={ii} style={{
                      display: 'flex', gap: 10, padding: '8px 0',
                      borderTop: ii === 0 ? 'none' : `1px solid ${colors.border}`,
                    }}>
                      <span style={{
                        fontSize: fontSizes.sm, color: colors.primary, fontWeight: 700,
                        minWidth: 62, flexShrink: 0,
                      }}>
                        {item.free_amount
                          ? t('diet.freeAmount')
                          : item.quantity ? `${item.quantity}${item.unit ?? ''}` : '—'}
                      </span>
                      <span style={{ fontSize: fontSizes.sm, color: colors.text, lineHeight: 1.5 }}>
                        {item.alternatives.join('  ·  ')}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ))}

          <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
            <button style={primaryBtn} onClick={() => { setStage('ready'); window.scrollTo(0, 0) }}>
              {t('diet.confirmCorrect')}
            </button>
            <button style={ghostBtn} onClick={() => fileRef.current?.click()}>
              {t('diet.sendAnotherFile')}
            </button>
          </div>

          <input
            ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp"
            style={{ display: 'none' }}
            onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = '' }}
          />
        </div>
        <BottomNav />
      </div>
    )
  }

  // ---------- sugestões ----------
  return (
    <div style={page}>
      <div style={wrap}>
        {Header}

        {/* seletor de refeição */}
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 6, marginBottom: 16 }}>
          {meals.map((m, i) => {
            const active = i === activeMeal
            return (
              <button
                key={i}
                onClick={() => setActiveMeal(i)}
                style={{
                  flexShrink: 0, padding: '9px 16px', borderRadius: 999,
                  border: `1px solid ${active ? colors.primary : colors.border}`,
                  background: active ? colors.primary : colors.surface,
                  color: active ? '#fff' : colors.text,
                  fontSize: fontSizes.sm, fontWeight: active ? 700 : 500, cursor: 'pointer',
                }}
              >
                {m.label}{m.time ? ` · ${m.time}` : ''}
              </button>
            )
          })}
        </div>

        {/* alimentos autorizados na refeição atual */}
        {currentMeal && (
          <div style={{ ...card, marginBottom: 16, padding: 16 }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8,
              fontSize: fontSizes.xs, color: colors.textSecondary, fontWeight: 700,
              textTransform: 'uppercase', letterSpacing: 0.5,
            }}>
              <FileText size={13} /> {t('diet.dietFoodsLabel')}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {authorizedFoods(currentMeal).map(f => (
                <span key={f} style={{
                  fontSize: fontSizes.xs, padding: '4px 10px', borderRadius: 999,
                  background: colors.background, border: `1px solid ${colors.border}`,
                  color: colors.textSecondary,
                }}>
                  {f}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* meta da refeição: macros pelas quantidades da dieta */}
        {currentMeal && targets.length > 0 && (
          <div style={{ ...card, marginBottom: 16, padding: 16 }}>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8,
              fontSize: fontSizes.xs, color: colors.textSecondary, fontWeight: 700,
              textTransform: 'uppercase', letterSpacing: 0.5,
            }}>
              <Target size={13} /> {t('diet.mealTargetLabel')}
            </div>
            {targets.every(tg => tg.itens_com_quantidade === 0) ? (
              <p style={{ fontSize: fontSizes.sm, color: colors.textSecondary, margin: 0 }}>
                {t('diet.mealTargetMissing')}
              </p>
            ) : (
              <div style={{ display: 'grid', gap: 6 }}>
                {targets.map(tg => (
                  <div key={tg.opcao} style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
                    {targets.length > 1 && (
                      <span style={{ fontSize: fontSizes.xs, color: colors.primary, fontWeight: 700, minWidth: 62 }}>
                        {t('diet.optionLabel', { letter: String.fromCharCode(65 + tg.opcao) })}
                      </span>
                    )}
                    <div data-testid="meal-target" style={{ flex: '1 1 260px', display: 'grid', gap: 8 }}>
                      <MacroTiles size="sm" kcal={tg.kcal} p={Number(tg.proteina)} c={Number(tg.carboidrato)} g={Number(tg.gordura)} />
                      <EnergySplitBar p={Number(tg.proteina)} c={Number(tg.carboidrato)} g={Number(tg.gordura)} />
                    </div>
                    {tg.itens_sem_quantidade > 0 && tg.itens_com_quantidade > 0 && (
                      <span style={{ fontSize: fontSizes.xs, color: colors.textSecondary }}>
                        {t('diet.mealTargetPartial', { count: tg.itens_sem_quantidade })}
                      </span>
                    )}
                  </div>
                ))}
                <span style={{ fontSize: fontSizes.xs, color: colors.textSecondary }}>{t('diet.mealTargetHint')}</span>
              </div>
            )}
          </div>
        )}

        {/* filtro de tempo de preparo */}
        <div style={{ marginBottom: 14 }}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8,
            fontSize: fontSizes.xs, color: colors.textSecondary, fontWeight: 700,
            textTransform: 'uppercase', letterSpacing: 0.5,
          }}>
            <Clock size={13} /> {t('diet.timeFilterLabel')}
          </div>
          <div role="radiogroup" aria-label={t('diet.timeFilterLabel')} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {TIME_OPTIONS.map(opt => {
              const active = opt === maxTime
              return (
                <button
                  key={String(opt)}
                  role="radio"
                  aria-checked={active}
                  onClick={() => chooseMaxTime(opt)}
                  style={{
                    padding: '7px 14px', borderRadius: 999,
                    border: `1px solid ${active ? colors.primary : colors.border}`,
                    background: active ? colors.primary : colors.surface,
                    color: active ? '#fff' : colors.text,
                    fontSize: fontSizes.sm, fontWeight: active ? 700 : 500, cursor: 'pointer',
                  }}
                >
                  {opt == null ? t('diet.timeAny') : t('diet.timeUpTo', { min: opt })}
                </button>
              )
            })}
          </div>
        </div>

        {(profile === 'vegetariana' || profile === 'vegana') && (
          <p style={{ fontSize: fontSizes.xs, color: colors.textSecondary, margin: '0 0 12px' }}>
            {t(profile === 'vegana' ? 'diet.profileVegan' : 'diet.profileVegetarian')}
          </p>
        )}

        {/* receitas */}
        {loadingSuggestions || profile === undefined ? (
          <div style={{ ...card, textAlign: 'center', color: colors.textSecondary }}>
            {t('diet.searchingRecipes')}
          </div>
        ) : suggestions.length === 0 ? (
          <div style={{ ...card, textAlign: 'center' }}>
            <p style={{ fontSize: fontSizes.base, color: colors.text, margin: '0 0 6px' }}>
              {maxTime != null ? t('diet.noRecipesTimeTitle', { min: maxTime }) : t('diet.noRecipesTitle')}
            </p>
            <p style={{ fontSize: fontSizes.sm, color: colors.textSecondary, margin: 0 }}>
              {maxTime != null ? t('diet.noRecipesTimeSubtitle') : t('diet.noRecipesSubtitle')}
            </p>
          </div>
        ) : (
          <>
            <p style={{ fontSize: fontSizes.sm, color: colors.textSecondary, margin: '0 0 12px' }}>
              <strong style={{ color: colors.text }}>{t('diet.waysCount', { count: suggestions.length })}</strong> {t('diet.waysSuffix')}
            </p>
            <div style={{
              display: 'grid', gap: 12,
              gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
            }}>
              {suggestions.map(r => (
                <button
                  key={r.id}
                  onClick={() => navigate(appPath(`/receita/${r.id}`) + dietRecipeQuery(r))}
                  onPointerEnter={() => prefetchRecipe(r)}
                  onPointerDown={() => prefetchRecipe(r)}
                  onFocus={() => prefetchRecipe(r)}
                  style={{
                    ...card, padding: 0, overflow: 'hidden', textAlign: 'left',
                    cursor: 'pointer', display: 'flex', flexDirection: 'column',
                  }}
                >
                  {r.image_url && (
                    <img
                      {...cardImageProps(r.image_url)} alt={r.title} loading="lazy" decoding="async"
                      style={{ width: '100%', height: 132, objectFit: 'cover' }}
                    />
                  )}
                  <div style={{ padding: 12, flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {currentMeal && currentMeal.options.length > 1 && (
                        <span style={{
                          fontSize: fontSizes.xs, padding: '2px 8px', borderRadius: 999,
                          border: `1px solid ${colors.border}`, color: colors.textSecondary, fontWeight: 700,
                        }}>
                          {t('diet.optionLabel', { letter: String.fromCharCode(65 + r.opcao) })}
                        </span>
                      )}
                      {r.match_type === 'especifico' && (
                        <span style={{
                          fontSize: fontSizes.xs, padding: '2px 8px', borderRadius: 999,
                          background: '#DCFCE7', color: '#166534', fontWeight: 700,
                        }}>
                          {t('diet.dietFoodBadge')}
                        </span>
                      )}
                      {r.preparation_style === 'leve' && (
                        <span style={{
                          fontSize: fontSizes.xs, padding: '2px 8px', borderRadius: 999,
                          background: '#DBEAFE', color: '#1E40AF', fontWeight: 700,
                        }}>
                          {t('diet.lightPrepBadge')}
                        </span>
                      )}
                      {(r.outside_kcal ?? 0) > 0 && (
                        <span
                          title={t('diet.outsideKcalHint')}
                          style={{
                            fontSize: fontSizes.xs, padding: '2px 8px', borderRadius: 999,
                            background: '#FEF3C7', color: '#92400E', fontWeight: 700,
                          }}
                        >
                          {t('diet.outsideKcalBadge', { kcal: r.outside_kcal })}
                        </span>
                      )}
                    </div>
                    <strong style={{
                      fontSize: fontSizes.sm, color: colors.text, lineHeight: 1.35, flex: 1,
                    }}>
                      {r.title}
                    </strong>
                    {/* porção ajustada à dieta e macros dessa porção */}
                    <div
                      data-testid="diet-portion"
                      style={{
                        background: colors.background, border: `1px solid ${colors.border}`,
                        borderRadius: 14, padding: 10, display: 'grid', gap: 8,
                      }}
                    >
                      {/* quanto da receita é a sua refeição */}
                      <div title={t('diet.portionHint')} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <DietIcon name="balanca" size={32} />
                        <div style={{ lineHeight: 1.15 }}>
                          <div style={{ fontSize: fontSizes.xs, color: colors.textSecondary, fontWeight: 600 }}>
                            {t('diet.forYourMeal')}
                          </div>
                          <div style={{ fontSize: fontSizes.base, fontWeight: 800, color: colors.primary }}>
                            {r.porcao_origem === 'dieta'
                              ? t('diet.portionCount', {
                                  count: r.porcoes_dieta > 1 ? 2 : 1,
                                  portions: formatPortions(r.porcoes_dieta, i18n.language),
                                })
                              : t('diet.portionRecipe')}
                          </div>
                        </div>
                      </div>

                      {/* calorias e macros da refeição */}
                      {r.macros_verificados ? (
                        <>
                          <MacroInline kcal={r.porcao_kcal} p={r.porcao_proteina} c={r.porcao_carboidrato} g={r.porcao_gordura} />
                          {r.alvo_kcal != null && r.porcao_kcal != null && <KcalMeter kcal={r.porcao_kcal} alvo={r.alvo_kcal} />}
                        </>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          {r.porcao_kcal != null && <KcalChip kcal={r.porcao_kcal} />}
                          <span title={t('diet.macrosReviewHint')} style={{ fontSize: fontSizes.xs, color: colors.textSecondary, fontStyle: 'italic' }}>
                            {t('diet.macrosReview')}
                          </span>
                        </div>
                      )}

                      {/* trocas que fazem a receita caber na dieta */}
                      {r.ajustes.length > 0 && (
                        <div
                          data-testid="diet-adjustments"
                          title={r.fora_sem_ajuste != null ? t('diet.adjustHint', { kcal: r.fora_sem_ajuste }) : undefined}
                          style={{ display: 'grid', gap: 4 }}
                        >
                          <span style={{ fontSize: fontSizes.xs, fontWeight: 700, color: colors.textSecondary }}>
                            {t('diet.adjustTitle')}
                          </span>
                          <AdjustPills compact ajustes={r.ajustes} />
                        </div>
                      )}

                      {/* o resto da opção da dieta, comido como prescrito */}
                      {r.complementos.length > 0 && (
                        <div style={{ display: 'grid', gap: 5 }}>
                          <span style={{ fontSize: fontSizes.xs, fontWeight: 700, color: colors.textSecondary }}>
                            {t('diet.complementShort')}
                          </span>
                          <ComplementList complementos={r.complementos} />
                        </div>
                      )}
                    </div>
                    <div style={{
                      display: 'flex', gap: 12, alignItems: 'center',
                      fontSize: fontSizes.xs, color: colors.textSecondary,
                    }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={12} /> {r.time} min
                      </span>
                      {r.calories != null && (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Flame size={12} /> {t('diet.kcalPerRecipePortion', { kcal: r.calories })}
                        </span>
                      )}
                      <ChevronRight size={14} style={{ marginLeft: 'auto' }} />
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}

        <div style={{ marginTop: 24, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button style={ghostBtn} onClick={() => fileRef.current?.click()}>
            {t('diet.updateDiet')}
          </button>
          <button
            style={{ ...ghostBtn, display: 'flex', alignItems: 'center', gap: 6 }}
            onClick={handleRemove}
          >
            <Trash2 size={14} /> {t('diet.remove')}
          </button>
        </div>

        <input
          ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp"
          style={{ display: 'none' }}
          onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = '' }}
        />
      </div>
      <BottomNav />
    </div>
  )
}
