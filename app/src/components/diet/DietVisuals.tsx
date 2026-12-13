import { useTranslation } from 'react-i18next'
import { useAppPreferences } from '@/contexts/AppPreferencesContext'
import type { DietAdjustmentCode } from '@/lib/smartScaling'
import { formatPortions, sortComplements, type DietComplement } from '@/services/dietService'
import { SINGULAR_PLURAL } from '@/lib/portionScaling'

// Ícones 3D gerados pelo Codex (scripts/gerar-icones-dieta.py), WebP 192 px com fundo transparente.
import kcalIcon from '@/assets/dieta/kcal.webp'
import proteinaIcon from '@/assets/dieta/proteina.webp'
import carboidratoIcon from '@/assets/dieta/carboidrato.webp'
import gorduraIcon from '@/assets/dieta/gordura.webp'
import adocanteIcon from '@/assets/dieta/adocante.webp'
import airFryerIcon from '@/assets/dieta/air_fryer.webp'
import menosOleoIcon from '@/assets/dieta/menos_oleo.webp'
import leiteVegetalIcon from '@/assets/dieta/leite_vegetal.webp'
import balancaIcon from '@/assets/dieta/balanca.webp'
import complementoIcon from '@/assets/dieta/complemento.webp'
import ajusteIcon from '@/assets/dieta/ajuste.webp'

export const DIET_ICONS = {
  kcal: kcalIcon,
  proteina: proteinaIcon,
  carboidrato: carboidratoIcon,
  gordura: gorduraIcon,
  balanca: balancaIcon,
  complemento: complementoIcon,
  ajuste: ajusteIcon,
  adocante: adocanteIcon,
  air_fryer: airFryerIcon,
  menos_oleo: menosOleoIcon,
  leite_vegetal: leiteVegetalIcon,
} as const

export type DietIconName = keyof typeof DIET_ICONS

/** Cor de cada macro, a mesma em todas as telas (barra de energia, bolinhas, bordas). */
export function macroColors(theme: string) {
  const dark = theme === 'dark'
  return {
    kcal: dark ? '#F0A07A' : '#D9774B',
    proteina: dark ? '#7FB889' : '#265C3C',
    carboidrato: dark ? '#E8C170' : '#C98A1B',
    gordura: dark ? '#F0A07A' : '#C2603A',
  }
}

export function DietIcon({ name, size = 24, title }: { name: DietIconName; size?: number; title?: string }) {
  return (
    <img
      src={DIET_ICONS[name]} alt={title ?? ''} aria-hidden={title ? undefined : true}
      width={size} height={size} decoding="async"
      style={{ width: size, height: size, objectFit: 'contain', flexShrink: 0, display: 'block' }}
    />
  )
}

const fmt = (n: number | null | undefined, lang: string, d = 0) =>
  n == null ? '' : Number(n).toLocaleString(lang, { maximumFractionDigits: d })

/**
 * De onde vêm as calorias: barra empilhada pela energia de cada macro (P e C x 4, G x 9).
 * Mostra de relance se a receita é mais proteica, mais carboidrato ou mais gordurosa.
 */
