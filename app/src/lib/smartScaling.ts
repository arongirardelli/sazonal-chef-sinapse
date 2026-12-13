// Escala "de cozinha": a conta proporcional de portionScaling.ts, corrigida pelo
// que muda de verdade quando a receita encolhe ou cresce.
//
// Regras (todas visíveis ao usuário por uma nota curta no ingrediente):
//  - Ovo, folha de louro, canela em pau, ramo: inteiro, no mínimo 1.
//  - Óleo de fritura (400 g/ml ou mais, ou "para fritar"): não escala, depende da panela.
//  - Gordura para refogar/untar: nunca abaixo de 1 colher de chá.
//  - Sal e especiarias: ao aumentar mais de 1,5x, sobem menos que o resto (fator^0,8)
//    e o usuário prova e ajusta; ao diminuir, o mínimo é 1 pitada.
// Nada disso mexe em caloria: a caloria e os macros são por porção, calculados no banco.
import type { StructuredIngredient } from '@/types/supabase'
import { formatIngredientForRecipe } from '@/lib/recipeFormatter'
import { formatScaledIngredient, formatQuantity, SINGULAR_PLURAL, PLURAL_SINGULAR } from '@/lib/portionScaling'

export type ScalingNote =
  | 'egg' | 'whole' | 'fryOil' | 'minFat' | 'seasonUp' | 'pinch'

export interface ScaledIngredient {
  text: string
  note?: ScalingNote
  /** Quantidade exata da conta, para a nota do arredondamento ("a conta dá 1,4"). */
  exact?: string
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()

const RE_OVO = /\b(ovos?|huevos?|gemas?|claras?|yemas?)\b/
const RE_INTEIRO = /\b(louro|laurel|canela em pau|canela en rama|pau de canela|cravos?|anis estrelado|ramos?|ramitas?)\b/
const RE_GORDURA = /\b(oleo|aceite|azeite|manteiga|mantequilla|banha|gordura|ghee)\b/
const RE_TEMPERO = /\b(sal|pimenta|pimienta|cominho|comino|paprica|pimenton|oregano|noz[- ]moscada|nuez moscada|curry|acafrao|curcuma|colorau|chimichurri|tempero|condimento|ervas|hierbas|canela em po|canela en polvo|gengibre em po|cravo em po)\b/
const RE_FRITAR = /(fritar|fritura|freir|imersao|para fritar)/

function unitKind(unit: string): 'cha' | 'sopa' | 'massa' | 'outra' {
  const u = norm(unit)
  if (/^(colher(es)? de cha|cucharaditas?)$/.test(u)) return 'cha'
  if (/^(colher(es)? de sopa|cucharadas?)$/.test(u)) return 'sopa'
  if (/^(g|gramas?|ml|mililitros?)$/.test(u)) return 'massa'
  return 'outra'
}

const TERMOS: Record<'pt' | 'es', { pinch: string; tsp: string; of: string }> = {
  pt: { pinch: 'pitada', tsp: 'colher de chá', of: 'de' },
  es: { pinch: 'pizca', tsp: 'cucharadita', of: 'de' },
}

function texto(ing: StructuredIngredient, qtd: string, unidade: string, locale: string): string {
  const { of } = TERMOS[locale.startsWith('es') ? 'es' : 'pt']
  return formatIngredientForRecipe({ ...ing, display: `${qtd} ${unidade} ${of} ${ing.name}`, household_display: undefined })
}

/** Texto do ingrediente para `fator` vezes a receita, com as correções de cozinha. */
export function scaleIngredientSmart(ing: StructuredIngredient, fator: number, locale = 'pt-BR'): ScaledIngredient {
  const q = Number(ing.quantity)
  const unit = String(ing.unit ?? '')
  if (!fator || Math.abs(fator - 1) < 1e-9 || !Number.isFinite(q) || q <= 0 || /gosto/i.test(unit)) {
    return { text: formatScaledIngredient(ing, fator || 1, locale) }
  }
  const nome = norm(`${ing.name} ${ing.display ?? ''}`)
  const kind = unitKind(unit)
  const exata = q * fator
  const exact = formatQuantity(exata, unit, locale)
  const termos = TERMOS[locale.startsWith('es') ? 'es' : 'pt']

  // óleo de fritura: o volume depende da panela, não da porção
  if (RE_GORDURA.test(nome) && (RE_FRITAR.test(nome) || (kind === 'massa' && q >= 400) || /^(l|litros?)$/i.test(unit.trim()))) {
    return { text: formatScaledIngredient(ing, 1, locale), note: 'fryOil' }
  }

  // contáveis que não se dividem bem
  const contavel = RE_OVO.test(nome) && kind === 'outra'
  const inteiro = RE_INTEIRO.test(nome) && kind === 'outra'
  if (contavel || inteiro) {
    const n = Math.max(1, Math.round(exata))
    const arredondou = Math.abs(n - exata) / exata > 0.1
    return {
      text: formatScaledIngredient(ing, n / q, locale),
      note: arredondou ? (contavel ? 'egg' : 'whole') : undefined,
      exact: arredondou ? exact : undefined,
    }
  }

  // sal e especiarias
  if (RE_TEMPERO.test(nome) && (kind === 'cha' || kind === 'sopa' || kind === 'outra')) {
    const emCha = kind === 'sopa' ? exata * 3 : kind === 'cha' ? exata : null
    if (emCha != null && emCha < 0.25) {
      return { text: texto(ing, '1', termos.pinch, locale), note: 'pinch', exact }
    }
    if (fator > 1.5) {
      return { text: formatScaledIngredient(ing, Math.pow(fator, 0.8), locale), note: 'seasonUp' }
    }
  }

  // gordura de refogar/untar: o fundo da panela pede um mínimo
  if (RE_GORDURA.test(nome) && (kind === 'cha' || kind === 'sopa')) {
    const emCha = kind === 'sopa' ? exata * 3 : exata
    if (emCha < 1) return { text: texto(ing, '1', termos.tsp, locale), note: 'minFat', exact }
  }

  // fração pequena de colher de sopa lê melhor em colher de chá (1 de sopa = 3 de chá)
  if (kind === 'sopa' && exata < 0.5) {
    return { text: texto(ing, formatQuantity(exata * 3, termos.tsp, locale), termos.tsp, locale) }
  }

  return { text: formatScaledIngredient(ing, fator, locale) }
}

// ---------------------------------------------------------------------------
// Ajustes da dieta (calculados no banco pela sugestão; aqui só se acha o ingrediente)

export type DietAdjustmentCode = 'adocante' | 'air_fryer' | 'menos_oleo' | 'leite_vegetal'

const RE_ACUCAR = /\b(acucar|acucar mascavo|mel|azucar|miel)\b/
const RE_LEITE_COCO = /\b(leite de coco|leche de coco)\b/

/** Qual dos ajustes da sugestão vale para este ingrediente (ou nenhum). */
export function adjustmentFor(ing: StructuredIngredient, codigos: DietAdjustmentCode[] | undefined): DietAdjustmentCode | undefined {
  if (!codigos?.length) return undefined
  const nome = norm(ing.name)
  if (codigos.includes('adocante') && RE_ACUCAR.test(nome) && !/adocante|endulzante/.test(nome)) return 'adocante'
  if (codigos.includes('leite_vegetal') && RE_LEITE_COCO.test(nome)) return 'leite_vegetal'
  if (RE_GORDURA.test(nome) && !RE_LEITE_COCO.test(nome)) {
    if (codigos.includes('air_fryer')) return 'air_fryer'
    if (codigos.includes('menos_oleo')) return 'menos_oleo'
  }
  return undefined
}

// ---------------------------------------------------------------------------
// Modo de preparo

const RE_MEDIDA_PASSO =
  /(\d+(?:[.,]\d+)?|[½¼¾])(\s*)(xícaras?|xicaras?|colheres? de (?:sopa|chá|cha|sobremesa)|colher(?:es)?|ml|g|gramas?|litros?|tazas?|cucharadas?|cucharaditas?)(?=[\s,.;)]|$)/gi

