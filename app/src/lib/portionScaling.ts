// Escala de porções da receita: recalcula quantidades e medidas caseiras na hora,
// sem tocar no dado salvo. A caloria por porção não muda (é por porção); o total muda.
import type { StructuredIngredient } from '@/types/supabase'
import { formatIngredientForRecipe } from '@/lib/recipeFormatter'

const FRACOES: [number, string][] = [[0.25, '¼'], [0.5, '½'], [0.75, '¾']]

export const SINGULAR_PLURAL: Record<string, string> = {
  'colher de sopa': 'colheres de sopa', 'colher de chá': 'colheres de chá',
  'colher de café': 'colheres de café', 'colher de sobremesa': 'colheres de sobremesa',
  'xícara': 'xícaras', 'copo': 'copos', 'unidade': 'unidades', 'dente': 'dentes',
  'folha': 'folhas', 'ramo': 'ramos', 'fatia': 'fatias', 'lata': 'latas', 'pacote': 'pacotes',
  'pitada': 'pitadas', 'maço': 'maços', 'pequena': 'pequenas', 'média': 'médias', 'grande': 'grandes',
  'pequeno': 'pequenos', 'médio': 'médios', 'scoop': 'scoops', 'filé': 'filés', 'posta': 'postas',
  // es-419
  'cucharada': 'cucharadas', 'cucharadita': 'cucharaditas', 'taza': 'tazas', 'diente': 'dientes',
  'rebanada': 'rebanadas', 'pizca': 'pizcas', 'hoja': 'hojas', 'ramita': 'ramitas',
}
export const PLURAL_SINGULAR: Record<string, string> = Object.fromEntries(Object.entries(SINGULAR_PLURAL).map(([s, p]) => [p, s]))

function isMass(unit: string): boolean {
  return /^(g|ml|gramas?|mililitros?)$/i.test(unit.trim())
}

/** Quantidade legível: gramas arredondadas, medidas caseiras em quartos (1½, ¾). */
export function formatQuantity(q: number, unit: string, locale = 'pt-BR'): string {
  if (!Number.isFinite(q) || q <= 0) return '0'
  const u = unit.trim().toLowerCase()
  if (isMass(u)) {
    const r = q >= 100 ? Math.round(q / 5) * 5 : q >= 10 ? Math.round(q) : Math.round(q * 2) / 2
    return r.toLocaleString(locale, { maximumFractionDigits: 1, useGrouping: false })
  }
  if (u === 'kg' || u === 'l') return q.toLocaleString(locale, { maximumFractionDigits: 2, useGrouping: false })
  // coisa contável (ovo, dente, fatia, unidade): meio é o menor pedaço que faz sentido
  if (!u || /^(unidades?|dentes?|fatias?|fil[eé]s?|postas?|latas?|pacotes?|folhas?|ramos?|grandes?|m[eé]di[oa]s?|pequen[oa]s?|scoops?)$/.test(u)) {
    const metades = Math.max(1, Math.round(q * 2))
    const inteiro = Math.floor(metades / 2)
    const meio = metades % 2 ? '½' : ''
    return inteiro === 0 ? meio : `${inteiro}${meio}`
  }
  const quartos = Math.max(1, Math.round(q * 4))
  const inteiro = Math.floor(quartos / 4)
  const resto = (quartos % 4) / 4
  const frac = FRACOES.find(([v]) => v === resto)?.[1] ?? ''
  if (inteiro === 0) return frac
  return `${inteiro}${frac}`
}

