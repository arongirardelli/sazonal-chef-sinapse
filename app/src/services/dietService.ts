import { supabase } from '@/integrations/supabase'
import type { Recipe } from '@/types/supabase'
import { localizeRecipeList } from '@/services/recipeLocalization'
import { recipeMarketFilter } from '@/services/menuService'
import i18n from '@/i18n'

/**
 * Item de uma refeição prescrita.
 * `alternatives` são os alimentos que o nutricionista autorizou para aquela linha.
 * O motor casa receitas por alimento (contenção). Desde 01/12/2026 `quantity`/`unit`
 * também calculam os macros-alvo da opção e a porção ajustada à dieta; item sem
 * quantidade só fica fora dessa conta, nunca reprova a dieta.
 */
export interface DietItem {
  quantity: number | null
  unit: string | null
  alternatives: string[]
  free_amount: boolean
  raw: string
}

export interface DietMeal {
  label: string
  time: string | null
  options: { items: DietItem[] }[]
}

export interface ParsedDiet {
  meals: DietMeal[]
}

export interface SuggestedRecipe
  extends Pick<Recipe, 'id' | 'title' | 'category' | 'diet' | 'time' | 'difficulty' | 'calories' | 'image_url' | 'rating'> {
  preparation_style: 'leve' | 'moderado'
  /** 'especifico' = usa o alimento exato da dieta; 'generico' = mesmo grupo alimentar */
  match_type: 'especifico' | 'generico'
  /**
   * kcal da porção da dieta que ficam fora do prescrito (ingrediente fora da dieta ou alimento da dieta
   * acima da quantidade), já com os ajustes de preparo aplicados. Máx. 50.
   */
  outside_kcal?: number
}

/** Item da opção da refeição que a receita não cobre: a pessoa come como prescrito. */
export interface DietComplement {
  quantidade: number | null
  unidade: string | null
  alternativas: string[]
  tipo: 'carboidrato' | 'proteina' | 'outro'
  /** true quando a receita já cobre parte do item e a quantidade é só o que falta. */
  parcial?: boolean
  /**
   * Proteína coberta em parte: em vez de outra carne ao lado, aumenta a proteína da própria
   * receita. `alternativas[0]` é o ingrediente da receita, `quantidade` em gramas (peso pronto).
   */
  reforco?: boolean
  /** Proteína que o reforço repõe (g). */
  proteina_g?: number
  /** Caloria do reforço (tabela, não estimada). */
  kcal?: number
}

/** Ordem de leitura: reforço da proteína, carboidrato, depois o resto. */
export function sortComplements(cs: DietComplement[]): DietComplement[] {
  const peso = (c: DietComplement) => (c.reforco ? 0 : c.tipo === 'proteina' ? 1 : c.tipo === 'carboidrato' ? 2 : 3)
  return [...cs].sort((a, b) => peso(a) - peso(b))
}

/** Complementos na URL da receita (compacto), para a página lembrar o que falta na refeição. */
export function encodeComplements(cs: DietComplement[]): string {
  return JSON.stringify(cs.map(c => [c.quantidade, c.unidade, c.alternativas, c.tipo, c.reforco ? 1 : 0, c.proteina_g ?? null, c.kcal ?? null]))
}

export function decodeComplements(s: string | null): DietComplement[] {
  if (!s) return []
  try {
    const arr = JSON.parse(s)
    if (!Array.isArray(arr)) return []
    return arr.filter(Array.isArray).map(([quantidade, unidade, alternativas, tipo, reforco, proteina_g, kcal]) => ({
      quantidade: typeof quantidade === 'number' ? quantidade : null,
      unidade: typeof unidade === 'string' ? unidade : null,
      alternativas: Array.isArray(alternativas) ? alternativas.map(String) : [],
      tipo: tipo === 'proteina' || tipo === 'carboidrato' ? tipo : 'outro',
      reforco: reforco === 1,
      proteina_g: typeof proteina_g === 'number' ? proteina_g : undefined,
      kcal: typeof kcal === 'number' ? kcal : undefined,
    })).filter(c => c.alternativas.length > 0)
  } catch {
    return []
  }
}

/** Troca de preparo que faz a receita caber na dieta (valores das tabelas, nunca estimados). */
export type DietAdjustmentCode = 'adocante' | 'air_fryer' | 'menos_oleo' | 'leite_vegetal'
export interface DietAdjustment {
  codigo: DietAdjustmentCode
  /** Nome do ingrediente da receita ("Açúcar", "Óleo de coco"). */
  nome: string
  /** kcal a menos na refeição da dieta. */
  economia_kcal: number
}

