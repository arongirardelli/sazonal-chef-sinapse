# Banco de dados

Estrutura do Postgres em 13/12/2026, só das tabelas ligadas às funcionalidades. Tabelas
de pagamento, vendas e marketing ficaram de fora. `*` indica campo obrigatório. Todas
têm segurança por linha (RLS) ativa.

As tabelas `recipes`, `user_menus`, `menu_recipes`, `user_diets`, `user_settings`,
`food_aliases` e `nutrientes` são anteriores aos arquivos de `banco/`, então esta página é
a referência da estrutura delas.

## Receitas

**`recipes`**
`id uuid*`, `created_at timestamptz*`, `updated_at timestamptz*`, `title text*`,
`description text`, `category text`, `time int*`, `difficulty text`, `diet text*`,
`servings int`, `rating numeric`, `calories int`, `image_url text`, `instructions text[]`,
`tips text[]`, `legacy_ingredients text[]`, `tags text[]`, `structured_ingredients jsonb`,
`main_foods text[]*`, `main_food_groups text[]*`, `main_food_grams jsonb*`,
`preparation_style text`, `search_blob text`, `cuisine_origin text*`, `collection_id uuid`,
`source_video_url text`, `video_url text`, `video_poster_url text`, `market_scope text`,
`secondary_kcal jsonb*`, `macros_porcao jsonb`, `composicao_porcao jsonb`, `origens text[]*`

**`recipe_translations`** (tradução por idioma; sem linha, o app usa o português)
`recipe_id uuid*` → `recipes`, `locale text*`, `title text*`, `description text`,
`category text`, `instructions text[]`, `tips text[]`, `structured_ingredients jsonb`,
`tags text[]`, `translated_by text*`, `created_at timestamptz*`, `updated_at timestamptz*`

**`recipe_collections`** (coleções de parceiros)
`id uuid*`, `slug text*`, `name text*`, `headline text`, `bio text`, `avatar_url text`,
`cover_url text`, `instagram_handle text`, `instagram_url text`, `accent_color text`,
`markets text[]*`, `is_published bool*`, `sort_order int*`, `preview_recipe_ids uuid[]`,
`created_at timestamptz*`

## Alimentos e nutrição

**`food_aliases`** (nome do mundo real → alimento canônico → grupo)
`id uuid*`, `alias_raw text*`, `alias_norm text`, `canonical text*`, `parent text`,
`food_kind text*`, `origem text`, `alimento text` → `alimentos`, `created_at timestamptz*`

**`nutrientes`** (por 100 g de cada canônico)
`canonical text*`, `kcal*`, `proteina*`, `carboidrato*`, `gordura*`,
`gramas_por_unidade*`, `fator_coccao*` (todos `numeric`)

**`alimentos`** (por 100 g de alimento específico)
`chave text*`, `descricao text*`, `kcal*`, `proteina*`, `carboidrato*`, `gordura*`,
`cru_de text`, `fonte text*`

**`medidas_caseiras`**: `alimento text*`, `medida text*`, `gramas numeric*`, `fonte text*`

**`food_kcal`**: `canonical text*`, `kcal_100g numeric*`, `updated_at timestamptz*`

## Dados do usuário

**`user_diets`** (só a estrutura da dieta, nunca o arquivo)
`id uuid*`, `user_id uuid*`, `parsed jsonb*`, `model text`, `created_at timestamptz*`,
`updated_at timestamptz*`

**`user_menus`**
`id uuid*`, `user_id uuid*`, `name text`, `start_date date`, `end_date date`,
`allow_repeats bool*`, `menu_slots jsonb*`, `shopping_source jsonb*`,
`created_at timestamptz*`, `updated_at timestamptz*`

**`menu_recipes`**
`id bigint*`, `menu_id uuid*` → `user_menus`, `recipe_id uuid*` → `recipes`,
`day_of_week text*`, `meal_type text*`, `servings int`

**`user_settings`**
`id uuid*`, `user_id uuid`, `email text*`, `font_size text`, `dark_mode bool`,
`locale text*`, `saved_recipes jsonb`, `recipes_viewed int`, `recipes_saved_count int`,
`cooking_days int`, `total_points int`, `chef_level text`, `first_access_date date`,
`last_access_date date`, `seasonal_alerts_enabled bool`, `daily_recipes_enabled bool`,
`cooking_reminders_enabled bool`, `has_set_password bool`, `created_at timestamptz*`,
`updated_at timestamptz*`

**`push_subscriptions`**
`id uuid*`, `user_id uuid*`, `endpoint text*`, `subscription_object jsonb*`,
`created_at timestamptz`

## Funções SQL principais

| Função | O que faz |
|---|---|
| `suggest_recipes_for_diet_meal` | Motor atual: recebe a refeição da dieta e devolve receitas com porção, macros, ajustes e complementos |
| `suggest_recipes_for_meal` | Versão anterior, por lista de alimentos |
| `diet_meal_items`, `diet_meal_resolved` | Abrem a refeição em itens e ligam cada um à ontologia |
| `diet_meal_targets` | Macros-alvo de cada opção da refeição |
| `diet_profile` | Perfil da dieta (com carne, vegetariana, vegana) |
| `resolve_food`, `resolve_food_terms` | Nome livre → alimento canônico e grupo |
| `normalize_food_term`, `strip_preparo` | Limpam acentos, pontuação e palavras de preparo |
| `gramas_ingrediente`, `qty_in_grams`, `medida_caseira_chave`, `medida_caseira_ml` | Convertem medidas em gramas |
| `macros_receita`, `recalc_recipe_nutrition` | Calculam os macros a partir dos ingredientes |
| `perfil_receita` | Diz se a receita tem carne, ovo ou laticínio |
| `classify_preparation_style` | Classifica o preparo em leve, moderado ou indulgente |
| `meal_slot_from_time` | Horário → momento do dia |
| `exec_pos_lote` | Recalcula os campos derivados depois de publicar receitas |
| `search_recipes`, `search_recipes_with_ingredients`, `get_similar_recipes` | Busca e receitas parecidas |
| `upsert_user_menu`, `refresh_menu_shopping_source` | Salvam o cardápio e atualizam a lista de compras |

Parte dessas funções também é anterior a `banco/` e não tem o código aqui. O comportamento
está descrito na documentação técnica.
