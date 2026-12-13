-- =============================================================================
-- Porção da dieta exata e âncora da equivalência na sugestão por dieta
-- =============================================================================
--
-- Até aqui a porção ajustada à dieta era arredondada em meias porções e presa entre
-- 0,5 e 4: dieta com 120 g de frango numa receita com 150 g por porção virava
-- "1 porção" (25% a mais de frango). Como agora a página da receita abre já na
-- porção da dieta e recalcula cada ingrediente, a conta precisa ser a exata:
--   porcoes_dieta = gramas prescritas do alimento-âncora / gramas por porção da receita
-- (as duas na forma cozida, `main_food_grams`), arredondada em 0,05 e presa entre
-- 0,25 e 6.
--
-- Nova coluna `ancora` (jsonb) diz de onde veio a conta, para a receita mostrar a
-- equivalência: {grupo, item (texto da dieta), quantidade, unidade,
-- g_prescrito, g_receita_porcao}. Nula quando a porção é a da receita.
-- O resto da função é o da migração 20261201130000, sem mudança.
-- =============================================================================

drop function if exists public.suggest_recipes_for_diet_meal(jsonb, text, text, integer, text, text, integer);

create function public.suggest_recipes_for_diet_meal(
  p_meal jsonb,
  p_meal_category text DEFAULT NULL,
  p_meal_time text DEFAULT NULL,
  p_max_time integer DEFAULT NULL,
  p_diet_profile text DEFAULT NULL,
  p_diet_filter text DEFAULT NULL,
  p_limit integer DEFAULT 24)
 returns table(id uuid, title text, category text, diet text, "time" integer, difficulty text, calories integer,
               image_url text, rating numeric, preparation_style text, match_type text, outside_kcal integer,
               opcao integer, cobre_carboidrato boolean, porcoes_dieta numeric, porcao_origem text,
               porcao_kcal integer, porcao_proteina numeric, porcao_carboidrato numeric, porcao_gordura numeric,
               macros_verificados boolean,
               alvo_kcal integer, alvo_proteina numeric, alvo_carboidrato numeric, alvo_gordura numeric,
               complementos jsonb, score numeric, ancora jsonb)
 language sql
 stable
