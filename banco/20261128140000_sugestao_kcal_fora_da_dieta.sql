-- Sugestão por dieta: o que NÃO está na dieta só bloqueia se pesar nas calorias.
--
-- Filosofia (Aron, 2026-11-28): a sugestão é aliada do nutricionista. Tempero,
-- molho e ingrediente de preparo que mudam a experiência sem alterar
-- significativamente as calorias são bem-vindos; o que tem caloria relevante e
-- não foi prescrito, não.
--
-- Antes: main_food_groups só via proteína/carboidrato/suplemento (+ fruta >=50g,
-- laticínio >=60g). Tudo classificado como 'outro' era invisível: "Bolo de Coco
-- Gelado" (farinha de amêndoas, coco ralado, leite de coco) era só [ovo] e
-- aparecia no jantar de quem tem omelete e salada.
--
-- Agora:
--  1) food_kcal espelha scripts/lib/nutrientes.mjs (KCAL_100G, TACO/TBCA).
--     seed-lote.mjs sincroniza antes de cada pós-processamento.
--  2) recipes.secondary_kcal = kcal POR PORÇÃO de cada grupo secundário da receita
--     (tudo que não é main_food_group, exceto hortaliça e adoçante). Azeite/óleo
--     têm franquia de 10 g por porção (gordura de preparo).
--  3) resolve_food_terms lê item composto da dieta por partes: "Salada de folhas
--     com azeite" autoriza hortaliça E gordura; "Omelete com queijo minas", ovo E
--     queijo branco.
--  4) suggest_recipes_for_meal: soma das kcal secundárias FORA da dieta <= 50 por
--     porção, e nenhum secundário (mesmo autorizado) acima de 200 kcal por porção.
--     Ordena as mais fiéis primeiro e devolve outside_kcal para a UI mostrar.

create table if not exists public.food_kcal (
  canonical  text primary key,
  kcal_100g  numeric not null,
  updated_at timestamptz not null default now()
);
alter table public.food_kcal enable row level security;

insert into public.food_kcal (canonical, kcal_100g) values ('patinho',219),('alcatra',241),('acem',212),('coxao',219),('lagarto',200),('contra_file',278),('file_mignon',220),('maminha',240),('musculo',197),('costela_bovina',373),('carne_moida',212),('carne_seca',313),('carne_bovina',220),('frango',159),('peru',135),('lombo_suino',210),('bisteca',260),('costela_suina',290),('pernil',262),('bacon',541),('linguica',296),('presunto',94),('salsicha',257),('torresmo',592),('tilapia',96),('salmao',208),('bacalhau',136),('peixe_branco',100),('atum',116),('sardinha',208),('camarao',90),('lula',92),('polvo',82),('mexilhao',86),('cordeiro',258),('ovo',146),('clara',52),('arroz',128),('feijao',76),('batata',52),('batata_doce',77),('mandioca',125),('mandioquinha',80),('inhame',97),('cara',100),('macarrao',158),('lentilha',93),('grao_de_bico',121),('quinoa',120),('cuscuz',113),('tapioca',250),('aveia',394),('pao',300),('fuba',100),('milho',98),('polvilho',351),('farinha_trigo',360),('farinha_mandioca',365),('floco_arroz',373),('ervilha',88),('sagu',355),('leite',47),('iogurte',61),('queijo_branco',264),('queijo_amarelo',330),('fruta',60),('abacate',96),('whey',400),('creatina',0),('gordura',884),('gordura_fritura',88),('farinha_coco',400),('tomate_cereja',18),('acucar',387),('hortalica',30),('tempero',0),('agua',0),('caldo',5),('molho_tomate',32),('molho',120),('leite_vegetal',40),('coco',354),('oleaginosa',600),('semente',500),('chocolate',500),('biscoito',450),('gelatina',0),('espessante',381),('alga',35),('alcachofra',47),('azeitona',115),('suco',45),('processado',500),('queijo_vegetal',280),('vegetal_processado',220),('biomassa',90),('banana_da_terra',128),('batata_palha',550),('batata_flocos',354),('folha_arroz',330),('biscoito_arroz',387),('barriga_suina',518),('farinha_milho',365),('creme_azedo',198),('merengue',315),('cogumelo',22),('passas',299),('molho_soja',53),('granola',471),('jaca',95),('soja',172),('tofu',76)
on conflict (canonical) do update set kcal_100g = excluded.kcal_100g, updated_at = now();

alter table public.recipes add column if not exists secondary_kcal jsonb not null default '{}'::jsonb;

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

  -- kcal por porção de cada grupo secundário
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

  classificadas := v_class; remapeadas := v_map; return next;
