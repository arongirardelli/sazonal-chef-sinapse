-- =============================================================================
-- Unidade abreviada ("un", "und", "unid") passa a ser lida como unidade
-- =============================================================================
--
-- A leitura de dieta grava "2 un" de whey; a medida caía em "outra" (100 g cada) e a
-- meta do lanche saía com 200 g de whey em vez de 60 g. Mesma função da migração
-- 20261201150000, só com as abreviações e com o padrão ancorado no fim para não
-- confundir "media" com "medida da lata".
-- =============================================================================

create or replace function public.medida_caseira_chave(p_unit text)
 returns text
 language sql
 immutable
as $function$
  select case
    when u ~ '^(g|grama|gramas)$'                          then 'g'
    when u ~ '^(ml|mililitros?)$'                          then 'ml_vol'
    when u = 'kg'                                          then 'kg'
    when u ~ '^(l|litro|litros)$'                          then 'l'
    when u ~ '(gosto|opcional)'                            then 'a_gosto'
    when u ~ '^gotas?$'                                    then 'gota'
    when u ~ '^pitadas?$'                                  then 'pitada'
    when u ~ 'colher(es)? de sopa' or u ~ '^colher(es)?$'  then 'colher_sopa'
    when u ~ 'colher(es)? de cha'                          then 'colher_cha'
    when u ~ 'colher(es)? de cafe'                         then 'colher_cafe'
    when u ~ 'colher(es)? de sobremesa'                    then 'colher_sobremesa'
    when u ~ '^xicaras?'                                   then 'xicara'
    when u ~ 'medida da lata'                              then 'medida_lata'
    when u ~ '^latas?'                                     then 'lata'
    when u ~ '^fatias? grossas?'                           then 'fatia_grossa'
    when u ~ '^fatias?'                                    then 'fatia'
    when u ~ '^dentes?'                                    then 'dente'
    when u ~ '^macos?'                                     then 'maco'
    when u ~ '^ramos?'                                     then 'ramo'
    when u ~ '^folhas?'                                    then 'folha'
    when u ~ '^scoops?'                                    then 'scoop'
    when u ~ '^potes?'                                     then 'pote'
    when u ~ '^caixas?'                                    then 'caixa'
    when u ~ '^pacotes?'                                   then 'pacote'
    when u ~ '^(frascos?|garrafas?)'                       then 'garrafa'
    when u ~ '^quadrados?'                                 then 'quadrado'
    when u ~ '^barras?'                                    then 'barra'
    when u ~ '^gemas?$'                                    then 'gema'
    when u ~ '^pequen'                                     then 'unidade_pequena'
    when u ~ '^grande'                                     then 'unidade_grande'
    when u ~ '^(un|und|unid|unids|unidades?|medi[oa]s?|maduros?|maduras?|congelad[ao]s?|em cubos|bolinhas?)$' or u ~ '^(unidades?|congelad|em cubos) ' or u = '' then 'unidade'
    else 'outra'
  end
  from (select public.normalize_food_term(coalesce(p_unit, '')) as u) x
$function$;

select public.recalc_recipe_nutrition();
