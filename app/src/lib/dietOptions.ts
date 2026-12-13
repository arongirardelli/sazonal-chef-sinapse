/**
 * Estilos de alimentação (coluna recipes.diet) e a chave de tradução de cada
 * um. Compartilhado pelo Catálogo e pela página da coleção para os dois filtros
 * darem sempre o mesmo resultado.
 */
export type DietStyle = 'Vegano' | 'Vegetariano' | 'Sem Glúten' | 'Sem Lactose' | 'Low Carb' | 'Proteico' | 'Tradicional'
export type DietFilter = 'all' | DietStyle

export const DIET_STYLES: readonly DietStyle[] = ['Vegano', 'Vegetariano', 'Sem Glúten', 'Sem Lactose', 'Low Carb', 'Proteico', 'Tradicional']

export const DIET_LABEL_KEYS: Record<DietStyle, string> = {
  'Vegano': 'vegano', 'Vegetariano': 'vegetariano', 'Sem Glúten': 'semGluten', 'Sem Lactose': 'semLactose', 'Low Carb': 'lowCarb', 'Proteico': 'proteico', 'Tradicional': 'tradicional',
}