function trocarPluralidade(texto: string, de: number, para: number): string {
  const virouPlural = de <= 1 && para > 1
  const virouSingular = de > 1 && para <= 1
  if (!virouPlural && !virouSingular) return texto
  const mapa = virouPlural ? SINGULAR_PLURAL : PLURAL_SINGULAR
  // a unidade mais longa primeiro ("colher de sopa" antes de "colher")
  for (const chave of Object.keys(mapa).sort((a, b) => b.length - a.length)) {
    // só a unidade logo depois do número ("2 fatias de pão"), não uma palavra solta no fim ("em fatias")
    const re = new RegExp(`^(\\S+\\s+)${chave.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s|$)`, 'i')
    if (re.test(texto)) return texto.replace(re, (_m, pre) => `${pre}${mapa[chave]}`)
  }
  // sem unidade no texto ("2 Ovos inteiros"): concorda as palavras logo depois do número
  const m = texto.match(/^(\S+\s)(.*?)(\s(?:de|del|da|do|em|com|sem|para|en|con|sin)\s.*)?$/i)
  if (!m) return texto
  const [, num, nome, resto = ''] = m
  const palavras = nome.split(' ').map((w) => {
    if (virouSingular && /ões$/i.test(w)) return w.replace(/ões$/i, 'ão')
    if (virouSingular && /ães$/i.test(w)) return w.replace(/ães$/i, 'ão')
    if (virouSingular && /eses$/i.test(w)) return w.replace(/eses$/i, 'ês')
    if (virouSingular && /[aeo]s$/i.test(w) && !/[õã]es$/i.test(w)) return w.slice(0, -1)
    if (virouPlural && /ão$/i.test(w)) return w.replace(/ão$/i, 'ões')
    if (virouPlural && /[aeo]$/i.test(w)) return `${w}s`
    return w
  })
  return `${num}${palavras.join(' ')}${resto}`
}

const NUMERO_INICIAL = /^\s*(\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?|[½¼¾⅓⅔]|\d+\s*[½¼¾])\s*/

/** Escala uma medida caseira do tipo "aprox. 24g" ou "aprox. 2 unidades". */
function escalarTextoCaseiro(texto: string, fator: number, locale: string): string {
  return texto.replace(/\d+(?:[.,]\d+)?/g, (n) => {
    const v = Number(n.replace(',', '.')) * fator
    const r = v >= 20 ? Math.round(v) : Math.round(v * 2) / 2
    return r.toLocaleString(locale, { maximumFractionDigits: 1 })
  })
}

/** Texto do ingrediente para `fator` vezes a quantidade original. */
export function formatScaledIngredient(ing: StructuredIngredient, fator: number, locale = 'pt-BR'): string {
  if (!fator || Math.abs(fator - 1) < 1e-9) return formatIngredientForRecipe(ing)
  const q = Number(ing.quantity)
  const unit = String(ing.unit ?? '')
  if (!Number.isFinite(q) || q <= 0 || /gosto/i.test(unit)) return formatIngredientForRecipe(ing)

  let nova = q * fator
  let unidade = unit
  // menos de 1 kg ou 1 litro lê melhor em gramas ou mililitros ("285 g", não "0,28 kg")
  if (/^(kg|l|litros?)$/i.test(unit.trim()) && nova < 1) {
    const ml = !/^kg$/i.test(unit.trim())
    nova = nova * 1000
    unidade = ml ? 'ml' : 'g'
    const resto = (ing.display || '').replace(/^\s*\d+(?:[.,]\d+)?\s*(kg|l|litros?)\b\s*/i, '')
    const display = `${formatQuantity(nova, unidade, locale)} ${unidade} ${/^de\s/i.test(resto) ? resto : `de ${ing.name}`}`.replace(/\s+/g, ' ')
    return formatIngredientForRecipe({ ...ing, quantity: nova, unit: unidade, display, household_display: undefined })
  }
  const qTexto = formatQuantity(nova, unidade, locale)
  // a pluralidade segue o número que aparece na tela ("1 dente", mesmo que a conta dê 1,02)
  const mostrado = Number(qTexto.replace(',', '.').replace(/^(\d*)([½¼¾])$/, (_m, i, f) => String((Number(i) || 0) + ({ '½': 0.5, '¼': 0.25, '¾': 0.75 } as Record<string, number>)[f])))
  const paraPlural = Number.isFinite(mostrado) ? mostrado : nova

  let display: string | undefined
  if (ing.display && NUMERO_INICIAL.test(ing.display)) {
    display = trocarPluralidade(ing.display.replace(NUMERO_INICIAL, `${qTexto} `), q, paraPlural)
  } else {
    // sem display, ou display sem número no começo: monta a partir dos campos estruturados
    const u = paraPlural > 1 ? (SINGULAR_PLURAL[unit] ?? unit) : (PLURAL_SINGULAR[unit] ?? unit)
    display = `${qTexto} ${u} de ${ing.name}`.replace(/\s+/g, ' ')
  }

  const household = ing.household_display ? escalarTextoCaseiro(ing.household_display, fator, locale) : undefined
  return formatIngredientForRecipe({ ...ing, quantity: nova, display, household_display: household })
}
