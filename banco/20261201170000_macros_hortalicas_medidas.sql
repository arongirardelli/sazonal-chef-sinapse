-- =============================================================================
-- Hortaliça e tempero não deixam a receita incompleta por falta de medida exata
-- =============================================================================
--
-- Com a regra de impacto (20 kcal na receita) da migração 20261201160000, "1 cebola
-- grande", "1 maço de brócolis" e "1 lata de tomate pelado" passaram a marcar a receita
-- como incompleta. São grupos de baixa caloria (hortaliça 30 kcal/100 g, molho de tomate
-- 32) em que o erro de tamanho muda poucas calorias por porção; o peso genérico do grupo
-- (nutrientes.gramas_por_unidade, 240 ml por xícara) é aceito para eles.
-- Também entram medidas USDA de milho e ervilha e a lata de tomate pelado (rótulo).
-- =============================================================================

insert into public.medidas_caseiras (alimento, medida, gramas, fonte) values
  ('milho','ml',0.651,'USDA (milho em grãos, 1 xícara 154 g)'),
  ('ervilha','ml',0.566,'USDA (ervilha congelada, 1 xícara 134 g)'),
  ('molho_tomate','lata',400,'rótulo (lata de tomate pelado 400 g)')
on conflict (alimento, medida) do update set gramas = excluded.gramas, fonte = excluded.fonte;

create or replace function public.gramas_ingrediente(
  p_q numeric, p_unit text, p_alimento text, p_canonical text, p_parent text)
 returns table(gramas numeric, especifica boolean)
 language sql
 stable
as $function$
  with m as (select public.medida_caseira_chave(p_unit) as k),
  direta as (
    select mc.gramas from public.medidas_caseiras mc, m
    where mc.alimento in (p_alimento, p_canonical, p_parent) and mc.medida = m.k and m.k <> 'ml'
    order by case mc.alimento when p_alimento then 1 when p_canonical then 2 else 3 end
    limit 1
  ),
  densidade as (
    select mc.gramas from public.medidas_caseiras mc
    where mc.alimento in (p_alimento, p_canonical, p_parent) and mc.medida = 'ml'
    order by case mc.alimento when p_alimento then 1 when p_canonical then 2 else 3 end
    limit 1
  ),
  -- tamanho sem linha própria cai no peso da unidade média (sem contar como medida conhecida)
  unid as (
    select mc.gramas from public.medidas_caseiras mc
    where mc.alimento in (p_alimento, p_canonical, p_parent) and mc.medida = 'unidade'
    order by case mc.alimento when p_alimento then 1 when p_canonical then 2 else 3 end
    limit 1
  )
  select
    coalesce(p_q, 0) * case
      when m.k in ('a_gosto','gota') then 0
      when m.k = 'g'      then 1
      when m.k = 'kg'     then 1000
      when m.k = 'pitada' then 0.5
      when (select gramas from direta) is not null then (select gramas from direta)
      when public.medida_caseira_ml(m.k) is not null
        then public.medida_caseira_ml(m.k) * coalesce((select gramas from densidade), 1)
      when m.k = 'fatia'        then 20
      when m.k = 'fatia_grossa' then 30
      when m.k = 'lata'         then 300
      when m.k = 'dente'        then 4
      when m.k = 'ramo'         then 3
      when m.k = 'folha'        then 3
      when m.k = 'gema'         then 17
      when m.k in ('unidade_pequena','unidade_grande') and (select gramas from unid) is not null
        then (select gramas from unid)
      else 100
    end,
    m.k in ('a_gosto','gota','g','kg','pitada')
      or (select gramas from direta) is not null
      or (m.k in ('ml_vol','l') )
      or (public.medida_caseira_ml(m.k) is not null and (select gramas from densidade) is not null)
      -- grupos de baixa caloria: o peso genérico basta
      or coalesce(p_canonical, '') in ('hortalica','tempero','agua','caldo','molho_tomate','tomate_cereja',
                                       'cogumelo','alga','alcachofra')
  from m
$function$;

select public.recalc_recipe_nutrition();