/** Como cada alimento da dieta aparece na porção da dieta da receita. */
export interface DietEquivalence {
  grupo: string
  item: string
  g_prescrito: number
  g_receita: number
  /** g_receita / g_prescrito */
  cobertura: number
}

/** Sugestão do motor v2 (suggest_recipes_for_diet_meal). */
/** Alimento da dieta que define a porção da receita (equivalência). */
export interface DietAnchor {
  grupo: string
  item: string
  quantidade: number | null
  unidade: string | null
  g_prescrito: number
  g_receita_porcao: number
}

/** Nome curto do item da dieta: "Carne vermelha: patinho, ..." vira "Carne vermelha". */
export function anchorLabel(item: string): string {
  return item.split(/[:(]/)[0].replace(/[.,;\s]+$/, '').trim()
}

/** Link da receita aberta a partir da dieta, já na porção da dieta. */
export function dietRecipeQuery(r: Pick<DietSuggestion, 'porcoes_dieta' | 'porcao_origem' | 'ancora' | 'ajustes'
  | 'macros_verificados' | 'porcao_kcal' | 'porcao_proteina' | 'porcao_carboidrato' | 'porcao_gordura'>
  & { complementos?: DietComplement[] }): string {
  const cs = r.complementos || []
  if (r.porcao_origem !== 'dieta' || !r.ancora) {
    return cs.length ? `?${new URLSearchParams({ cp: encodeComplements(sortComplements(cs)) }).toString()}` : ''
  }
  const q = new URLSearchParams({
    porcao_dieta: String(r.porcoes_dieta),
    ancora: anchorLabel(r.ancora.item),
    g: String(r.ancora.g_prescrito),
    gr: String(r.ancora.g_receita_porcao),
  })
  if (cs.length) q.set('cp', encodeComplements(sortComplements(cs)))
  const codigos = Array.from(new Set((r.ajustes || []).map(a => a.codigo)))
  if (codigos.length) q.set('aj', codigos.join(','))
  // macros da refeição já com os ajustes: a página da receita mostra os mesmos números do card
  if (r.macros_verificados && r.porcao_kcal != null) {
    q.set('mk', String(r.porcao_kcal))
    q.set('mp', String(r.porcao_proteina ?? 0))
    q.set('mc', String(r.porcao_carboidrato ?? 0))
    q.set('mg', String(r.porcao_gordura ?? 0))
  }
  return `?${q.toString()}`
}

export interface DietSuggestion extends SuggestedRecipe {
  /** Índice da opção da refeição ("Opção A" = 0) em que a receita cabe inteira. */
  opcao: number
  /** false quando a opção prescreve carboidrato e a receita não traz nenhum. */
  cobre_carboidrato: boolean
  /**
   * Porções da receita que melhor encaixam todos os alimentos da opção, pesados pela caloria
   * (passos de 0,05, entre 0,25 e 4; nenhum alimento passa de 2x o peso prescrito).
   */
  porcoes_dieta: number
  /** De onde veio a porção: o alimento da dieta e os gramas (cozidos) prescritos e por porção da receita. */
  ancora: DietAnchor | null
  /** 'dieta' = calculada pela quantidade prescrita; 'receita' = 1 porção (sem quantidade na dieta). */
  porcao_origem: 'dieta' | 'receita'
  porcao_kcal: number | null
  /** Macros da porção ajustada. Nulos quando os macros da receita ainda não estão verificados. */
  porcao_proteina: number | null
  porcao_carboidrato: number | null
  porcao_gordura: number | null
  macros_verificados: boolean
  alvo_kcal: number | null
  alvo_proteina: number | null
  alvo_carboidrato: number | null
  alvo_gordura: number | null
  complementos: DietComplement[]
  /** Trocas de preparo que a conta já descontou (porcao_kcal, macros e outside_kcal). */
  ajustes: DietAdjustment[]
  /** Caloria fora da dieta se a receita for feita como está, sem os ajustes. */
  fora_sem_ajuste: number | null
  equivalencia: DietEquivalence[]
}

/** Macros-alvo de uma opção da refeição, calculados pelas quantidades da dieta. */
export interface MealTarget {
  opcao: number
  kcal: number
  proteina: number
  carboidrato: number
  gordura: number
  itens_com_quantidade: number
  itens_sem_quantidade: number
  termos_sem_tabela: string[]
}

export type DietProfile = 'onivora' | 'vegetariana' | 'vegana' | null

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result || '')
      const comma = result.indexOf(',')
      resolve(comma >= 0 ? result.slice(comma + 1) : result)
    }
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'))
    reader.readAsDataURL(file)
  })
}

