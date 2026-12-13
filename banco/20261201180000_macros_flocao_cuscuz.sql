-- =============================================================================
-- Flocão de milho e cuscuz marroquino entram crus no cálculo
-- =============================================================================
--
-- O canônico `cuscuz` em nutrientes é o cuscuz já cozido (113 kcal/100 g, TACO). As
-- receitas listam o flocão de milho e o cuscuz marroquino secos, antes de hidratar, e
-- eram calculados com o valor do cozido (o cuscuz nordestino com 200 g de flocão saía
-- com um terço das calorias). Aqui cada um ganha a sua linha em `alimentos`.
-- O nome "cuscuz" sozinho continua no valor do cozido, porque pode ser o prato pronto.
-- =============================================================================

insert into public.alimentos (chave, descricao, kcal, proteina, carboidrato, gordura, cru_de, fonte) values
  ('flocao_milho',      'Flocão de milho (seco)',         353, 7.2,  78.9, 1.9, null, 'TACO (fubá: mesmo milho, moído em flocos)'),
  ('cuscuz_marroquino', 'Cuscuz marroquino (seco)',       376, 12.8, 77.4, 0.6, null, 'USDA (couscous, dry)')
on conflict (chave) do update set kcal = excluded.kcal, proteina = excluded.proteina,
  carboidrato = excluded.carboidrato, gordura = excluded.gordura, fonte = excluded.fonte;

update public.food_aliases set alimento = 'flocao_milho'
 where alias_norm in ('flocao de milho','flocos de milho');
update public.food_aliases set alimento = 'cuscuz_marroquino'
 where alias_norm in ('cuscuz marroquino','couscous marroquino');

insert into public.medidas_caseiras (alimento, medida, gramas, fonte) values
  ('cuscuz_marroquino','ml',0.731,'USDA (1 xícara 173 g)')
on conflict (alimento, medida) do update set gramas = excluded.gramas, fonte = excluded.fonte;

select public.recalc_recipe_nutrition();