as $function$
  with cfg as (
    select
      coalesce(p_meal_category, public.meal_slot_from_time(p_meal_time)) as slot,
      array['ovo','clara','pao','tapioca','aveia','cuscuz','fruta',
            'leite','iogurte','whey','floco_arroz','abacate'] as nucleo_cafe,
      array['ovo','clara','pao','tapioca','aveia','cuscuz','fruta',
            'leite','iogurte','whey','floco_arroz','abacate',
            'queijo_branco','queijo_amarelo','batata_doce'] as aceitos_cafe,
      array['ovo','clara','pao','tapioca','aveia','cuscuz','fruta',
            'leite','iogurte','whey','floco_arroz','abacate',
            'frango','atum','sardinha'] as nucleo_lanche,
      array['ovo','clara','pao','tapioca','aveia','cuscuz','fruta',
            'leite','iogurte','whey','floco_arroz','abacate',
            'frango','atum','sardinha','queijo_branco','queijo_amarelo','batata_doce'] as aceitos_lanche
  ),
  res as materialized (select * from public.diet_meal_resolved(p_meal)),
  itens as materialized (select * from public.diet_meal_items(p_meal)),
  item_g as (
    select opcao, item,
           array_agg(distinct grupo) as grupos,
           coalesce(array_agg(distinct grupo) filter (where food_kind = 'proteina'
                    or (food_kind = 'suplemento' and canonical <> 'creatina')), '{}') as prot,
           coalesce(array_agg(distinct grupo) filter (where food_kind = 'carboidrato'), '{}') as carb,
           bool_or(food_kind in ('proteina','suplemento','carboidrato','fruta','laticinio')) as relevante
    from res group by opcao, item
  ),
  val as (
    select r.opcao, r.item, r.grupo,
           public.qty_in_grams(r.quantidade, r.unidade, r.canonical) as g,
           n.kcal, n.proteina, n.carboidrato, n.gordura
    from res r join public.nutrientes n on n.canonical = r.canonical
    where r.macro and not r.livre and r.quantidade is not null
  ),
  item_m as (
    select opcao, item, avg(g*kcal/100) as kcal, avg(g*proteina/100) as p,
           avg(g*carboidrato/100) as c, avg(g*gordura/100) as gd
    from val group by opcao, item
  ),
  item_grupo_g as (select opcao, item, grupo, avg(g) as g from val group by 1, 2, 3),
  op as (
    select opcao,
           array_agg(distinct grupo) as grupos,
           array_agg(distinct canonical) as canonicos,
           coalesce(array_agg(distinct grupo) filter (where food_kind = 'proteina'
                    or (food_kind = 'suplemento' and canonical <> 'creatina')), '{}') as prot,
           coalesce(array_agg(distinct grupo) filter (where food_kind = 'carboidrato'), '{}') as carb,
           bool_and(food_kind in ('fruta','laticinio')) as apenas_leve
    from res group by opcao
  ),
  uniao as (select coalesce(array_agg(distinct grupo), '{}') as grupos from res),
  cand as (
    select r.id, r.title, r.category, r.diet, r."time", r.difficulty, r.calories, r.image_url, r.rating,
           r.preparation_style, r.main_foods, r.main_food_groups, r.secondary_kcal,
           r.macros_porcao, r.main_food_grams,
           (coalesce((r.macros_porcao->>'completo')::boolean, false)
             and coalesce(r.calories, 0) > 0
             and abs((r.macros_porcao->>'kcal')::numeric - r.calories) <= 0.15 * r.calories) as verificado
    from public.recipes r, uniao u, cfg c
    where cardinality(u.grupos) > 0
      and r.main_food_groups && u.grupos
      and r.main_food_groups <@ u.grupos
      and r.preparation_style in ('leve','moderado')
      and not exists (select 1 from jsonb_each_text(r.secondary_kcal) e(k, v) where e.v::numeric > 200)
      and (p_max_time is null or r."time" <= p_max_time)
      and (p_diet_filter is null or r.diet = p_diet_filter)
      and (p_diet_profile is distinct from 'vegetariana' or not (r.origens && array['carne']))
      and (p_diet_profile is distinct from 'vegana' or not (r.origens && array['carne','ovo','laticinio','mel']))
      and (
        c.slot is null
        or (c.slot = 'café da manhã' and (
              r.category in ('café da manhã','lanche')
              or (r.category in ('almoço','jantar','sobremesa')
                  and r.main_food_groups && c.nucleo_cafe
                  and r.main_food_groups <@ c.aceitos_cafe
                  and r."time" <= 30 and coalesce(r.calories,0) <= 450)))
       or (c.slot = 'lanche' and (
              r.category in ('lanche','café da manhã','sobremesa')
              or (r.category in ('almoço','jantar')
                  and r.main_food_groups && c.nucleo_lanche
                  and r.main_food_groups <@ c.aceitos_lanche
                  and r."time" <= 40 and coalesce(r.calories,0) <= 550)))
       or (c.slot in ('almoço','jantar') and r.category <> 'sobremesa')
      )
  ),
  ro as (
    select cd.*, o.opcao, o.canonicos, o.carb as op_carb, f.fora
    from cand cd
    join op o on cd.main_food_groups && o.grupos and cd.main_food_groups <@ o.grupos
    cross join lateral (
      select coalesce(sum(e.v::numeric) filter (where e.k <> all(o.grupos)), 0)::int as fora
      from jsonb_each_text(cd.secondary_kcal) e(k, v)) f
    where f.fora <= 50
      and (cardinality(o.prot) = 0 or cd.main_food_groups && o.prot)
      and (not coalesce(o.apenas_leve,false) or lower(cd.category) in ('lanche','café da manhã','sobremesa'))
  ),
  calc as (
    select ro.*,
           alvo.kcal as a_kcal, alvo.p as a_p, alvo.c as a_c, alvo.gd as a_g,
           anc.g_prescrito, anc.grupo as anc_grupo, anc.item as anc_item,
           (ro.main_food_grams->>anc.grupo)::numeric as g_receita,
           comp.j as complementos
    from ro
    left join lateral (
      select sum(m.kcal) as kcal, sum(m.p) as p, sum(m.c) as c, sum(m.gd) as gd
      from item_g ig join item_m m on m.opcao = ig.opcao and m.item = ig.item
      where ig.opcao = ro.opcao and ig.grupos && ro.main_food_groups
    ) alvo on true
    left join lateral (
      select igg.grupo, igg.item, igg.g as g_prescrito
      from item_g ig join item_grupo_g igg on igg.opcao = ig.opcao and igg.item = ig.item
      where ig.opcao = ro.opcao and igg.grupo = any(ro.main_food_groups)
        and coalesce((ro.main_food_grams->>igg.grupo)::numeric, 0) > 0 and igg.g > 0
      order by case when igg.grupo = any(ig.prot) then 0 when igg.grupo = any(ig.carb) then 1 else 2 end, igg.item
      limit 1
    ) anc on true
    left join lateral (
      select coalesce(jsonb_agg(jsonb_build_object(
               'quantidade', i.quantidade, 'unidade', i.unidade, 'alternativas', to_jsonb(i.alternativas),
               'tipo', case when cardinality(ig.carb) > 0 then 'carboidrato'
                            when cardinality(ig.prot) > 0 then 'proteina' else 'outro' end)
               order by i.item), '[]'::jsonb) as j
      from item_g ig join itens i on i.opcao = ig.opcao and i.item = ig.item
      where ig.opcao = ro.opcao and ig.relevante and not (ig.grupos && ro.main_food_groups)
    ) comp on true
  ),
  porcao as (
    select calc.*,
           case when g_prescrito is not null and g_receita > 0
                then least(6, greatest(0.25, round(g_prescrito / g_receita * 20) / 20))
                else 1 end as porcoes,
           case when g_prescrito is not null and g_receita > 0 then 'dieta' else 'receita' end as origem_porcao
    from calc
  ),
  pontuado as (
    select p.*,
           round(p.porcoes * coalesce(p.calories, (p.macros_porcao->>'kcal')::numeric, 0))::int as pk,
           round(p.porcoes * coalesce((p.macros_porcao->>'proteina')::numeric, 0), 1) as pp,
           round(p.porcoes * coalesce((p.macros_porcao->>'carboidrato')::numeric, 0), 1) as pc,
           round(p.porcoes * coalesce((p.macros_porcao->>'gordura')::numeric, 0), 1) as pg
    from porcao p
  ),
  com_score as (
    select pt.*,
           case when pt.a_kcal is null or not pt.verificado then null
                else round(3.0 * abs(pt.pp - pt.a_p) / greatest(pt.a_p, 10)
                         + 1.5 * abs(pt.pc - pt.a_c) / greatest(pt.a_c, 15)
                         + 1.0 * abs(pt.pg - pt.a_g) / greatest(pt.a_g, 8), 3) end as sc
    from pontuado pt
  ),
  melhor as (
    select distinct on (cs.id) cs.*
    from com_score cs
    order by cs.id, (cs.sc is null), cs.sc, cs.fora, cs.opcao
  )
  select m.id, m.title, m.category, m.diet, m."time", m.difficulty, m.calories, m.image_url, m.rating,
         m.preparation_style,
         case when m.main_foods && m.canonicos then 'especifico' else 'generico' end,
         m.fora,
         m.opcao,
         cardinality(m.op_carb) = 0 or m.main_food_groups && m.op_carb,
         m.porcoes, m.origem_porcao,
         m.pk,
         case when m.verificado then m.pp end,
         case when m.verificado then m.pc end,
         case when m.verificado then m.pg end,
         m.verificado,
         round(m.a_kcal)::int, round(m.a_p, 1), round(m.a_c, 1), round(m.a_g, 1),
         m.complementos,
         m.sc,
         case when m.origem_porcao = 'dieta' then (
           select jsonb_build_object(
                    'grupo', m.anc_grupo,
                    'item', r.alternativa,
                    'quantidade', r.quantidade,
                    'unidade', r.unidade,
                    'g_prescrito', round(m.g_prescrito),
                    'g_receita_porcao', round(m.g_receita))
           from res r where r.opcao = m.opcao and r.item = m.anc_item and r.grupo = m.anc_grupo
           order by r.alternativa limit 1) end
  from melhor m, cfg c
  order by
    case
      when c.slot is null then 0
      when m.category = c.slot then 0
      when c.slot in ('almoço','jantar') and m.category in ('almoço','jantar') then 0
      when c.slot = 'café da manhã' and m.category = 'lanche' then 1
      when c.slot = 'lanche' and m.category in ('café da manhã','sobremesa') then 1
      else 2
    end,
    case when m.main_foods && m.canonicos then 0 else 1 end,
    case when cardinality(m.op_carb) = 0 or m.main_food_groups && m.op_carb then 0 else 1 end,
    m.sc asc nulls last,
    case when m.fora <= 15 then 0 else 1 end,
    case when m.preparation_style = 'leve' then 0 else 1 end,
    m.rating desc nulls last
  limit greatest(coalesce(p_limit, 24), 1)
$function$;