/**
 * Envia a dieta (PDF ou foto) para extração.
 * O arquivo não é armazenado — só a estrutura extraída é persistida.
 */
export async function uploadAndParseDiet(file: File): Promise<ParsedDiet> {
  const fileBase64 = await fileToBase64(file)
  const { data, error } = await supabase.functions.invoke('parse-diet', {
    body: { fileBase64, mimeType: file.type },
  })

  if (error) {
    // A função devolve mensagem amigável no corpo; tenta recuperá-la antes do genérico.
    const ctx = (error as { context?: Response }).context
    if (ctx && typeof ctx.json === 'function') {
      try {
        const body = await ctx.json()
        if (body?.error) throw new Error(body.error)
      } catch (parseErr) {
        if (parseErr instanceof Error && parseErr.message && !/JSON/i.test(parseErr.message)) throw parseErr
      }
    }
    throw new Error('Não conseguimos ler esta dieta. Tente o PDF original ou uma foto mais nítida.')
  }

  if (!data?.diet) throw new Error('Resposta inesperada ao processar a dieta.')
  return data.diet as ParsedDiet
}

/** Dieta já interpretada do usuário logado, ou null se ainda não subiu nenhuma. */
export async function getUserDiet(userId: string): Promise<ParsedDiet | null> {
  const { data, error } = await supabase
    .from('user_diets')
    .select('parsed')
    .eq('user_id', userId)
    .maybeSingle()
  if (error || !data?.parsed) return null
  return data.parsed as ParsedDiet
}

export async function deleteUserDiet(userId: string): Promise<void> {
  const { error } = await supabase.from('user_diets').delete().eq('user_id', userId)
  if (error) throw error
}

/** Todos os alimentos autorizados em uma refeição (todas as opções e itens). */
export function authorizedFoods(meal: DietMeal): string[] {
  const foods = new Set<string>()
  meal.options.forEach(option =>
    option.items.forEach(item => item.alternatives.forEach(a => foods.add(a))),
  )
  return [...foods]
}

/**
 * Momento do dia dito pelo próprio rótulo da refeição ("Almoço", "Ceia", "Pré-treino").
 * Vale mais que o horário estimado pela posição: numa dieta de 5 refeições sem hora,
 * o "Almoço" cairia às 10h22 e receberia sugestões de café da manhã.
 * Rótulo genérico ("Refeição 3") devolve null e o horário decide.
 */
