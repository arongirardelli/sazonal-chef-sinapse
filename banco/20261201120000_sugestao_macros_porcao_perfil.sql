-- Sugestão por dieta, versão 2: proteína obrigatória, macros, porção ajustada,
-- filtro de tempo, perfil de proteína e porções no cardápio.
--
-- Motivo: teste do nutricionista nutricionista parceiro em 30/11/2026 com a dieta real de
-- um paciente. O lanche tinha ovo ou atum + pão + vegetais e o app sugeriu
-- "Bruschetta de abobrinha com ricota e mel" e smoothie de banana: todos os
-- alimentos estavam autorizados (contenção), mas a receita tirava a proteína que
-- a refeição prescreve. Decisões de Aron em 01/12/2026 (ver docs/DECISIONS.md):
--
--  1) PROTEÍNA OBRIGATÓRIA. Se a opção da refeição prescreve proteína (food_kind
--     'proteina' ou whey), a receita só entra com ao menos uma proteína principal
--     autorizada naquela opção. Carboidrato NÃO é filtro: só ordena (a receita
--     que cobre o carboidrato sobe) e o card diz "complete com" o que faltar.
--  2) OPÇÃO POR OPÇÃO. Blocos "Opção 1 / Ou" da dieta são alternativas, não um
--     cardápio para misturar. A receita tem que caber inteira em UMA opção
--     (contenção, proteína, kcal fora da dieta), e os macros-alvo são os dessa opção.
--  3) MACROS. quantity/unit da dieta passam a ser usados (antes eram só
--     informativos) para calcular os macros-alvo de cada opção pela tabela
--     nutrientes. Item sem quantidade é ignorado, nunca reprova a dieta.
--     Os macros por porção da receita ficam pré-calculados em recipes.macros_porcao.
--  4) FATOR DE COCÇÃO. A tabela nutrientes tem valores de alimento cozido para
--     grãos e carnes (como a dieta prescreve), mas a receita lista o peso cru
--     ("1,5 xícara de arroz"). nutrientes.fator_coccao = peso cozido / peso cru
--     (rendimento de cocção, USDA Table of Cooking Yields e tabelas de rendimento
--     de técnica dietética). Só se aplica quando o nome do ingrediente não diz
--     que já está cozido. Pescados ficam com fator 1 porque os valores da tabela
--     para eles já são do alimento cru. NÃO recalcula recipes.calories: a diferença
--     vai para auditoria (view calorias_divergentes) para revisão manual.
--  5) PORÇÃO AJUSTADA. Quantas porções da receita equivalem à quantidade
--     prescrita do alimento principal (proteína primeiro), em passos de 0,5.
--  6) PERFIL. Dieta sem nenhuma carne/peixe autorizada é vegetariana; sem ovo nem
--     laticínio também, vegana. Nesses perfis nenhum ingrediente de origem animal
--     entra, nem secundário dentro da franquia de 50 kcal (caldo de galinha etc.).
--  7) TEMPO. p_max_time filtra no banco, antes do limite.
--  8) CARDÁPIO. menu_recipes.servings: quantas porções a pessoa vai cozinhar.
--     Nulo = rendimento original (comportamento anterior). A lista de compras
--     escala as quantidades por essa escolha.
--
-- Mantidas intactas: contenção estrita, até 50 kcal fora da dieta, nenhum
-- secundário acima de 200 kcal, só leve/moderado, coerência de horário.
-- A função antiga suggest_recipes_for_meal continua existindo para a versão
-- publicada do app até o deploy do front novo.

-- ---------------------------------------------------------------------------
-- 1) Tabela nutrientes: fator de cocção e peso do scoop de whey
-- ---------------------------------------------------------------------------
alter table public.nutrientes add column if not exists fator_coccao numeric not null default 1;
comment on column public.nutrientes.fator_coccao is
  'Peso cozido / peso cru. Aplicado ao ingrediente de receita sem "cozido/assado/grelhado..." no nome, '
  'porque os valores desta tabela são do alimento cozido. 1 = valor já é da forma usada na receita.';

