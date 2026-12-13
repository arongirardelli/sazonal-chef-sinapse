-- =============================================================================
-- Metas da refeição usam a mesma tabela por alimento das receitas
-- =============================================================================
--
-- `diet_meal_targets` (migração 20261201120000) calculava as metas da dieta só pela
-- tabela por grupo (`nutrientes`): "queijo minas frescal" valia o mesmo que qualquer
-- queijo branco, "banana prata" o mesmo que qualquer fruta. Agora, quando o nome do item
-- da dieta tem alimento específico em `food_aliases.alimento`, a meta usa a linha de
-- `alimentos`; o peso sai de `gramas_ingrediente` (as dietas quase sempre vêm em gramas).
-- As versões cruas (`alimentos.cru_de`) NÃO entram aqui: a dieta prescreve o alimento
-- pronto, e `nutrientes` já guarda o valor do cozido.
-- =============================================================================

create or replace function public.diet_meal_targets(p_meal jsonb)
 returns table(opcao integer, kcal integer, proteina numeric, carboidrato numeric, gordura numeric,
               itens_com_quantidade integer, itens_sem_quantidade integer, termos_sem_tabela text[])
 language sql
 stable
as $function$
  with res as (select * from public.diet_meal_resolved(p_meal)),
  itens as (select * from public.diet_meal_items(p_meal)),
  esp as (
    select r.*, fa.alimento
    from res r
    left join public.food_aliases fa on fa.alias_norm = public.normalize_food_term(r.alternativa)
                                    and fa.canonical = r.canonical
  ),
  val as (
    select e.opcao, e.item, e.alternativa, gi.gramas as g,
           coalesce(a.kcal, n.kcal) as kcal, coalesce(a.proteina, n.proteina) as proteina,
           coalesce(a.carboidrato, n.carboidrato) as carboidrato, coalesce(a.gordura, n.gordura) as gordura
    from esp e
    join public.nutrientes n on n.canonical = e.canonical
    left join public.alimentos a on a.chave = e.alimento
    cross join lateral public.gramas_ingrediente(e.quantidade, e.unidade, e.alimento,
        case when e.alimento is null then e.canonical end, null) gi
    where e.macro and not e.livre and e.quantidade is not null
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