export function mealSlotFromLabel(label: string | null | undefined): string | null {
  const l = String(label ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  if (/lanche|colacao|merienda|snack|pre.?treino|pos.?treino|ceia|once\b/.test(l)) return 'lanche'
  if (/almoco|almuerzo/.test(l)) return 'almoço'
  if (/jantar|\bcena\b/.test(l)) return 'jantar'
  if (/cafe|desjejum|desayuno|manha/.test(l)) return 'café da manhã'
  return null
}

/**
 * Horário de fallback quando a dieta não informa a hora da refeição.
 * Distribui as refeições ao longo do dia pela ordem em que aparecem —
 * a primeira é café, a última é jantar.
 */
export function fallbackMealTime(index: number, total: number): string {
  if (total <= 1) return '12:00'
  const inicio = 7 * 60      // 07:00
  const fim = 20 * 60 + 30   // 20:30
  const minutos = Math.round(inicio + ((fim - inicio) * index) / (total - 1))
  const h = String(Math.floor(minutos / 60)).padStart(2, '0')
  const m = String(minutos % 60).padStart(2, '0')
  return `${h}:${m}`
}

/**
 * Receitas sugeridas para uma refeição da dieta.
 * Regras aplicadas no banco (suggest_recipes_for_meal):
 *  - a receita usa ao menos um alimento autorizado
 *  - todos os grupos alimentares da receita estão autorizados
 *  - só preparo leve ou moderado
 *  - coerência de horário: às 7h30 não sugere macarrão; um prato de almoço só
 *    entra no café se tiver alimento tipicamente matinal e for rápido e leve
 *  - match específico ranqueia acima do genérico
 */
export async function suggestRecipesForMeal(
  foodTerms: string[],
  opts?: {
    mealCategory?: string | null
    dietFilter?: string | null
    limit?: number
    mealTime?: string | null
  },
): Promise<SuggestedRecipe[]> {
  if (!foodTerms.length) return []
  const { data, error } = await supabase.rpc('suggest_recipes_for_meal', {
    p_food_terms: foodTerms,
    p_meal_category: opts?.mealCategory ?? null,
    p_diet_filter: opts?.dietFilter ?? null,
    p_limit: opts?.limit ?? 20,
    p_meal_time: opts?.mealTime ?? null,
  })
  if (error) {
    console.error('suggest_recipes_for_meal:', error)
    return []
  }
  const sugeridas = (data || []) as unknown as SuggestedRecipe[]
  return filterMarketAndLocalize(sugeridas)
}

// A RPC não conhece o mercado: tira as receitas restritas a outro mercado
// (ex.: coleção só-Brasil no /es) — ver recipeMarketFilter em menuService.
async function filterMarketAndLocalize<T extends Partial<Recipe> & { id: string }>(sugeridas: T[]): Promise<T[]> {
  const { data: permitidas } = sugeridas.length
    ? await supabase.from('recipes').select('id').in('id', sugeridas.map((r) => r.id)).or(recipeMarketFilter())
    : { data: [] }
  const idsPermitidos = new Set((permitidas || []).map((r) => r.id))
  return localizeRecipeList(sugeridas.filter((r) => idsPermitidos.has(r.id)), i18n.language)
}

/**
 * Sugestões para uma refeição da dieta (motor v2, suggest_recipes_for_diet_meal).
 * Além das regras do v1 (contenção, até 50 kcal fora da dieta, leve/moderado,
 * coerência de horário), o banco aplica:
 *  - opção por opção: a receita cabe inteira em uma opção da refeição
 *  - proteína obrigatória quando a opção prescreve proteína
 *  - perfil vegetariano/vegano da dieta inteira (nenhum ingrediente animal)
 *  - tempo máximo de preparo
 * e devolve porção ajustada à dieta, macros dessa porção e o que falta da opção.
 */
export async function suggestRecipesForDietMeal(
  meal: DietMeal,
  opts?: {
    mealCategory?: string | null
    mealTime?: string | null
    maxTime?: number | null
    dietProfile?: DietProfile
    limit?: number
  },
): Promise<DietSuggestion[]> {
  const { data, error } = await supabase.rpc('suggest_recipes_for_diet_meal' as never, {
    p_meal: meal,
    p_meal_category: opts?.mealCategory ?? null,
    p_meal_time: opts?.mealTime ?? null,
    p_max_time: opts?.maxTime ?? null,
    p_diet_profile: opts?.dietProfile ?? null,
    p_diet_filter: null,
    p_limit: opts?.limit ?? 24,
  } as never)
  if (error) {
    console.error('suggest_recipes_for_diet_meal:', error)
    return []
  }
  const rows = ((data || []) as DietSuggestion[]).map((r) => ({
    ...r,
    porcoes_dieta: Number(r.porcoes_dieta),
    ancora: r.ancora ?? null,
    porcao_proteina: r.porcao_proteina == null ? null : Number(r.porcao_proteina),
    porcao_carboidrato: r.porcao_carboidrato == null ? null : Number(r.porcao_carboidrato),
    porcao_gordura: r.porcao_gordura == null ? null : Number(r.porcao_gordura),
    complementos: Array.isArray(r.complementos) ? r.complementos : [],
    ajustes: Array.isArray(r.ajustes) ? r.ajustes : [],
    equivalencia: Array.isArray(r.equivalencia) ? r.equivalencia : [],
    fora_sem_ajuste: r.fora_sem_ajuste ?? null,
  }))
  return filterMarketAndLocalize(rows)
}

/** Macros-alvo de cada opção da refeição (quantidades da dieta x tabela nutrientes). */
export async function getMealTargets(meal: DietMeal): Promise<MealTarget[]> {
  const { data, error } = await supabase.rpc('diet_meal_targets' as never, { p_meal: meal } as never)
  if (error) {
    console.error('diet_meal_targets:', error)
    return []
  }
  return ((data || []) as MealTarget[]).map((t) => ({
    ...t,
    proteina: Number(t.proteina),
    carboidrato: Number(t.carboidrato),
    gordura: Number(t.gordura),
  }))
}

/** Perfil de proteína da dieta inteira: vegetariana/vegana bloqueiam ingrediente animal. */
export async function getDietProfile(diet: ParsedDiet): Promise<DietProfile> {
  const { data, error } = await supabase.rpc('diet_profile' as never, { p_diet: diet } as never)
  if (error) {
    console.error('diet_profile:', error)
    return null
  }
  return (data as DietProfile) ?? null
}

/** "1,5" no pt-BR/es; inteiro sem casas. */
export function formatPortions(n: number, locale: string): string {
  return n.toLocaleString(locale, { maximumFractionDigits: 2 })
}

/** Gramas arredondadas para leitura ("27" e não "27,4"). */
export function formatGrams(n: number | null | undefined): string {
  return n == null ? '' : String(Math.round(n))
}