update public.nutrientes n set fator_coccao = v.f
from (values
  -- grãos e massas (seco para cozido)
  ('arroz', 2.5), ('macarrao', 2.5), ('lentilha', 2.5), ('quinoa', 3.0),
  -- aves (cru para grelhado/assado)
  ('frango', 0.75), ('peru', 0.75),
  -- bovinos
  ('patinho', 0.70), ('alcatra', 0.70), ('acem', 0.70), ('coxao', 0.70), ('lagarto', 0.70),
  ('contra_file', 0.70), ('file_mignon', 0.70), ('maminha', 0.70), ('musculo', 0.70),
  ('carne_moida', 0.70), ('carne_bovina', 0.70),
  -- suínos
  ('lombo_suino', 0.75), ('bisteca', 0.75), ('pernil', 0.75)
) as v(c, f)
where n.canonical = v.c;

-- 1 scoop de whey = 30 g (antes caía no padrão de 100 g por unidade).
update public.nutrientes set gramas_por_unidade = 30 where canonical = 'whey';

-- Conversões de medida que caíam no padrão de 100 g por unidade.
create or replace function public.qty_in_grams(p_quantity numeric, p_unit text, p_canonical text DEFAULT NULL::text)
 returns numeric
 language sql
 immutable
as $function$
  select coalesce(p_quantity, 0) * case
    when public.normalize_food_term(p_unit) ~ 'colher(es)? de sopa'  then 15
    when public.normalize_food_term(p_unit) ~ 'colher(es)? de cha'   then 5
    when public.normalize_food_term(p_unit) ~ 'colher(es)? de cafe'  then 2
    when public.normalize_food_term(p_unit) ~ '^xicara'             then 200
    when public.normalize_food_term(p_unit) ~ '^fatia'              then 20
    when public.normalize_food_term(p_unit) ~ '^lata'               then 300
    when public.normalize_food_term(p_unit) ~ '^dente'              then 4
    when public.normalize_food_term(p_unit) ~ '^ramo'               then 3
    when public.normalize_food_term(p_unit) ~ '^pitada'             then 0.5
    when public.normalize_food_term(p_unit) ~ '^gota'               then 0
    when public.normalize_food_term(p_unit) = 'kg'                  then 1000
    when public.normalize_food_term(p_unit) = 'l'                   then 1000
    when public.normalize_food_term(p_unit) ~ '^(g|ml)$'            then 1
    when public.normalize_food_term(p_unit) ~ 'gosto'               then 0
    else coalesce((select gramas_por_unidade from public.nutrientes where canonical = p_canonical), 100)
  end
$function$;

-- ---------------------------------------------------------------------------
-- 2) Origem animal na ontologia (perfil vegetariano/vegano)
-- ---------------------------------------------------------------------------
alter table public.food_aliases add column if not exists origem text
  check (origem in ('carne','ovo','laticinio','mel'));
comment on column public.food_aliases.origem is
  'Origem animal do alimento: carne (inclui aves, peixes, frutos do mar, embutidos, gelatina, caldos de carne), '
  'ovo, laticinio (inclui whey, manteiga, creme de leite), mel. Nulo = vegetal.';

update public.food_aliases set origem = null;
update public.food_aliases set origem = 'carne'
 where food_kind = 'proteina' and canonical not in ('ovo','clara','soja','tofu','jaca');
update public.food_aliases set origem = 'ovo' where canonical in ('ovo','clara','merengue');
update public.food_aliases set origem = 'laticinio'
 where canonical in ('leite','iogurte','queijo_branco','queijo_amarelo','creme_azedo','whey');
update public.food_aliases set origem = 'carne'
 where canonical = 'caldo' and alias_norm ~ '(carne|frango|galinha|peixe|bacon)';
update public.food_aliases set origem = 'carne'
 where canonical = 'gelatina';
update public.food_aliases set origem = 'carne'
 where canonical = 'molho' and alias_norm ~ '(peixe|anchova|ostra)';
update public.food_aliases set origem = 'ovo'
 where canonical = 'molho' and alias_norm ~ '^maionese$';
update public.food_aliases set origem = 'laticinio'
 where canonical = 'molho' and alias_norm ~ '(pesto|caesar)';
update public.food_aliases set origem = 'laticinio'
 where canonical = 'gordura' and alias_norm ~ '(manteiga|creme de leite|nata|ghee)' and alias_norm !~ 'vegana';
update public.food_aliases set origem = 'laticinio'
 where canonical = 'acucar' and alias_norm ~ '(doce de leite|leite condensado)' and alias_norm !~ 'coco';
