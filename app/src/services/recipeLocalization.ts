import { supabase } from '@/integrations/supabase'
import type { Recipe } from '@/types/supabase'

// pt-BR é a fonte da verdade (coluna recipes.*). Traduções vivem em
// recipe_translations (recipe_id, locale, title, description, category,
// instructions, tips, structured_ingredients, tags) — linha ausente = ainda
// sem tradução, cai de volta pro pt-BR automaticamente.
export interface RecipeTranslation {
  recipe_id: string
  locale: string
  title: string | null
  description: string | null
  category: string | null
  instructions: string[] | null
  tips: string[] | null
  structured_ingredients: Recipe['structured_ingredients'] | null
  tags: string[] | null
}

export function localizeRecipe<T extends Partial<Recipe>>(recipe: T, translation: RecipeTranslation | null | undefined): T {
  if (!translation) return recipe
  return {
    ...recipe,
    title: translation.title || recipe.title,
    description: translation.description || recipe.description,
    category: translation.category || recipe.category,
    instructions: (translation.instructions && translation.instructions.length > 0) ? translation.instructions : recipe.instructions,
    tips: (translation.tips && translation.tips.length > 0) ? translation.tips : recipe.tips,
    structured_ingredients: (translation.structured_ingredients && translation.structured_ingredients.length > 0)
      ? translation.structured_ingredients
      : recipe.structured_ingredients,
    tags: (translation.tags && translation.tags.length > 0) ? translation.tags : recipe.tags,
  }
}

export async function fetchTranslation(recipeId: string, locale: string): Promise<RecipeTranslation | null> {
  if (!recipeId || locale === 'pt-BR') return null
  const { data, error } = await supabase
    .from('recipe_translations')
    .select('*')
    .eq('recipe_id', recipeId)
    .eq('locale', locale)
    .maybeSingle()
  if (error || !data) return null
  return data as unknown as RecipeTranslation
}

export async function fetchTranslations(recipeIds: string[], locale: string): Promise<Map<string, RecipeTranslation>> {
  const map = new Map<string, RecipeTranslation>()
  if (!recipeIds.length || locale === 'pt-BR') return map

  // Uma única cláusula IN com centenas de UUIDs ultrapassa o limite prático
  // de URL do gateway. Em lotes, o catálogo espanhol cai de timeout (~10 s)
  // para poucas requisições curtas em paralelo.
  const batches: string[][] = []
  for (let index = 0; index < recipeIds.length; index += 150) {
    batches.push(recipeIds.slice(index, index + 150))
  }
  const results = await Promise.all(batches.map((ids) => supabase
    .from('recipe_translations')
    // Listagens não usam preparo, dicas nem ingredientes. Evita baixar mais
    // de 1 MB de conteúdo detalhado ao abrir o catálogo em espanhol.
    .select('recipe_id,locale,title,description,category,tags')
    .in('recipe_id', ids)
    .eq('locale', locale)))

  for (const { data } of results) {
    for (const translation of (data || []) as unknown as RecipeTranslation[]) {
      map.set(translation.recipe_id, translation)
    }
  }
  return map
}

export async function localizeRecipeList<T extends Partial<Recipe> & { id: string }>(recipes: T[], locale: string): Promise<T[]> {
  if (locale === 'pt-BR' || recipes.length === 0) return recipes
  const translations = await fetchTranslations(recipes.map(r => r.id), locale)
  return recipes.map(r => localizeRecipe(r, translations.get(r.id)))
}
