/**
 * Normalização de termos de busca.
 *
 * IMPORTANTE: precisa espelhar exatamente a função SQL `public.normalize_food_term`,
 * que gera a coluna `recipes.search_blob`. Se uma mudar, a outra tem que mudar junto,
 * senão a busca do catálogo passa a não casar.
 *
 * Regras: minúsculas -> remove acentos -> troca tudo que não é [a-z0-9 ] por espaço
 * -> colapsa espaços -> trim.
 */
export function normalizeSearchTerm(text: string | null | undefined): string {
  if (!text) return ''
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove diacríticos
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

type BuscavelRecipe = {
  title?: string
  search_blob?: string
  structured_ingredients?: { name?: string }[]
}

/** Texto normalizado no qual a busca acontece. */
function blobDe(recipe: BuscavelRecipe): string {
  if (recipe.search_blob) return recipe.search_blob
  return normalizeSearchTerm(
    [recipe.title, ...(recipe.structured_ingredients || []).map(i => i?.name || '')].join(' ')
  )
}

function escapaRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Relevância da receita para o termo buscado. Quanto maior, mais relevante.
 *
 * Existe porque busca por substring pura confunde o usuário: "cará" está dentro
 * de "ma_cara_o" e "_cara_col", então procurar cará trazia Mac and Cheese.
 * A receita de macarrão continua aparecendo (o usuário pode estar digitando),
 * mas depois das que realmente têm o alimento.
 */
export function recipeSearchScore(recipe: BuscavelRecipe, rawQuery: string): number {
  const q = normalizeSearchTerm(rawQuery)
  if (!q) return 1
  const blob = blobDe(recipe)
  if (!blob.includes(q)) return 0

  const titulo = normalizeSearchTerm(recipe.title)
  const palavraInteira = new RegExp(`(^| )${escapaRegex(q)}( |$)`)
  const inicioDePalavra = new RegExp(`(^| )${escapaRegex(q)}`)

  if (palavraInteira.test(titulo)) return 4   // "Purê de Cará" para "cará"
  if (inicioDePalavra.test(titulo)) return 3  // "Caramelo" para "cara"
  if (palavraInteira.test(blob)) return 2     // ingrediente exato
  if (inicioDePalavra.test(blob)) return 1.5
  return 1                                    // só no meio de outra palavra
}

/** Compatibilidade: verdadeiro quando a receita tem alguma relevância. */
export function matchesRecipeSearch(recipe: BuscavelRecipe, rawQuery: string): boolean {
  return recipeSearchScore(recipe, rawQuery) > 0
}

/** Ordena por relevância, preservando a ordem original entre empates. */
export function sortByRelevance<T extends BuscavelRecipe>(lista: T[], rawQuery: string): T[] {
  if (!normalizeSearchTerm(rawQuery)) return lista
  return lista
    .map((r, i) => ({ r, i, s: recipeSearchScore(r, rawQuery) }))
    .sort((a, b) => (b.s - a.s) || (a.i - b.i))
    .map(x => x.r)
}