update public.food_aliases set origem = 'mel'
 where canonical = 'acucar' and alias_norm ~ '^mel\y';

-- ---------------------------------------------------------------------------
-- 3) Receita: macros por porção, gramas cozidas dos alimentos principais, origens
-- ---------------------------------------------------------------------------
alter table public.recipes add column if not exists macros_porcao jsonb;
alter table public.recipes add column if not exists main_food_grams jsonb not null default '{}'::jsonb;
alter table public.recipes add column if not exists origens text[] not null default '{}';
comment on column public.recipes.macros_porcao is
  'Derivado (recalc_recipe_nutrition): {kcal, proteina, carboidrato, gordura, completo, faltando[]} por porção, '
  'calculado dos ingredientes pela tabela nutrientes com fator de cocção. completo=false quando há ingrediente '
  '>= 5 g sem ontologia ou sem linha em nutrientes (listado em faltando).';
comment on column public.recipes.main_food_grams is
  'Derivado: gramas por porção, já na forma cozida, de cada grupo principal. Base da porção ajustada à dieta.';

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
           i->>'name' as nome, public.normalize_food_term(i->>'name') as nn,
           nullif(i->>'quantity','')::numeric as q, i->>'unit' as u
    from public.recipes r
    cross join lateral jsonb_array_elements(coalesce(r.structured_ingredients,'[]'::jsonb)) i
    where (p_ids is null or r.id = any(p_ids))
  ), res as (
    select ing.*, fa.canonical, coalesce(fa.parent, fa.canonical) as grupo, fa.food_kind, fa.origem,
           n.canonical is not null as tem_tabela,
           n.kcal, n.proteina, n.carboidrato, n.gordura,
           public.qty_in_grams(ing.q, ing.u, fa.canonical) as g_cru,
           case when ing.nn ~ '(cozid|assad|grelhad|desfiad|pront|enlatad|conserva|refogad|frit|cozinhad|defumad)'
                then 1 else coalesce(n.fator_coccao, 1) end as fator
    from ing
    left join public.food_aliases fa on fa.alias_norm = ing.nn
    left join public.nutrientes n on n.canonical = fa.canonical
    where ing.nn !~ 'opcional'
  ), macros as (
    select id,
      round(sum(g_cru*fator*kcal/100)        filter (where tem_tabela) / max(porcoes))::int     as kcal,
      round(sum(g_cru*fator*proteina/100)    filter (where tem_tabela) / max(porcoes), 1)       as proteina,
      round(sum(g_cru*fator*carboidrato/100) filter (where tem_tabela) / max(porcoes), 1)       as carboidrato,
      round(sum(g_cru*fator*gordura/100)     filter (where tem_tabela) / max(porcoes), 1)       as gordura,
      coalesce(array_agg(distinct nome) filter (where not tem_tabela and g_cru >= 5), '{}')     as faltando,
      coalesce(array_agg(distinct origem) filter (where origem is not null), '{}')              as origens
    from res group by id
  ), principais as (
    select id, jsonb_object_agg(grupo, gramas) as j from (
      select id, grupo, round(sum(g_cru*fator)/max(porcoes), 1) as gramas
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
          'completo', cardinality(m.faltando) = 0, 'faltando', to_jsonb(m.faltando)),
        main_food_grams = coalesce(p.j, '{}'::jsonb),
        origens = m.origens
    from macros m left join principais p on p.id = m.id
    where r.id = m.id
    returning 1
  )
  select count(*) into v from upd;
  return v;
end $function$;

-- exec_pos_lote passa a recalcular também os macros (mesmo corpo anterior + recalc).
create or replace function public.exec_pos_lote()
 returns table(classificadas integer, remapeadas integer)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_class int; v_map int;
