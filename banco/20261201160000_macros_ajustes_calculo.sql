-- =============================================================================
-- Ajustes no cálculo de macros depois da auditoria da tabela por alimento
-- =============================================================================
--
-- Depois da migração 20261201150000, olhamos receita por receita as 25 que mais
-- divergiam da caloria publicada. Parte é caloria publicada errada (fica para revisão,
-- não é corrigida aqui). O resto era erro do cálculo, corrigido assim:
--
--   1) Alimento específico não herda a medida do grupo. A amora congelada herdava a
--      "unidade" de `fruta` (120 g) e o wrap herdava a de `pao` (50 g). Agora só a
--      versão crua de um canônico (arroz, feijão...) usa as medidas do canônico.
--   2) Leguminosa sem "cozido" no nome: o estado vem do modo de preparo. É crua se o
--      preparo manda cozinhar a leguminosa, deixar de molho, usar pressão ou diz "crua";
--      senão é tratada como já cozida (o caso mais comum: "junte o grão-de-bico").
--      Antes o grão-de-bico e a lentilha eram sempre calculados como crus.
--   3) Óleo de imersão: óleo ou azeite com 400 g ou mais na receita é fritura; conta a
--      absorção (linha `gordura_fritura` de nutrientes, 10%), não o litro inteiro.
--   4) "Sem medida" passa a valer pelo impacto: ingrediente em medida sem peso conhecido
--      que pesaria 20 kcal ou mais na receita deixa a receita incompleta (antes era só
--      alimento com 100 kcal/100 g ou mais, e cinco amoras de 100 g passavam).
--   5) Ovo de codorna (TACO, unidade de 9 g na USDA) e medidas de azeitona, uva-passa,
--      sardinha em lata e banana-da-terra.
-- =============================================================================

insert into public.alimentos (chave, descricao, kcal, proteina, carboidrato, gordura, cru_de, fonte) values
  ('ovo_codorna', 'Ovo de codorna', 177, 13.7, 0.8, 12.7, null, 'TACO')
on conflict (chave) do update set kcal = excluded.kcal, proteina = excluded.proteina,
  carboidrato = excluded.carboidrato, gordura = excluded.gordura, fonte = excluded.fonte;

update public.food_aliases set alimento = 'ovo_codorna' where alias_norm in ('ovo de codorna','ovos de codorna');

insert into public.medidas_caseiras (alimento, medida, gramas, fonte) values
  ('ovo_codorna','unidade',9,'USDA (ovo de codorna)'),
  ('azeitona','unidade',4.4,'USDA (azeitona grande)'), ('azeitona','ml',0.566,'USDA (1 xícara 134 g)'),
  ('passas','ml',0.613,'USDA (uva-passa, 1 xícara 145 g)'),
  ('sardinha','lata',84,'rótulo (lata 125 g, peso drenado 84 g)'),
  ('banana_da_terra','unidade',179,'USDA (banana-da-terra média, sem casca)')
on conflict (alimento, medida) do update set gramas = excluded.gramas, fonte = excluded.fonte;

create or replace function public.recalc_recipe_nutrition(p_ids uuid[] DEFAULT NULL)
 returns integer
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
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
           -- estado já pronto: nome diz, ou leguminosa sem sinal de que vai crua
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
    -- alimento específico (que não seja a versão crua de um canônico) não herda medida do grupo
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
  ), upd as (
    update public.recipes r
    set macros_porcao = jsonb_build_object(
          'kcal', coalesce(m.kcal,0), 'proteina', coalesce(m.proteina,0),
          'carboidrato', coalesce(m.carboidrato,0), 'gordura', coalesce(m.gordura,0),
          'completo', cardinality(m.faltando) = 0 and cardinality(m.sem_medida) = 0,
          'faltando', to_jsonb(m.faltando), 'sem_medida', to_jsonb(m.sem_medida)),
        main_food_grams = coalesce(p.j, '{}'::jsonb),
        origens = m.origens
    from macros m left join principais p on p.id = m.id
    where r.id = m.id
    returning 1
  )
  select count(*) into v from upd;
  return v;
end $function$;

revoke execute on function public.recalc_recipe_nutrition(uuid[]) from public, anon, authenticated;

select public.recalc_recipe_nutrition();