const FRAC: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75 }

/**
 * Escala as quantidades citadas no passo ("junte 2 xícaras de água").
 * Tempo, temperatura e tamanho de pedaço não mudam com a porção e não são tocados.
 */
export function scaleStepText(line: string, fator: number, locale = 'pt-BR'): string {
  if (!fator || Math.abs(fator - 1) < 1e-9) return line
  return line.replace(RE_MEDIDA_PASSO, (_m, num: string, esp: string, unidade: string) => {
    const v = FRAC[num] ?? Number(num.replace(',', '.'))
    if (!Number.isFinite(v)) return _m
    const nova = v * fator
    const u = unidade.toLowerCase()
    const chave = Object.keys(SINGULAR_PLURAL).concat(Object.keys(PLURAL_SINGULAR)).find(k => k === u.replace('xicara', 'xícara'))
    let unidadeFinal = unidade
    if (chave) {
      if (nova <= 1 && PLURAL_SINGULAR[chave]) unidadeFinal = PLURAL_SINGULAR[chave]
      if (nova > 1 && SINGULAR_PLURAL[chave]) unidadeFinal = SINGULAR_PLURAL[chave]
    }
    return `${formatQuantity(nova, unidade, locale)}${esp}${unidadeFinal}`
  })
}

export type CookingNote = 'oven' | 'pressure' | 'pan' | 'boil' | 'leavened' | 'meatSafety' | 'reduce'

/**
 * O que muda no preparo com outra quantidade, pelo que os passos pedem.
 * Só entra quando a quantidade muda; a ordem é a de importância.
 */
export function cookingNotes(instructions: string[] | undefined, ingredientes: StructuredIngredient[] | undefined,
  fator: number): CookingNote[] {
  if (!fator || Math.abs(fator - 1) < 0.05) return []
  const passos = norm((instructions || []).join(' '))
  const ings = norm((ingredientes || []).map(i => i.name).join(' '))
  const notas: CookingNote[] = []
  const tem = (re: RegExp) => re.test(passos)

  if (/\b(fermento|levadura|polvilho doce)\b/.test(ings) && tem(/\b(forno|horno|asse|hornee)\b/) && fator < 0.5) notas.push('leavened')
  if (tem(/\b(forno|horno|asse|assar|hornee|hornear)\b/)) notas.push('oven')
  if (tem(/\b(pressao|presion|olla a presion)\b/)) notas.push('pressure')
  if (/\b(frango|pollo|carne|bovina|porco|cerdo|suina|costela|linguica|peixe|pescado|carne moida)\b/.test(ings)) notas.push('meatSafety')
  if (tem(/\b(frite|fritar|grelhe|grelhar|sele|selar|doure|dourar|refogue|refogar|saltee|dore|frigideira|sarten)\b/)) notas.push('pan')
  if (tem(/\b(ferva|ferver|cozinhe|cozinhar|hierva|cocine|agua fervente|agua hirviendo)\b/)) notas.push('boil')
  if (tem(/\b(reduza|reduzir|reduzca|engrossar|espesar|ate engrossar|hasta espesar)\b/)) notas.push('reduce')
  return notas
}