begin
  update public.recipes
  set preparation_style = public.classify_preparation_style(title, category, instructions, structured_ingredients)
  where preparation_style is null;
  get diagnostics v_class = row_count;

  with matched as (
    select r.id as recipe_id, fa.canonical, coalesce(fa.parent, fa.canonical) as grupo
    from public.recipes r
    cross join lateral jsonb_array_elements(r.structured_ingredients) i
    join public.food_aliases fa on fa.alias_norm = public.normalize_food_term(i->>'name')
    where fa.food_kind in ('proteina','carboidrato','suplemento')
       or (fa.food_kind='fruta'     and public.qty_in_grams((i->>'quantity')::numeric, i->>'unit', fa.canonical) >= 50)
       or (fa.food_kind='laticinio' and public.qty_in_grams((i->>'quantity')::numeric, i->>'unit', fa.canonical) >= 60)
  ), agg as (
    select recipe_id, array_agg(distinct canonical) foods, array_agg(distinct grupo) grupos
    from matched group by recipe_id
  ), upd as (
    update public.recipes r
    set main_foods = coalesce(agg.foods,'{}'), main_food_groups = coalesce(agg.grupos,'{}')
    from agg where r.id = agg.recipe_id returning 1
  )
  select count(*) into v_map from upd;

  with ing as (
    select r.id, greatest(coalesce(r.servings,1),1) as porcoes, fa.canonical,
           coalesce(fa.parent, fa.canonical) as grupo, fa.food_kind, fa.alias_norm,
           public.qty_in_grams(nullif(regexp_replace(coalesce(i->>'quantity',''),'[^0-9.]','','g'),'')::numeric,
                               i->>'unit', fa.canonical) as gramas,
           coalesce(k.kcal_100g, 0) as kcal
    from public.recipes r
    cross join lateral jsonb_array_elements(r.structured_ingredients) i
    join public.food_aliases fa on fa.alias_norm = public.normalize_food_term(i->>'name')
    left join public.food_kcal k on k.canonical = fa.canonical
  ), sec as (
    select id, grupo,
           round(sum(case when alias_norm ~ '^(azeite|oleo)' and canonical in ('gordura','gordura_fritura')
                          then greatest(gramas/porcoes - 10, 0) * kcal / 100
                          else gramas/porcoes * kcal / 100 end)) as k
    from ing
    where canonical <> 'hortalica'
      and alias_norm !~ '(adocante|xilitol|eritritol|stevia|estevia)'
      and not (food_kind in ('proteina','carboidrato','suplemento')
            or (food_kind='fruta' and gramas >= 50)
            or (food_kind='laticinio' and gramas >= 60))
    group by 1, 2
  ), por_receita as (
    select id, jsonb_object_agg(grupo, k) as j from sec where k > 0 group by id
  ), alvo as (
    select r.id, coalesce(p.j, '{}'::jsonb) as j
    from public.recipes r left join por_receita p on p.id = r.id
  )
  update public.recipes r
  set secondary_kcal = alvo.j
  from alvo
  where r.id = alvo.id and r.secondary_kcal is distinct from alvo.j;

  perform public.recalc_recipe_nutrition();

  classificadas := v_class; remapeadas := v_map; return next;
end $function$;

-- ---------------------------------------------------------------------------
-- 4) Auditoria: nada é ignorado em silêncio
-- ---------------------------------------------------------------------------
create or replace view public.macros_lacunas
with (security_invoker = on) as
select i->>'name' as ingrediente,
       case when fa.canonical is null then 'sem ontologia' else 'sem linha em nutrientes' end as motivo,
       fa.canonical,
       count(distinct r.id) as receitas,
       round(percentile_cont(0.5) within group (order by public.qty_in_grams(nullif(i->>'quantity','')::numeric, i->>'unit', fa.canonical))::numeric) as gramas_mediana
from public.recipes r
cross join lateral jsonb_array_elements(coalesce(r.structured_ingredients,'[]'::jsonb)) i
left join public.food_aliases fa on fa.alias_norm = public.normalize_food_term(i->>'name')
left join public.nutrientes n on n.canonical = fa.canonical
where n.canonical is null
  and public.normalize_food_term(i->>'name') !~ 'opcional'
  and public.qty_in_grams(nullif(i->>'quantity','')::numeric, i->>'unit', fa.canonical) >= 5
group by 1, 2, 3
order by receitas desc, 1;

comment on view public.macros_lacunas is
  'Ingredientes de receita (>= 5 g) que ficam fora do cálculo de macros. Rodar após cada lote; '
  'corrigir inserindo alias em food_aliases ou linha em nutrientes, nunca ignorando.';

