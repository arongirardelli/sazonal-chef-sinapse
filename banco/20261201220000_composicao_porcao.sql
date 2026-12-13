-- =============================================================================
-- Composição por porção: cada ingrediente da receita com peso, caloria e macros
-- =============================================================================
--
-- A sugestão por dieta precisava saber de onde vêm as calorias de cada receita, e
-- não só o total. Exemplo que motivou a mudança (teste do Aron, 2026-12-01): a
-- Rabanada de Leite de Coco tem 321 kcal por porção, mas só ~150 vêm do pão e ~36
-- do ovo; o resto é leite de coco, açúcar e óleo. Sem essa conta a sugestão
-- ancorava no ovo (que ali só serve para empanar) e oferecia 2,4 porções.
--
-- Nova coluna `recipes.composicao_porcao` (jsonb, array), preenchida por
-- `recalc_recipe_nutrition` com o mesmo cálculo dos macros (TACO/USDA, tabela
-- `alimentos`, gordura de fritura):
--   [{nome, alimento, grupo, kind, fritura, g, kcal, p, c, gd}, ...]
-- valores por porção; `g` é o peso pronto (cozido), como em `main_food_grams`.
-- Só entram ingredientes com tabela nutricional. O resto da função é o da
-- migração 20261201190000, sem mudança.
-- =============================================================================

alter table public.recipes add column if not exists composicao_porcao jsonb;

comment on column public.recipes.composicao_porcao is
  'Ingredientes por porção com peso pronto e macros calculados (recalc_recipe_nutrition). Usado pela sugestão por dieta para encaixar a receita na refeição e propor ajustes.';

