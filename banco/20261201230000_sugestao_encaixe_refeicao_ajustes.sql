-- =============================================================================
-- Sugestão por dieta: porção encaixada na refeição inteira e ajustes de preparo
-- =============================================================================
--
-- Problema (teste do Aron, 2026-12-01): na Refeição 3 (2 fatias de pão, 60 g de
-- atum/frango/2 ovos, 15 g de ricota, salada, fruta) a Rabanada de Leite de Coco
-- aparecia com 2,4 porções e 770 kcal. A porção vinha de UM alimento-âncora, o
-- primeiro de proteína: 60 g de ovo na dieta / 25 g de ovo por porção. Só que ali
-- o ovo só empana o pão; ancorar nele multiplicou o pão por 2,4 (120 g contra 50 g
-- prescritos). E o limite de "50 kcal fora da dieta" olhava só os secundários pela
-- tabela food_kcal, que contava o leite de coco como leite vegetal (20 kcal em vez
-- de 79 por porção).
--
-- Regra nova (usa `recipes.composicao_porcao`, migração 20261201220000):
--
-- 1. Casamento. Cada item da opção da dieta casa com o grupo da receita que mais
--    pesa em caloria entre as alternativas dele (um item, um grupo; um grupo, um
--    item). Vale para qualquer grupo com quantidade na dieta, não só os principais.
--    Hortaliça, água, tempero, cogumelo e alga não entram (não pesam na conta).
--
-- 2. Porção. Em vez de uma âncora, a porção é a que melhor encaixa TODOS os
--    alimentos casados, pesados pela caloria (mínimos quadrados):
--        p = soma(r_i * t_i) / soma(r_i^2)
--    r_i = kcal do grupo i numa porção da receita, t_i = kcal prescrita do item.
--    Ingrediente pequeno (o ovo que empana) quase não puxa a conta; o que domina a
--    receita (o pão) manda. Arredondada em 0,05, entre 0,25 e 4.
--
-- 3. Caloria fora da dieta, agora pela receita inteira:
--        fora = kcal total da porção
--               - soma(min(p*r_i, t_i))      (o que está dentro do prescrito)
--               - hortaliça, água, tempero, adoçante e grupos livres da opção
--    Passar do prescrito também conta como fora (pão a mais é pão fora da dieta).
--    Receita sem cálculo completo segue a regra antiga (secundários, food_kcal).
--
-- 4. Ajustes de preparo, propostos quando o ingrediente não é da dieta e economiza
--    10 kcal ou mais na refeição (valores das tabelas, nunca estimados):
--      adocante      açúcar, açúcar mascavo, mel  -> adoçante culinário (0 kcal)
--      air_fryer     óleo de fritura por imersão; ou gordura até 15 g/porção para
--                    dourar/fritar/selar/grelhar na frigideira (sem refogado)
--                    -> air fryer sem óleo
--      menos_oleo    gordura de refogar/untar em frigideira ou panela (sem forno)
--                    -> no máximo 1 colher de chá (5 g) na refeição
--      leite_vegetal leite de coco -> bebida vegetal sem açúcar (kcal de
--                    nutrientes.leite_vegetal)
--    A receita entra se `fora` depois dos ajustes ficar em até 50 kcal (a mesma
--    franquia de 2026-11-28) e se os ajustes tirarem no máximo 40% das calorias
--    da porção: mais que isso a receita vira outra (o Pudim de Pão com Leite de
--    Coco perderia 48% e fica de fora; a rabanada perde 36% e entra). O selo mostra o fora já com os ajustes, e a lista de
--    ajustes vai junto (coluna `ajustes`), para o usuário e o nutricionista verem.
--
-- 5. Item da dieta coberto pela receita em menos de 60% vira complemento com o que
--    falta ("Complete com ..."), marcado `parcial`.
--
-- Colunas novas: `ajustes` [{codigo, nome, economia_kcal}], `fora_sem_ajuste`,
-- `equivalencia` [{grupo, item, g_prescrito, g_receita, cobertura}].
-- `ancora` continua (o alimento casado de maior peso), `outside_kcal` passa a ser o
-- fora depois dos ajustes, e porcao_kcal/macros já descontam os ajustes.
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
               complementos jsonb, score numeric, ancora jsonb,
               ajustes jsonb, fora_sem_ajuste integer, equivalencia jsonb)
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
            'frango','atum','sardinha','queijo_branco','queijo_amarelo','batata_doce'] as aceitos_lanche,
      (select n.kcal from public.nutrientes n where n.canonical = 'leite_vegetal') as kcal_leite_vegetal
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
  -- prescrito por item e grupo (média entre as alternativas do mesmo grupo)
  presc as (
    select opcao, item, grupo, avg(g) as g, avg(g*kcal/100) as t,
           avg(g*proteina/100) as tp, avg(g*carboidrato/100) as tc, avg(g*gordura/100) as tg
    from val where g > 0 and grupo not in ('hortalica','agua','tempero','cogumelo','alga')
    group by opcao, item, grupo
  ),
  livre_g as (select distinct opcao, grupo from res where livre),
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
           r.macros_porcao, r.main_food_grams, coalesce(r.composicao_porcao, '[]'::jsonb) as composicao,
           public.normalize_food_term(array_to_string(r.instructions, ' ')) as preparo,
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
    select cd.*, o.opcao, o.canonicos, o.carb as op_carb, f.fora_sec
    from cand cd
    join op o on cd.main_food_groups && o.grupos and cd.main_food_groups <@ o.grupos
    cross join lateral (
      select coalesce(sum(e.v::numeric) filter (where e.k <> all(o.grupos)), 0)::int as fora_sec
      from jsonb_each_text(cd.secondary_kcal) e(k, v)) f
    where (cardinality(o.prot) = 0 or cd.main_food_groups && o.prot)
      and (not coalesce(o.apenas_leve,false) or lower(cd.category) in ('lanche','café da manhã','sobremesa'))
  ),
  -- caloria e peso de cada grupo numa porção da receita
  rg as (
    select cd.id, e->>'grupo' as grupo, sum((e->>'kcal')::numeric) as r, sum((e->>'g')::numeric) as gr
    from cand cd, jsonb_array_elements(cd.composicao) e
    where e->>'grupo' is not null
    group by cd.id, e->>'grupo'
  ),
  casa0 as (
    select ro.id, ro.opcao, pr.item, pr.grupo, pr.g as gp, pr.t, pr.tp, pr.tc, pr.tg, rg.r, rg.gr,
           row_number() over (partition by ro.id, ro.opcao, pr.item order by rg.r desc, pr.grupo) as rk_item
    from ro
    join presc pr on pr.opcao = ro.opcao
    join rg on rg.id = ro.id and rg.grupo = pr.grupo
    where rg.r > 0
  ),
  casa as (
    select * from (
      select c.*, row_number() over (partition by c.id, c.opcao, c.grupo order by c.t desc, c.item) as rk_grupo
      from casa0 c where c.rk_item = 1) x
    where x.rk_grupo = 1
  ),
  fit as (
    select c.id, c.opcao, sum(c.r * c.t) / nullif(sum(c.r * c.r), 0) as p_raw
    from casa c group by c.id, c.opcao
  ),
  porcao as (
    select ro.*,
           case when f.p_raw is not null then least(4, greatest(0.25, round(f.p_raw * 20) / 20)) else 1 end as porcoes,
           case when f.p_raw is not null then 'dieta' else 'receita' end as origem_porcao
    from ro left join fit f on f.id = ro.id and f.opcao = ro.opcao
  ),
  -- ingredientes que têm ajuste de preparo
  aj as (
    select cd.id, e->>'nome' as nome, e->>'grupo' as grupo,
           (e->>'kcal')::numeric as kcal, (e->>'g')::numeric as g,
           (e->>'p')::numeric as p, (e->>'c')::numeric as c, (e->>'gd')::numeric as gd,
           case
             when e->>'alimento' in ('acucar','acucar_mascavo','mel') then 'adocante'
             when coalesce((e->>'fritura')::boolean, false) then 'air_fryer'
             when e->>'alimento' in ('oleo','oleo_coco','azeite','manteiga','dende','oleo_gergelim')
                  and cd.preparo ~ '\m(doure|dourar|dourem|frite|fritar|sele|selar|grelhe|grelhar)\M'
                  and cd.preparo ~ 'frigideira' and cd.preparo !~ '\mrefog'
                  and (e->>'g')::numeric <= 15 then 'air_fryer'
             when e->>'alimento' in ('oleo','oleo_coco','azeite','manteiga','dende','oleo_gergelim')
                  and cd.preparo ~ '(frigideira|panela|refog|doure|unte)'
                  and cd.preparo !~ '\m(forno|asse|assar)\M' then 'menos_oleo'
             when e->>'alimento' = 'leite_coco' then 'leite_vegetal'
           end as codigo
    from cand cd, jsonb_array_elements(cd.composicao) e
  ),
  contas as (
    select pc.*,
           coalesce(pc.calories, (pc.macros_porcao->>'kcal')::numeric, 0) * pc.porcoes as total,
           d.dentro, d.a_kcal, d.a_p, d.a_c, d.a_g, nt.neutro,
           coalesce(ax.eco, 0) as eco, coalesce(ax.dp, 0) as dp, coalesce(ax.dc, 0) as dc, coalesce(ax.dg, 0) as dg,
           coalesce(ax.j, '[]'::jsonb) as ajustes_j
    from porcao pc
    cross join cfg
    left join lateral (
      select sum(least(pc.porcoes * c.r, c.t)) as dentro,
             sum(c.t) as a_kcal, sum(c.tp) as a_p, sum(c.tc) as a_c, sum(c.tg) as a_g
      from casa c where c.id = pc.id and c.opcao = pc.opcao
    ) d on true
    left join lateral (
      select coalesce(sum(pc.porcoes * (e->>'kcal')::numeric), 0) as neutro
      from jsonb_array_elements(pc.composicao) e
      where e->>'grupo' in ('hortalica','agua','tempero','cogumelo','alga')
         or e->>'alimento' = 'adocante'
         or exists (select 1 from livre_g l where l.opcao = pc.opcao and l.grupo = e->>'grupo')
    ) nt on true
    left join lateral (
      select jsonb_agg(jsonb_build_object('codigo', x.codigo, 'nome', x.nome, 'economia_kcal', round(x.eco))
                       order by x.eco desc) as j,
             sum(x.eco) as eco,
             sum(x.fr * pc.porcoes * x.p) as dp, sum(x.fr * pc.porcoes * x.c) as dc, sum(x.fr * pc.porcoes * x.gd) as dg
      from (
        select a.codigo, a.nome, a.p, a.c, a.gd, e2.eco, e2.eco / nullif(pc.porcoes * a.kcal, 0) as fr
        from aj a
        cross join lateral (select case a.codigo
               when 'menos_oleo' then greatest(0, pc.porcoes * a.g - 5) * a.kcal / nullif(a.g, 0)
               when 'leite_vegetal' then pc.porcoes * a.kcal
                    * greatest(0, 1 - cfg.kcal_leite_vegetal / nullif(a.kcal / nullif(a.g, 0) * 100, 0))
               else pc.porcoes * a.kcal end as eco) e2
        where a.id = pc.id and a.codigo is not null and a.kcal > 0
          and not exists (select 1 from casa c where c.id = pc.id and c.opcao = pc.opcao and c.grupo = a.grupo)
          and not exists (select 1 from livre_g l where l.opcao = pc.opcao and l.grupo = a.grupo)
      ) x
      where x.eco >= 10
    ) ax on true
  ),
  pontuado as (
    select ct.*,
           round(ct.total - ct.dentro - ct.neutro)::int as fora_bruto,
           round(ct.total - ct.dentro - ct.neutro - ct.eco)::int as fora_aj,
           round(ct.total - ct.eco)::int as pk,
           round(ct.porcoes * coalesce((ct.macros_porcao->>'proteina')::numeric, 0) - ct.dp, 1) as pp,
           round(ct.porcoes * coalesce((ct.macros_porcao->>'carboidrato')::numeric, 0) - ct.dc, 1) as pc,
           round(ct.porcoes * coalesce((ct.macros_porcao->>'gordura')::numeric, 0) - ct.dg, 1) as pg
    from contas ct
    where ct.dentro is not null or not ct.verificado
  ),
  filtrado as (
    select pt.*,
           case when pt.verificado then greatest(pt.fora_aj, 0) else pt.fora_sec end as fora,
           case when pt.verificado then greatest(pt.fora_bruto, 0) else pt.fora_sec end as fora_sem
    from pontuado pt
    where (pt.verificado and pt.fora_aj <= 50 and pt.eco <= 0.4 * pt.total)
       or (not pt.verificado and pt.fora_sec <= 50)
  ),
  com_score as (
    select f.*,
           case when f.a_kcal is null or not f.verificado then null
                else round(3.0 * abs(f.pp - f.a_p) / greatest(f.a_p, 10)
                         + 1.5 * abs(f.pc - f.a_c) / greatest(f.a_c, 15)
                         + 1.0 * abs(f.pg - f.a_g) / greatest(f.a_g, 8)
                         + greatest(f.fora, 0) / 100.0
                         + jsonb_array_length(f.ajustes_j) * 0.1, 3) end as sc
    from filtrado f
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
         -- complementos: itens relevantes da opção que a receita não cobre, e o que falta dos cobertos em parte
         (select coalesce(jsonb_agg(x.j order by x.item), '[]'::jsonb) from (
            select i.item, jsonb_build_object(
                     'quantidade', i.quantidade, 'unidade', i.unidade, 'alternativas', to_jsonb(i.alternativas),
                     'tipo', case when cardinality(ig.carb) > 0 then 'carboidrato'
                                  when cardinality(ig.prot) > 0 then 'proteina' else 'outro' end,
                     'parcial', false) as j
            from item_g ig join itens i on i.opcao = ig.opcao and i.item = ig.item
            where ig.opcao = m.opcao and ig.relevante
              and not exists (select 1 from casa c where c.id = m.id and c.opcao = m.opcao and c.item = ig.item)
            union all
            select i.item, jsonb_build_object(
                     'quantidade', case when lower(coalesce(i.unidade,'')) in ('g','gramas','grama','ml')
                                        then greatest(5, round(i.quantidade * (1 - m.porcoes * c.gr / c.gp) / 5) * 5)
                                        else greatest(0.5, round(i.quantidade * (1 - m.porcoes * c.gr / c.gp) * 2) / 2) end,
                     'unidade', i.unidade, 'alternativas', to_jsonb(i.alternativas),
                     'tipo', case when cardinality(ig.carb) > 0 then 'carboidrato'
                                  when cardinality(ig.prot) > 0 then 'proteina' else 'outro' end,
                     'parcial', true)
            from casa c
            join itens i on i.opcao = c.opcao and i.item = c.item
            join item_g ig on ig.opcao = c.opcao and ig.item = c.item
            where c.id = m.id and c.opcao = m.opcao and ig.relevante
              and m.porcoes * c.gr / c.gp < 0.6
          ) x),
         m.sc,
         case when m.origem_porcao = 'dieta' then (
           select jsonb_build_object(
                    'grupo', c.grupo,
                    'item', (select r.alternativa from res r where r.opcao = c.opcao and r.item = c.item and r.grupo = c.grupo
                             order by r.alternativa limit 1),
                    'g_prescrito', round(c.gp),
                    'g_receita_porcao', round(c.gr))
           from casa c where c.id = m.id and c.opcao = m.opcao
           order by c.r * c.t desc limit 1) end,
         m.ajustes_j,
         m.fora_sem,
         (select coalesce(jsonb_agg(jsonb_build_object(
                   'grupo', c.grupo,
                   'item', (select r.alternativa from res r where r.opcao = c.opcao and r.item = c.item and r.grupo = c.grupo
                            order by r.alternativa limit 1),
                   'g_prescrito', round(c.gp),
                   'g_receita', round(m.porcoes * c.gr),
                   'cobertura', round(m.porcoes * c.gr / c.gp, 2)) order by c.r * c.t desc), '[]'::jsonb)
          from casa c where c.id = m.id and c.opcao = m.opcao)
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