-- Calorias publicadas que divergem dos macros recalculados com fator de cocção.
create or replace view public.calorias_divergentes
with (security_invoker = on) as
select r.id, r.title, r.servings, r.calories as kcal_publicada,
       (r.macros_porcao->>'kcal')::int as kcal_recalculada,
       round(100.0 * ((r.macros_porcao->>'kcal')::int - r.calories) / nullif(r.calories,0)) as diferenca_pct,
       (r.macros_porcao->>'completo')::boolean as macros_completos
from public.recipes r
where r.macros_porcao is not null and r.calories > 0
  and abs((r.macros_porcao->>'kcal')::int - r.calories) > 0.15 * r.calories
order by abs((r.macros_porcao->>'kcal')::int - r.calories) desc;

-- ---------------------------------------------------------------------------
-- 5) Dieta: itens, macros-alvo por opção e perfil
-- ---------------------------------------------------------------------------
create or replace function public.diet_meal_items(p_meal jsonb)
 returns table(opcao int, item int, quantidade numeric, unidade text, livre boolean, alternativas text[], raw text)
 language sql
 immutable
as $function$
  select (o.ord - 1)::int, (it.ord - 1)::int,
         case when jsonb_typeof(it.v->'quantity') = 'number' then (it.v->>'quantity')::numeric end,
         nullif(it.v->>'unit',''),
         coalesce((it.v->>'free_amount')::boolean, false),
         array(select jsonb_array_elements_text(coalesce(it.v->'alternatives','[]'::jsonb))),
         it.v->>'raw'
  from jsonb_array_elements(coalesce(p_meal->'options','[]'::jsonb)) with ordinality o(v, ord)
  cross join lateral jsonb_array_elements(coalesce(o.v->'items','[]'::jsonb)) with ordinality it(v, ord)
$function$;

-- Cada alternativa resolvida. "macro" marca a linha usada para os macros:
-- proteína > carboidrato > laticínio > fruta > gordura > resto, para que
-- "Café com leite desnatado" conte o leite e não o café.
create or replace function public.diet_meal_resolved(p_meal jsonb)
 returns table(opcao int, item int, quantidade numeric, unidade text, livre boolean, alternativa text,
               canonical text, grupo text, food_kind text, origem text, macro boolean)
 language sql
 stable
as $function$
  with alt as (
    select i.opcao, i.item, i.quantidade, i.unidade, i.livre, a.alt,
           rt.canonical, rt.grupo, rt.food_kind
    from public.diet_meal_items(p_meal) i
    cross join lateral unnest(i.alternativas) a(alt)
    cross join lateral public.resolve_food_terms(array[a.alt]) rt
  ), ranked as (
    select alt.*,
           row_number() over (partition by opcao, item, alt order by
             case when food_kind = 'proteina' or (food_kind = 'suplemento' and canonical <> 'creatina') then 1
                  when food_kind = 'carboidrato' then 2 when food_kind = 'laticinio' then 3
                  when food_kind = 'fruta' then 4 when canonical = 'gordura' then 5
                  when canonical in ('hortalica','tempero','agua') then 7 else 6 end, canonical) as rk
    from alt
  )
  select r.opcao, r.item, r.quantidade, r.unidade, r.livre, r.alt, r.canonical, r.grupo, r.food_kind,
         (select max(fa.origem) from public.food_aliases fa where fa.canonical = r.canonical),
         r.rk = 1
  from ranked r
$function$;

-- Macros-alvo de cada opção: soma dos itens com quantidade; cada item é a média
-- das suas alternativas (a dieta diz que são equivalentes).
create or replace function public.diet_meal_targets(p_meal jsonb)
 returns table(opcao int, kcal int, proteina numeric, carboidrato numeric, gordura numeric,
               itens_com_quantidade int, itens_sem_quantidade int, termos_sem_tabela text[])
 language sql
 stable