CREATE OR REPLACE FUNCTION public.recalc_recipe_nutrition(p_ids uuid[] DEFAULT NULL::uuid[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v int;
begin
  with ing as (
    select r.id, greatest(coalesce(r.servings,1),1) as porcoes,
           public.normalize_food_term(array_to_string(r.instructions, ' ')) as preparo,
           i->>'name' as nome, public.normalize_food_term(i->>'name') as nn,
           nullif(regexp_replace(i->>'quantity', ',', '.'),'')::numeric as q, i->>'unit' as u
    from public.recipes r
    cross join lateral jsonb_array_elements(coalesce(r.structured_ingredients,'[]'::jsonb)) i
    where (p_ids is null or r.id = any(p_ids))
  ), base0 as (
    select ing.*, fa.canonical, fa.parent, coalesce(fa.parent, fa.canonical) as grupo, fa.food_kind, fa.origem,
           fa.alimento as alimento_alias,
           ing.nn ~ '(cozid|assad|grelhad|desfiad|pront|enlatad|conserva|refogad|frit|cozinhad|defumad)' as preparado,
           fa.canonical in ('feijao','lentilha','grao_de_bico') as leguminosa,
           ing.preparo ~ '((cozinhe|cozinhar|ferva|cozer) (a|o|as|os) (lentilha|grao|feijao)|(lentilha|grao de bico|feijao)s? crus?|de molho por|deixe de molho|pressao)' as leg_crua
    from ing
    left join public.food_aliases fa on fa.alias_norm = ing.nn
    where ing.nn !~ 'opcional'
  ), base as (
    select b.*,
           (b.preparado or (b.leguminosa and not b.leg_crua)) as pronto,
           coalesce(b.alimento_alias,
             case when not (b.preparado or (b.leguminosa and not b.leg_crua))
                  then (select a.chave from public.alimentos a where a.cru_de = b.canonical) end) as alimento
    from base0 b
  ), res as (
    select b.*, gi.gramas as g_cru, gi.especifica,
           frit.eh as fritura,
           case when frit.eh then nf.kcal        else coalesce(a.kcal, n.kcal) end as kcal,
           case when frit.eh then nf.proteina    else coalesce(a.proteina, n.proteina) end as proteina,
           case when frit.eh then nf.carboidrato else coalesce(a.carboidrato, n.carboidrato) end as carboidrato,
           case when frit.eh then nf.gordura     else coalesce(a.gordura, n.gordura) end as gordura,
           (a.chave is not null or n.canonical is not null) as tem_tabela,
           case when b.pronto then 1 else coalesce(n.fator_coccao, 1) end as fator_peso,
           case when a.chave is not null or b.pronto or frit.eh then 1 else coalesce(n.fator_coccao, 1) end as fator_macro
    from base b
    left join public.alimentos a on a.chave = b.alimento
    left join public.nutrientes n on n.canonical = b.canonical
    left join public.nutrientes nf on nf.canonical = 'gordura_fritura'
    cross join lateral public.gramas_ingrediente(b.q, b.u, b.alimento,
        case when b.alimento_alias is null then b.canonical end,
        case when b.alimento_alias is null then b.parent end) gi
    cross join lateral (select b.alimento in ('oleo','oleo_coco','azeite','dende') and gi.gramas >= 400 as eh) frit
  ), macros as (
    select id,
      round(sum(g_cru*fator_macro*kcal/100)        filter (where tem_tabela) / max(porcoes))::int as kcal,
      round(sum(g_cru*fator_macro*proteina/100)    filter (where tem_tabela) / max(porcoes), 1)   as proteina,
      round(sum(g_cru*fator_macro*carboidrato/100) filter (where tem_tabela) / max(porcoes), 1)   as carboidrato,
      round(sum(g_cru*fator_macro*gordura/100)     filter (where tem_tabela) / max(porcoes), 1)   as gordura,
      coalesce(array_agg(distinct nome) filter (where not tem_tabela and g_cru >= 5), '{}')       as faltando,
      coalesce(array_agg(distinct nome || ' (' || coalesce(nullif(u,''),'sem unidade') || ')')
               filter (where tem_tabela and not especifica and g_cru*fator_macro*kcal/100 >= 20), '{}') as sem_medida,
      coalesce(array_agg(distinct origem) filter (where origem is not null), '{}')                as origens
    from res group by id
  ), principais as (
    select id, jsonb_object_agg(grupo, gramas) as j from (
      select id, grupo, round(sum(g_cru*fator_peso)/max(porcoes), 1) as gramas
      from res
      where canonical is not null
        and (food_kind in ('proteina','carboidrato','suplemento')
          or (food_kind='fruta' and g_cru >= 50)
          or (food_kind='laticinio' and g_cru >= 60))
      group by id, grupo
    ) x where gramas > 0 group by id
  ), composicao as (
    select id, jsonb_agg(jsonb_build_object(
             'nome', nome,
             'alimento', coalesce(alimento, canonical),
             'grupo', grupo,
             'kind', coalesce(food_kind, 'outro'),
             'fritura', fritura,
             'g', round(g_cru*fator_peso/porcoes, 1),
             'kcal', round(g_cru*fator_macro*kcal/100/porcoes, 1),
             'p', round(g_cru*fator_macro*proteina/100/porcoes, 1),
             'c', round(g_cru*fator_macro*carboidrato/100/porcoes, 1),
             'gd', round(g_cru*fator_macro*gordura/100/porcoes, 1))
             order by g_cru*fator_macro*kcal desc) as j
    from res
    where tem_tabela and coalesce(g_cru, 0) > 0
    group by id
  ), upd as (
    update public.recipes r
    set macros_porcao = jsonb_build_object(
          'kcal', coalesce(m.kcal,0), 'proteina', coalesce(m.proteina,0),
          'carboidrato', coalesce(m.carboidrato,0), 'gordura', coalesce(m.gordura,0),
          'completo', cardinality(m.faltando) = 0 and cardinality(m.sem_medida) = 0,
          'faltando', to_jsonb(m.faltando), 'sem_medida', to_jsonb(m.sem_medida)),
        main_food_grams = coalesce(p.j, '{}'::jsonb),
        composicao_porcao = coalesce(c.j, '[]'::jsonb),
        origens = m.origens
    from macros m
    left join principais p on p.id = m.id
    left join composicao c on c.id = m.id
    where r.id = m.id
    returning 1
  )
  select count(*) into v from upd;
  return v;
end $function$;

select public.recalc_recipe_nutrition();
