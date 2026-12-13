// src/types/entities.ts
// Este arquivo será a única fonte da verdade para as interfaces de negócio.

/**
 * Representa um ingrediente com todos os dados necessários
 * para exibição na receita e cálculo na lista de compras.
 */
export interface StructuredIngredient {
  name: string;
  quantity: number;
  unit: string;
  category?: string;
  household_display?: string; // Ex: "aprox. 150g"
  display: string; // A string final e perfeita para exibição na receita
}

/**
 * Representa uma receita completa com todas as suas propriedades.
 */
export interface Recipe {
  id: string;
  title: string;
  description?: string;
  category: string; // 'Café da manhã', 'Almoço', etc.
  time: number;
  difficulty: 'Fácil' | 'Médio' | 'Difícil';
  diet: 'Vegetariano' | 'Vegano' | 'Proteico' | 'Tradicional' | 'Sem Glúten' | 'Sem Lactose' | 'Low Carb' | 'Todos';
  servings?: number;
  calories?: number;
  rating?: number;
  image_url?: string;
  tags: string[];
  legacy_ingredients?: string[]; // Mantido por compatibilidade, mas opcional

  // Campos pesados: presentes apenas na receita completa (loadRecipeById / RecipePage).
  // A listagem do catálogo não os carrega — ver RECIPE_LIST_COLUMNS em menuService.
  instructions?: string[];
  tips?: string[];
  structured_ingredients?: StructuredIngredient[];

  // Campos de listagem/dieta (colunas do banco)
  search_blob?: string;              // título + ingredientes + tags, normalizado (busca)
  main_foods?: string[];             // alimentos canônicos principais
  preparation_style?: 'leve' | 'moderado' | 'indulgente';
  cuisine_origin?: 'brasil' | 'latam' | 'internacional';

  // Receitas de coleção de parceira (ex.: Maria Camila) — ver recipe_collections.
  collection_id?: string | null;
  collection?: RecipeCollectionRef | null;  // embed leve via recipe_collections(slug,name)
  market_scope?: string | null;             // null = todos os mercados; 'br' = só Brasil
  video_url?: string | null;                // vídeo do preparo, no bucket recipe-videos
  video_poster_url?: string | null;
  source_video_url?: string | null;         // post original da autora (crédito)
  macros_porcao?: RecipeMacrosPorcao | null; // calculado pelos ingredientes (recalc_recipe_nutrition)
}

/** Macros por porção calculados no banco a partir dos ingredientes. */
export interface RecipeMacrosPorcao {
  kcal: number;
  proteina: number;
  carboidrato: number;
  gordura: number;
  completo: boolean;
  faltando?: string[];
  sem_medida?: string[];
}

/** O mínimo da coleção que a listagem traz junto com a receita (selo no card). */
export interface RecipeCollectionRef {
  slug: string;
  name: string;
}

/** Coleção de receitas de uma parceira, com página própria no app. */
export interface RecipeCollection extends RecipeCollectionRef {
  id: string;
  headline?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
  cover_url?: string | null;
  instagram_handle?: string | null;
  instagram_url?: string | null;
  accent_color?: string | null;
  markets: string[];
  /** Receitas das miniaturas do destaque na Home, na ordem da tela. */
  preview_recipe_ids?: string[] | null;
}