as $function$
  with res as (select * from public.diet_meal_resolved(p_meal)),
  itens as (select * from public.diet_meal_items(p_meal)),
  val as (
    select r.opcao, r.item, r.alternativa,
           public.qty_in_grams(r.quantidade, r.unidade, r.canonical) as g,
           n.kcal, n.proteina, n.carboidrato, n.gordura
    from res r join public.nutrientes n on n.canonical = r.canonical
    where r.macro and not r.livre and r.quantidade is not null
  ), item_macro as (
    select opcao, item,
           avg(g*kcal/100) as kcal, avg(g*proteina/100) as p,
           avg(g*carboidrato/100) as c, avg(g*gordura/100) as gd
    from val group by opcao, item
  ), sem_tabela as (
    select i.opcao, array_agg(distinct a) as termos
    from itens i cross join lateral unnest(i.alternativas) a
    where not exists (select 1 from res r join public.nutrientes n on n.canonical = r.canonical
                      where r.opcao = i.opcao and r.item = i.item and r.alternativa = a)
    group by i.opcao
  ), ops as (select distinct opcao from itens)
  select o.opcao,
         coalesce(round(sum(m.kcal)),0)::int,
         coalesce(round(sum(m.p),1),0), coalesce(round(sum(m.c),1),0), coalesce(round(sum(m.gd),1),0),
         (select count(*) from itens i where i.opcao = o.opcao and i.quantidade is not null and not i.livre)::int,
         (select count(*) from itens i where i.opcao = o.opcao and (i.quantidade is null or i.livre))::int,
         coalesce((select termos from sem_tabela s where s.opcao = o.opcao), '{}')
  from ops o left join item_macro m on m.opcao = o.opcao
  group by o.opcao
  order by o.opcao
$function$;

-- Perfil de proteína da dieta inteira.
create or replace function public.diet_profile(p_diet jsonb)
 returns text
 language sql
 stable
as $function$
  with res as (
    select d.* from jsonb_array_elements(coalesce(p_diet->'meals','[]'::jsonb)) m
    cross join lateral public.diet_meal_resolved(m) d
  )
  select case
    when not exists (select 1 from res where food_kind in ('proteina','suplemento','laticinio')) then null
    when exists (select 1 from res where origem = 'carne') then 'onivora'
    when exists (select 1 from res where origem in ('ovo','laticinio')) then 'vegetariana'
    else 'vegana' end
$function$;

-- ---------------------------------------------------------------------------
-- 6) Motor de sugestão v2
-- ---------------------------------------------------------------------------
create or replace function public.suggest_recipes_for_diet_meal(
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
               macros_completos boolean,
               alvo_kcal integer, alvo_proteina numeric, alvo_carboidrato numeric, alvo_gordura numeric,
               complementos jsonb, score numeric)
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
  -- grupos de cada item
  item_g as (
    select opcao, item,
           array_agg(distinct grupo) as grupos,
           coalesce(array_agg(distinct grupo) filter (where food_kind = 'proteina'
                    or (food_kind = 'suplemento' and canonical <> 'creatina')), '{}') as prot,
           coalesce(array_agg(distinct grupo) filter (where food_kind = 'carboidrato'), '{}') as carb,
           bool_or(food_kind in ('proteina','suplemento','carboidrato','fruta','laticinio')) as relevante
    from res group by opcao, item
  ),
  -- macros e gramas prescritas por item (média das alternativas)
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
           r.macros_porcao, r.main_food_grams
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
  -- receita x opção em que ela cabe inteira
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
           anc.g_prescrito, anc.grupo as anc_grupo,
           (ro.main_food_grams->>anc.grupo)::numeric as g_receita,
           comp.j as complementos
    from ro
    -- alvo = itens da opção que a receita cobre (o resto a pessoa come como prescrito)
    left join lateral (
      select sum(m.kcal) as kcal, sum(m.p) as p, sum(m.c) as c, sum(m.gd) as gd
      from item_g ig join item_m m on m.opcao = ig.opcao and m.item = ig.item
      where ig.opcao = ro.opcao and ig.grupos && ro.main_food_groups
    ) alvo on true
    -- âncora da porção: item coberto com quantidade, proteína primeiro
    left join lateral (
      select igg.grupo, igg.g as g_prescrito
      from item_g ig join item_grupo_g igg on igg.opcao = ig.opcao and igg.item = ig.item
      where ig.opcao = ro.opcao and igg.grupo = any(ro.main_food_groups)
        and coalesce((ro.main_food_grams->>igg.grupo)::numeric, 0) > 0 and igg.g > 0
      order by case when igg.grupo = any(ig.prot) then 0 when igg.grupo = any(ig.carb) then 1 else 2 end, igg.item
      limit 1
    ) anc on true
    -- complementos: itens relevantes da opção que a receita não cobre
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
                then least(4, greatest(0.5, round(g_prescrito / g_receita * 2) / 2))
                else 1 end as porcoes,
           case when g_prescrito is not null and g_receita > 0 then 'dieta' else 'receita' end as origem_porcao
    from calc
  ),
  pontuado as (
    select p.*,
           round(p.porcoes * coalesce((p.macros_porcao->>'kcal')::numeric, 0))::int as pk,
           round(p.porcoes * coalesce((p.macros_porcao->>'proteina')::numeric, 0), 1) as pp,
           round(p.porcoes * coalesce((p.macros_porcao->>'carboidrato')::numeric, 0), 1) as pc,
           round(p.porcoes * coalesce((p.macros_porcao->>'gordura')::numeric, 0), 1) as pg
    from porcao p
  ),
  com_score as (
    select pt.*,
           case when pt.a_kcal is null or pt.macros_porcao is null then null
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
         m.pk, m.pp, m.pc, m.pg,
         coalesce((m.macros_porcao->>'completo')::boolean, false),
         round(m.a_kcal)::int, round(m.a_p, 1), round(m.a_c, 1), round(m.a_g, 1),
         m.complementos,
         m.sc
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

grant execute on function public.suggest_recipes_for_diet_meal(jsonb, text, text, integer, text, text, integer) to anon, authenticated;
grant execute on function public.diet_meal_targets(jsonb) to anon, authenticated;
grant execute on function public.diet_profile(jsonb) to anon, authenticated;
grant execute on function public.diet_meal_items(jsonb) to anon, authenticated;
grant execute on function public.diet_meal_resolved(jsonb) to anon, authenticated;
revoke execute on function public.recalc_recipe_nutrition(uuid[]) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7) Cardápio: porções por receita e lista de compras escalada
-- ---------------------------------------------------------------------------
alter table public.menu_recipes add column if not exists servings integer
  check (servings is null or (servings between 1 and 60));