end $function$;

-- Item da dieta lido por partes, além do termo inteiro.
create or replace function public.resolve_food_terms(p_terms text[])
 returns table(canonical text, grupo text, food_kind text)
 language sql
 stable
as $function$
  select distinct rf.canonical, coalesce(rf.parent, rf.canonical), rf.food_kind
  from unnest(coalesce(p_terms,'{}')) t
  cross join lateral (
    select t as p
    union
    select btrim(x) from regexp_split_to_table(public.normalize_food_term(t), '\s*(,| com | e | ou )\s*') x
    where length(btrim(x)) >= 3
  ) partes
  cross join lateral public.resolve_food(partes.p) rf
$function$;

drop function if exists public.suggest_recipes_for_meal(text[], text, text, integer, text);
create function public.suggest_recipes_for_meal(p_food_terms text[], p_meal_category text DEFAULT NULL::text, p_diet_filter text DEFAULT NULL::text, p_limit integer DEFAULT 20, p_meal_time text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, title text, category text, diet text, "time" integer, difficulty text, calories integer, image_url text, rating numeric, preparation_style text, match_type text, outside_kcal integer)
 LANGUAGE sql
 STABLE
AS $function$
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
  resolvido as (select * from public.resolve_food_terms(p_food_terms)),
  autorizado as (
    select coalesce(array_agg(distinct canonical),'{}') as canonicos,
           coalesce(array_agg(distinct grupo),'{}')     as grupos,
           bool_and(food_kind in ('fruta','laticinio'))  as apenas_leve
    from resolvido
  ),
  base as (
    select r.id, r.title, r.category, r.diet, r."time", r.difficulty, r.calories,
           r.image_url, r.rating, r.preparation_style, r.main_foods, r.main_food_groups,
           r.secondary_kcal, a.canonicos, a.apenas_leve,
           coalesce((select sum(e.v::numeric) from jsonb_each_text(r.secondary_kcal) e(k, v)
                     where e.k <> all(a.grupos)), 0)::int as fora
    from public.recipes r, autorizado a
    where array_length(a.grupos,1) > 0
      and r.main_food_groups && a.grupos
      and r.main_food_groups <@ a.grupos
  )
  select b.id, b.title, b.category, b.diet, b."time", b.difficulty, b.calories,
         b.image_url, b.rating, b.preparation_style,
         case when b.main_foods && b.canonicos then 'especifico' else 'generico' end,
         b.fora
  from base b, cfg c
  where b.fora <= 50
    and not exists (select 1 from jsonb_each_text(b.secondary_kcal) e(k, v) where e.v::numeric > 200)
    and b.preparation_style in ('leve','moderado')
    and (p_diet_filter is null or b.diet = p_diet_filter)
    and (not coalesce(b.apenas_leve,false) or lower(b.category) in ('lanche','café da manhã','sobremesa'))
    and (
      c.slot is null
      or (c.slot = 'café da manhã' and (
            b.category in ('café da manhã','lanche')
            or (b.category in ('almoço','jantar','sobremesa')
                and b.main_food_groups && c.nucleo_cafe
                and b.main_food_groups <@ c.aceitos_cafe
                and b."time" <= 30 and coalesce(b.calories,0) <= 450)))
     or (c.slot = 'lanche' and (
            b.category in ('lanche','café da manhã','sobremesa')
            or (b.category in ('almoço','jantar')
                and b.main_food_groups && c.nucleo_lanche
                and b.main_food_groups <@ c.aceitos_lanche
                and b."time" <= 40 and coalesce(b.calories,0) <= 550)))
     or (c.slot in ('almoço','jantar') and b.category <> 'sobremesa')
    )
  order by
    case
      when c.slot is null then 0
      when b.category = c.slot then 0
      when c.slot in ('almoço','jantar') and b.category in ('almoço','jantar') then 0
      when c.slot = 'café da manhã' and b.category = 'lanche' then 1
      when c.slot = 'lanche' and b.category in ('café da manhã','sobremesa') then 1
      else 2
    end,
    case when b.main_foods && b.canonicos then 0 else 1 end,
    case when b.fora <= 15 then 0 else 1 end,
    case when b.preparation_style = 'leve' then 0 else 1 end,
    b.rating desc nulls last
  limit greatest(coalesce(p_limit,20),1)
$function$;

grant execute on function public.suggest_recipes_for_meal(text[], text, text, integer, text) to anon, authenticated;
grant execute on function public.resolve_food_terms(text[]) to anon, authenticated;

select * from public.exec_pos_lote();