export function EnergySplitBar({ p, c, g, height = 8, legend = true }: {
  p: number; c: number; g: number; height?: number; legend?: boolean
}) {
  const { theme, colors, fontSizes } = useAppPreferences()
  const { t } = useTranslation()
  const mc = macroColors(theme)
  const eP = p * 4, eC = c * 4, eG = g * 9
  const tot = eP + eC + eG
  if (tot <= 0) return null
  const parts = [
    { k: 'proteina', v: eP, cor: mc.proteina, label: t('recipeMacros.protein') },
    { k: 'carboidrato', v: eC, cor: mc.carboidrato, label: t('recipeMacros.carbs') },
    { k: 'gordura', v: eG, cor: mc.gordura, label: t('recipeMacros.fat') },
  ]
  return (
    <div data-testid="energy-split">
      <div
        role="img"
        aria-label={parts.map(x => `${x.label} ${Math.round((x.v / tot) * 100)}%`).join(', ')}
        style={{ display: 'flex', height, borderRadius: 999, overflow: 'hidden', background: colors.border, gap: 2 }}
      >
        {parts.map(x => (
          <div key={x.k} style={{ width: `${(x.v / tot) * 100}%`, background: x.cor, minWidth: x.v > 0 ? 3 : 0 }} />
        ))}
      </div>
      {legend && (
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 6, fontSize: fontSizes.xs, color: colors.textSecondary }}>
          {parts.map(x => (
            <span key={x.k} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 8, height: 8, borderRadius: 999, background: x.cor }} />
              {x.label} <strong style={{ color: colors.text }}>{Math.round((x.v / tot) * 100)}%</strong>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

/** Quatro blocos com ícone: kcal, proteína, carboidrato e gordura (página da receita e meta da refeição). */
export function MacroTiles({ kcal, p, c, g, size = 'lg' }: {
  kcal: number; p: number; c: number; g: number; size?: 'lg' | 'sm'
}) {
  const { colors, fontSizes, theme } = useAppPreferences()
  const { t, i18n } = useTranslation()
  const mc = macroColors(theme)
  const lg = size === 'lg'
  const itens: { icon: DietIconName; value: string; unit: string; label: string; cor: string }[] = [
    { icon: 'kcal', value: fmt(kcal, i18n.language), unit: '', label: 'kcal', cor: mc.kcal },
    { icon: 'proteina', value: fmt(p, i18n.language), unit: 'g', label: t('recipeMacros.protein'), cor: mc.proteina },
    { icon: 'carboidrato', value: fmt(c, i18n.language), unit: 'g', label: t('recipeMacros.carbsShort'), cor: mc.carboidrato },
    { icon: 'gordura', value: fmt(g, i18n.language), unit: 'g', label: t('recipeMacros.fat'), cor: mc.gordura },
  ]
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: lg ? 8 : 6 }}>
      {itens.map(i => (
        <div key={i.icon} style={{
          background: colors.surface, border: `1px solid ${colors.border}`, borderRadius: 14,
          padding: lg ? '10px 6px 9px' : '7px 4px 6px', textAlign: 'center',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: lg ? 4 : 2,
          boxShadow: `inset 0 -3px 0 ${i.cor}`,
        }}>
          <DietIcon name={i.icon} size={lg ? 34 : 24} />
          <div style={{ fontSize: lg ? fontSizes.lg : fontSizes.sm, fontWeight: 800, color: colors.text, lineHeight: 1.1 }}>
            {i.value}{i.unit && <span style={{ fontSize: fontSizes.xs, fontWeight: 600, marginLeft: 1 }}>{i.unit}</span>}
          </div>
          <div style={{ fontSize: fontSizes.xs, color: colors.textSecondary, lineHeight: 1.1, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.label}</div>
        </div>
      ))}
    </div>
  )
}

/** Linha compacta do card: kcal em destaque e P/C/G com bolinha de cor. */
export function MacroInline({ kcal, p, c, g }: { kcal: number | null; p: number | null; c: number | null; g: number | null }) {
  const { colors, fontSizes, theme } = useAppPreferences()
  const { t, i18n } = useTranslation()
  const mc = macroColors(theme)
  // mini blocos numa linha só: ícone em cima, número, unidade; faixa inferior na cor do macro
  const bloco = (icon: DietIconName, valor: string, unidade: string, cor: string, k: string, label: string) => (
    <div key={k} title={label} style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, padding: '4px 2px 3px',
      borderRadius: 10, background: colors.surface, border: `1px solid ${colors.border}`,
      boxShadow: `inset 0 -2px 0 ${cor}`, minWidth: 0,
    }}>
      <DietIcon name={icon} size={20} />
      <span style={{ fontSize: fontSizes.xs, fontWeight: 800, color: colors.text, lineHeight: 1.1 }}>
        {valor}<span style={{ fontWeight: 600, fontSize: 10, marginLeft: 1 }}>{unidade}</span>
      </span>
    </div>
  )
  const blocos = [
    kcal != null && bloco('kcal', fmt(kcal, i18n.language), 'kcal', mc.kcal, 'k', 'kcal'),
    p != null && bloco('proteina', fmt(p, i18n.language), 'g', mc.proteina, 'p', t('recipeMacros.protein')),
    c != null && bloco('carboidrato', fmt(c, i18n.language), 'g', mc.carboidrato, 'c', t('recipeMacros.carbs')),
    g != null && bloco('gordura', fmt(g, i18n.language), 'g', mc.gordura, 'g', t('recipeMacros.fat')),
  ].filter(Boolean)
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(blocos.length, 1)}, minmax(0, 1fr))`, gap: 4, maxWidth: blocos.length === 1 ? 80 : undefined }}>
      {blocos}
    </div>
  )
}

/** Calorias da porção da dieta contra as calorias dos alimentos da dieta que ela substitui. */
export function KcalMeter({ kcal, alvo }: { kcal: number; alvo: number }) {
  const { colors, fontSizes, theme } = useAppPreferences()
  const { t } = useTranslation()
  if (!alvo || alvo <= 0) return null
  const pct = Math.min(kcal / alvo, 1.3)
  const dentro = kcal <= alvo * 1.1
  const cor = dentro ? macroColors(theme).proteina : '#B45309'
  return (
    <div title={t('diet.kcalMeterHint', { kcal, alvo })} data-testid="kcal-meter">
      <div style={{ position: 'relative', height: 6, borderRadius: 999, background: colors.border }}>
        <div style={{ position: 'absolute', inset: 0, width: `${(pct / 1.3) * 100}%`, borderRadius: 999, background: cor }} />
        {/* marca da meta */}
        <div style={{ position: 'absolute', top: -3, bottom: -3, left: `${100 / 1.3}%`, width: 2, borderRadius: 2, background: colors.text, opacity: 0.55 }} />
      </div>
      <div style={{ fontSize: fontSizes.xs, color: colors.textSecondary, marginTop: 4 }}>
        {t('diet.kcalMeter', { kcal, alvo })}
      </div>
    </div>
  )
}

/** Ajustes de preparo como pílulas com ícone: "Adoçante −22". O toque mostra a troca completa. */
export function AdjustPills({ ajustes, compact }: {
  ajustes: { codigo: DietAdjustmentCode; nome?: string; economia_kcal?: number }[]; compact?: boolean
}) {
  const { fontSizes, theme } = useAppPreferences()
  const { t, i18n } = useTranslation()
  if (!ajustes.length) return null
  const dark = theme === 'dark'
  return (
    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
      {ajustes.map(a => (
        <span
          key={a.codigo + (a.nome ?? '')}
          title={a.nome ? t(`diet.adjust.${a.codigo}`, { nome: a.nome.toLocaleLowerCase(i18n.language) }) : undefined}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 4, padding: compact ? '2px 8px 2px 3px' : '4px 10px 4px 4px',
            borderRadius: 999, fontSize: fontSizes.xs, fontWeight: 700,
            background: dark ? '#3A2A14' : '#FEF3C7', color: dark ? '#FCD9A0' : '#92400E',
            border: `1px solid ${dark ? '#5C4320' : '#FDE68A'}`,
          }}
        >
          <DietIcon name={a.codigo} size={compact ? 18 : 22} />
          {t(`diet.adjustShort.${a.codigo}`)}
          {a.economia_kcal ? <span style={{ fontWeight: 600, opacity: 0.8 }}>−{a.economia_kcal}</span> : null}
        </span>
      ))}
    </div>
  )
}

/** Caloria sozinha (receita com macros em revisão): chama + número + kcal numa pílula só. */
export function KcalChip({ kcal }: { kcal: number }) {
  const { colors, fontSizes, theme } = useAppPreferences()
  const { t, i18n } = useTranslation()
  return (
    <span
      title={t('diet.kcalChip', { kcal })}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 10px 3px 5px', borderRadius: 999,
        background: colors.surface, border: `1px solid ${colors.border}`,
        boxShadow: `inset 0 -2px 0 ${macroColors(theme).kcal}`, whiteSpace: 'nowrap',
      }}
    >
      <DietIcon name="kcal" size={20} />
      <span style={{ fontSize: fontSizes.sm, fontWeight: 800, color: colors.text, lineHeight: 1 }}>
        {fmt(kcal, i18n.language)}
      </span>
      <span style={{ fontSize: fontSizes.xs, fontWeight: 600, color: colors.textSecondary, lineHeight: 1 }}>kcal</span>
    </span>
  )
}

/** "Arroz, Feijão ou Batata": a lista inteira, sem cortar. */
function joinOr(nomes: string[], ou: string): string {
  if (nomes.length <= 1) return nomes[0] ?? ''
  return `${nomes.slice(0, -1).join(', ')} ${ou} ${nomes[nomes.length - 1]}`
}

function complementIcon(c: DietComplement): DietIconName {
  if (c.reforco || c.tipo === 'proteina') return 'proteina'
  if (c.tipo === 'carboidrato') return 'carboidrato'
  return 'complemento'
}

/** Texto de um complemento, completo: "Mais 70 g de Salmão" ou "200 g de Arroz, Feijão ou Batata". */
export function useComplementText() {
  const { t, i18n } = useTranslation()
  return (c: DietComplement) => {
    if (c.reforco) {
      return {
        titulo: t('diet.complementReforco', { g: c.quantidade ?? 0, nome: c.alternativas[0] }),
        dica: c.proteina_g != null && c.kcal != null
          ? t('diet.complementReforcoHint', { p: c.proteina_g, kcal: c.kcal }) : undefined,
      }
    }
    const nomes = joinOr(c.alternativas, t('diet.complementOr'))
    if (c.quantidade == null) return { titulo: nomes }
    const unidade = c.unidade
      ? (c.quantidade > 1 ? (SINGULAR_PLURAL[c.unidade.toLowerCase()] ?? c.unidade) : c.unidade)
      : ''
    const qtd = `${formatPortions(c.quantidade, i18n.language)}${unidade ? ` ${unidade}` : ''}`
    return { titulo: unidade ? t('diet.complementItem', { qtd, nome: nomes }) : `${qtd} ${nomes}` }
  }
}

/**
 * O que falta na refeição. No card é uma lista compacta, sempre inteira (nada de reticências);
 * na receita cada item tem "Vou incluir" para a pessoa confirmar antes de cozinhar.
 */
export function ComplementList({ complementos, checked, onToggle }: {
  complementos: DietComplement[]
  checked?: boolean[]
  onToggle?: (i: number) => void
}) {
  const { colors, fontSizes, theme } = useAppPreferences()
  const { t } = useTranslation()
  const texto = useComplementText()
  const lista = sortComplements(complementos)
  if (!lista.length) return null
  const checavel = !!onToggle
  const dark = theme === 'dark'
  return (
    <ul data-testid="diet-complements" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: checavel ? 8 : 5 }}>
      {/* no celular fica só a caixinha, para o texto do alimento ter a largura toda */}
      {checavel && <style>{'@media (max-width: 480px) { .complement-confirm-label { display: none; } }'}</style>}
      {lista.map((c, i) => {
        const { titulo, dica } = texto(c)
        const ok = !!checked?.[i]
        const conteudo = (
          <>
            <DietIcon name={complementIcon(c)} size={checavel ? 30 : 20} />
            <span style={{ display: 'grid', gap: 1, minWidth: 0, flex: 1, textAlign: 'left' }}>
              <strong style={{ fontSize: checavel ? fontSizes.sm : fontSizes.xs, color: colors.text, lineHeight: 1.3, overflowWrap: 'anywhere' }}>
                {titulo}
              </strong>
              {dica && (
                <span style={{ fontSize: fontSizes.xs, color: colors.textSecondary, lineHeight: 1.3 }}>{dica}</span>
              )}
            </span>
          </>
        )
        if (!checavel) {
          return <li key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>{conteudo}</li>
        }
        return (
          <li key={i}>
            <button
              type="button"
              role="checkbox"
              aria-checked={ok}
              aria-label={`${titulo}. ${t('diet.complementConfirm')}`}
              onClick={() => onToggle?.(i)}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', cursor: 'pointer',
                borderRadius: 14, font: 'inherit',
                background: ok ? (dark ? '#1E3326' : '#E8F3EC') : colors.surface,
                border: `1.5px solid ${ok ? colors.primary : colors.border}`,
              }}
            >
              {conteudo}
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0,
                fontSize: fontSizes.xs, fontWeight: 700, color: ok ? colors.primary : colors.textSecondary,
              }}>
                <span aria-hidden style={{
                  width: 20, height: 20, borderRadius: 6, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  border: `2px solid ${ok ? colors.primary : colors.border}`, background: ok ? colors.primary : 'transparent',
                  color: dark ? '#10241A' : '#fff', fontSize: 13, fontWeight: 900, lineHeight: 1,
                }}>{ok ? '✓' : ''}</span>
                <span className="complement-confirm-label">{t('diet.complementConfirm')}</span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