comment on column public.menu_recipes.servings is
  'Porções que a pessoa vai cozinhar desta receita. Nulo = rendimento original da receita.';

create or replace function public.refresh_menu_shopping_source(p_menu_id uuid, p_locale text DEFAULT 'pt-BR'::text)
 returns void
 language plpgsql
as $function$
DECLARE
  flat jsonb := '[]'::jsonb;
BEGIN
  -- Flatten de todos os structured_ingredients das receitas do menu.
  -- Tradução: quando p_locale != 'pt-BR' e existir tradução com ingredientes,
  -- usa a versão traduzida (mesma regra de recipeLocalization.ts).
  -- Porções: se menu_recipes.servings estiver preenchido, a quantidade de cada
  -- ingrediente é escalada por servings / recipes.servings. A medida caseira
  -- (household_display) sai, porque descreve a quantidade original.
  SELECT coalesce(jsonb_agg(
           CASE WHEN t.fator IS NULL OR t.fator = 1 OR jsonb_typeof(t.elem->'quantity') <> 'number'
                THEN t.elem
                ELSE (t.elem - 'household_display' - 'household_weight')
                     || jsonb_build_object('quantity', round((t.elem->>'quantity')::numeric * t.fator, 2))
           END), '[]'::jsonb)
  INTO flat
  FROM (
    SELECT jsonb_array_elements(
      CASE
        WHEN p_locale <> 'pt-BR'
          AND rt.structured_ingredients IS NOT NULL
          AND jsonb_array_length(rt.structured_ingredients) > 0
        THEN rt.structured_ingredients
        ELSE r.structured_ingredients
      END
    ) AS elem,
    CASE WHEN mr.servings IS NOT NULL AND coalesce(r.servings, 0) > 0
         THEN mr.servings::numeric / r.servings END AS fator
    FROM public.menu_recipes mr
    JOIN public.recipes r ON r.id = mr.recipe_id
    LEFT JOIN public.recipe_translations rt ON rt.recipe_id = r.id AND rt.locale = p_locale
    WHERE mr.menu_id = p_menu_id
  ) t;

  UPDATE public.user_menus
  SET shopping_source = flat,
      updated_at = now()
  WHERE id = p_menu_id;
END
$function$;

-- Popular os campos derivados agora.
select public.recalc_recipe_nutrition();
