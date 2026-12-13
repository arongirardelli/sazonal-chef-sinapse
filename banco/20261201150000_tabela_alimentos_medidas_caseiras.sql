-- =============================================================================
-- Tabela por alimento e medidas caseiras: macros das receitas calculados de verdade
-- =============================================================================
--
-- Problema (auditoria de 01/12/2026, migração 20261201130000): o cálculo de macros
-- usava só a tabela `nutrientes`, que é por GRUPO da ontologia, e convertia medida
-- caseira por regra única. Resultado: 470 das 834 receitas divergiam mais de 15% da
-- caloria publicada. As causas principais:
--   * grupo grosseiro: creme de leite e manteiga entravam como `gordura` (884 kcal),
--     ricota e cottage como `queijo_branco` (264), mel e adoçante como `acucar` (387),
--     leite de coco como `leite_vegetal` (40), tâmara e morango como `fruta` (60);
--   * medida única: 1 xícara = 200 g para qualquer coisa (farinha pesa 125 g, aveia
--     81 g, mel 339 g); unidade sem peso conhecido virava 100 g;
--   * cereal e leguminosa crus calculados pelo valor do cozido vezes um fator de peso,
--     o que subestima (arroz cru 358 kcal/100 g na TACO, não 128 × 2,5 = 320).
--
-- O que esta migração faz:
--   1) `alimentos`: composição por 100 g de alimentos específicos (TACO 4ª ed. primeiro;
--      USDA FoodData Central quando a TACO não tem; rótulo quando é produto de marca).
--      Cada linha diz a fonte. `cru_de` marca a versão crua de um canônico cuja linha em
--      `nutrientes` é do alimento cozido (arroz, feijão, lentilha, grão-de-bico, quinoa,
--      macarrão, fubá).
--   2) `food_aliases.alimento`: liga o nome do ingrediente ao alimento específico. Sem
--      ligação, vale o valor do grupo em `nutrientes`, como antes.
--   3) `medidas_caseiras`: peso de cada medida por alimento (ou por canônico). A linha
--      `ml` guarda a densidade (g por ml); as medidas de volume sem linha própria saem
--      dela: colher de sopa 15 ml, chá 5, sobremesa 10, café 2,5, xícara 240, medida da
--      lata 300. Pesos de USDA FoodData Central (porção nivelada) ou do rótulo brasileiro
--      (lata, caixinha, pote, fatia, unidade de pão).
--   4) `gramas_ingrediente()`: resolve quantidade + unidade em gramas e diz se a medida é
--      conhecida. Ingrediente calórico (>= 100 kcal/100 g) em medida sem peso conhecido
--      NÃO é chutado: entra em `macros_porcao.sem_medida` e a receita fica incompleta.
--   5) `recalc_recipe_nutrition()` usa tudo isso. Feijão e grão-de-bico ganham fator de
--      cocção de peso (2,5) para a porção ajustada.
--
-- O que NÃO muda: `recipes.calories` (caloria publicada), `qty_in_grams` e o motor de
-- sugestão. A sugestão continua mostrando macros só quando a receita está completa e o
-- calculado bate com a caloria publicada (até 15%), regra da migração 20261201130000.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1) Alimentos específicos
-- ---------------------------------------------------------------------------
create table if not exists public.alimentos (
  chave        text primary key,
  descricao    text not null,
  kcal         numeric not null check (kcal >= 0),
  proteina     numeric not null check (proteina >= 0),
  carboidrato  numeric not null check (carboidrato >= 0),
  gordura      numeric not null check (gordura >= 0),
  cru_de       text,
  fonte        text not null
);
comment on table public.alimentos is
  'Composição por 100 g de alimentos específicos, no estado em que entram na receita. '
  'Refina a tabela por grupo (nutrientes). cru_de = canônico de nutrientes (valor do cozido) do qual esta linha é a versão crua.';
alter table public.alimentos enable row level security;
drop policy if exists alimentos_public_read on public.alimentos;
create policy alimentos_public_read on public.alimentos for select using (true);

insert into public.alimentos (chave, descricao, kcal, proteina, carboidrato, gordura, cru_de, fonte) values
  -- gorduras
  ('azeite',              'Azeite de oliva',                         884, 0,    0,    100,  null, 'TACO'),
  ('oleo',                'Óleo vegetal (soja, canola, girassol)',   884, 0,    0,    100,  null, 'TACO'),
  ('oleo_coco',           'Óleo de coco',                            892, 0,    0,    99.1, null, 'USDA'),
  ('oleo_gergelim',       'Óleo de gergelim',                        884, 0,    0,    100,  null, 'USDA'),
  ('dende',               'Azeite de dendê',                         884, 0,    0,    100,  null, 'TACO'),
  ('manteiga',            'Manteiga',                                726, 0.4,  0.1,  82.4, null, 'TACO'),
  ('ghee',                'Manteiga ghee / de garrafa',              876, 0.3,  0,    99.5, null, 'USDA'),
  ('margarina',           'Margarina / manteiga vegana',             596, 0,    0,    67.4, null, 'TACO (margarina com sal, 65% de lipídios)'),
  ('creme_leite',         'Creme de leite (caixinha ou lata)',       221, 1.5,  4.5,  22.5, null, 'TACO'),
  ('creme_leite_fresco',  'Creme de leite fresco',                   340, 2.8,  2.7,  36.1, null, 'USDA (heavy cream)'),
  ('creme_leite_light',   'Creme de leite light',                    131, 3.1,  4.3,  11.5, null, 'USDA (half and half, 10% de gordura)'),
  -- açúcares e doces
  ('acucar',              'Açúcar refinado, cristal, demerara ou de coco', 387, 0.3, 99.5, 0, null, 'TACO'),
  ('acucar_mascavo',      'Açúcar mascavo',                          369, 0.8,  94.5, 0.1,  null, 'TACO'),
  ('adocante',            'Adoçante culinário (sucralose, estévia)', 0,   0,    0,    0,    null, 'rótulo (0 kcal declarado por porção)'),
  ('xilitol',             'Xilitol',                                 240, 0,    100,  0,    null, 'ANVISA (poliol, 2,4 kcal/g)'),
  ('mel',                 'Mel',                                     309, 0,    84,   0,    null, 'TACO'),
  ('agave',               'Xarope de agave',                         310, 0.1,  76.4, 0.5,  null, 'USDA'),
  ('melado',              'Melado de cana',                          297, 0,    76.6, 0,    null, 'TACO'),
  ('doce_leite',          'Doce de leite',                           306, 5.5,  59.5, 6,    null, 'TACO'),
  ('leite_condensado',    'Leite condensado',                        313, 7.7,  57,   6.7,  null, 'TACO'),
  ('geleia',              'Geleia de fruta',                         278, 0.4,  68.9, 0.1,  null, 'USDA (jams and preserves)'),
  ('goiabada',            'Goiabada',                                286, 0.4,  78.7, 0.1,  null, 'TACO'),
  -- cereais, farinhas e crus
  ('farelo_aveia',        'Farelo de aveia',                         246, 17.3, 66.2, 7,    null, 'USDA'),
  ('farinha_aveia',       'Farinha de aveia',                        404, 14.7, 65.7, 9.1,  null, 'USDA'),
  ('farinha_rosca',       'Farinha de rosca',                        395, 13.4, 71.9, 5.3,  null, 'USDA'),
  ('panko',               'Farinha panko',                           395, 13.4, 71.9, 5.3,  null, 'USDA'),
  ('trigo_quibe',         'Trigo para quibe (bulgur)',               342, 12.3, 75.9, 1.3,  null, 'USDA'),
  ('massa_folhada',       'Massa folhada',                           558, 7.4,  45.7, 38.5, null, 'USDA'),
  ('farinha_coco',        'Farinha de coco',                         400, 18,   24,   14,   null, 'nutrientes (farinha_coco)'),
  ('arroz_cru',           'Arroz cru',                               358, 7.2,  78.8, 0.3,  'arroz',       'TACO (arroz tipo 1 cru)'),
  ('feijao_cru',          'Feijão cru',                              329, 20,   61.2, 1.3,  'feijao',      'TACO (feijão carioca cru)'),
  ('lentilha_crua',       'Lentilha crua',                           339, 23.2, 62,   0.8,  'lentilha',    'TACO'),
  ('grao_bico_cru',       'Grão-de-bico cru',                        355, 21.2, 57.9, 5.4,  'grao_de_bico','TACO'),
  ('quinoa_crua',         'Quinoa crua',                             368, 14.1, 64.2, 6.1,  'quinoa',      'USDA'),
  ('macarrao_cru',        'Macarrão seco',                           371, 10,   77.9, 1.3,  'macarrao',    'TACO (macarrão de trigo sem ovos cru)'),
  ('fuba_cru',            'Fubá',                                    353, 7.2,  78.9, 1.9,  'fuba',        'TACO'),
  -- biscoitos e chocolates
  ('maizena',             'Biscoito maisena',                        443, 8.1,  75.2, 12,   null, 'TACO'),
  ('cream_cracker',       'Biscoito água e sal',                     432, 10.1, 68.7, 14.4, null, 'TACO'),
  ('champagne',           'Biscoito champagne',                      365, 10.6, 59.7, 9.1,  null, 'USDA (ladyfingers)'),
  ('cacau_po',            'Cacau em pó',                             228, 19.6, 57.9, 13.7, null, 'USDA'),
  ('achocolatado',        'Chocolate em pó adoçado',                 401, 4.2,  91.2, 2.2,  null, 'TACO (achocolatado em pó)'),
  ('chocolate_70',        'Chocolate 70% a 85% cacau',               598, 7.8,  45.9, 42.6, null, 'USDA'),
  ('chocolate_meio_amargo','Chocolate meio amargo',                  475, 4.9,  62.4, 29.9, null, 'TACO'),
  ('gotas_chocolate',     'Gotas de chocolate',                      480, 4.2,  63.9, 30,   null, 'USDA (semisweet chips)'),
  ('coco_ralado_seco',    'Coco ralado seco sem açúcar',             660, 6.9,  23.7, 64.5, null, 'USDA (desiccated)'),
  -- frutas
  ('banana',              'Banana prata',                            98,  1.3,  26,   0.1,  null, 'TACO'),
  ('banana_nanica',       'Banana nanica',                           92,  1.4,  23.8, 0.1,  null, 'TACO'),
  ('maca',                'Maçã',                                    56,  0.3,  15.2, 0,    null, 'TACO (fuji)'),
  ('manga',               'Manga',                                   72,  0.4,  19.4, 0.2,  null, 'TACO (palmer)'),
  ('morango',             'Morango',                                 30,  0.9,  6.8,  0.3,  null, 'TACO'),
  ('mirtilo',             'Mirtilo (blueberry)',                     57,  0.7,  14.5, 0.3,  null, 'USDA'),
  ('amora',               'Amora',                                   43,  1.4,  9.6,  0.5,  null, 'USDA'),
  ('framboesa',           'Framboesa',                               52,  1.2,  11.9, 0.7,  null, 'USDA'),
  ('abacaxi',             'Abacaxi',                                 48,  0.9,  12.3, 0.1,  null, 'TACO'),
  ('ameixa_seca',         'Ameixa seca',                             240, 2.2,  63.9, 0.4,  null, 'USDA'),
  ('tamara',              'Tâmara seca',                             282, 2.5,  75,   0.4,  null, 'USDA (deglet noor)'),
  ('damasco_seco',        'Damasco seco',                            241, 3.4,  62.6, 0.5,  null, 'USDA'),
  ('kiwi',                'Kiwi',                                    51,  1.3,  11.5, 0.6,  null, 'TACO'),
  ('laranja',             'Laranja',                                 37,  1,    8.9,  0.1,  null, 'TACO (pera)'),
  ('caqui',               'Caqui',                                   71,  0.4,  19.3, 0.1,  null, 'TACO'),
  ('mamao_papaia',        'Mamão papaia',                            40,  0.5,  10.4, 0.1,  null, 'TACO'),
  ('maracuja',            'Maracujá (polpa)',                        68,  2,    12.3, 2.1,  null, 'TACO'),
  ('roma',                'Romã',                                    83,  1.7,  18.7, 1.2,  null, 'USDA'),
  ('uva',                 'Uva',                                     53,  0.7,  13.6, 0.2,  null, 'TACO (itália)'),
  ('acai',                'Açaí (polpa congelada)',                  58,  0.8,  6.2,  3.9,  null, 'TACO'),
  ('cranberry_seca',      'Cranberry desidratada',                   308, 0.2,  82.4, 1.1,  null, 'USDA'),
  ('frutas_cristalizadas','Frutas cristalizadas',                    322, 0.3,  82.7, 0.1,  null, 'USDA (candied fruit)'),
  -- laticínios
  ('iogurte_natural',     'Iogurte natural integral',                51,  4.1,  1.9,  3,    null, 'TACO'),
  ('iogurte_desnatado',   'Iogurte natural desnatado',               41,  3.8,  5.8,  0.3,  null, 'TACO'),
  ('iogurte_grego',       'Iogurte grego natural',                   97,  9,    4,    5,    null, 'USDA (greek, plain, whole milk)'),
  ('iogurte_grego_zero',  'Iogurte grego zero gordura',              59,  10.2, 3.6,  0.4,  null, 'USDA (greek, plain, nonfat)'),
  ('leite_integral',      'Leite integral',                          61,  3.2,  4.8,  3.3,  null, 'USDA'),
  ('leite_desnatado',     'Leite desnatado',                         34,  3.4,  5,    0.1,  null, 'USDA'),
  ('leite_po_integral',   'Leite em pó integral',                    497, 25.4, 39.2, 26.9, null, 'TACO'),
  ('leite_po_desnatado',  'Leite em pó desnatado',                   362, 34.7, 53,   0.9,  null, 'TACO'),
  ('mussarela',           'Queijo mussarela',                        330, 22.6, 3,    25.2, null, 'TACO'),
  ('parmesao',            'Queijo parmesão',                         453, 35.6, 1.7,  33.5, null, 'TACO'),
  ('prato',               'Queijo prato',                            360, 22.7, 1.9,  29.1, null, 'TACO'),
  ('minas_frescal',       'Queijo minas frescal',                    264, 17.4, 3.2,  20.2, null, 'TACO'),
  ('minas_curado',        'Queijo minas meia cura',                  321, 21.2, 3.6,  24.6, null, 'TACO'),
  ('ricota',              'Ricota',                                  140, 12.6, 3.8,  8.1,  null, 'TACO'),
  ('cottage',             'Queijo cottage',                          98,  11.1, 3.4,  4.3,  null, 'USDA'),
  ('requeijao',           'Requeijão cremoso',                       257, 9.6,  2.4,  23.4, null, 'TACO'),
  ('cream_cheese',        'Cream cheese',                            350, 6.2,  5.5,  34.4, null, 'USDA'),
  ('cheddar',             'Queijo cheddar',                          403, 24.9, 1.3,  33.1, null, 'USDA'),
  ('gorgonzola',          'Queijo gorgonzola / roquefort',           353, 21.4, 2.3,  28.7, null, 'USDA (blue cheese)'),
  ('gruyere',             'Queijo gruyère',                          413, 29.8, 0.4,  32.3, null, 'USDA'),
  ('provolone',           'Queijo provolone',                        351, 25.6, 2.1,  26.6, null, 'USDA'),
  ('pecorino',            'Queijo pecorino',                         387, 31.8, 3.6,  26.9, null, 'USDA (romano)'),
  ('queijo_suico',        'Queijo suíço',                            393, 27,   1.4,  31,   null, 'USDA'),
  ('feta',                'Queijo feta',                             264, 14.2, 4.1,  21.3, null, 'USDA'),
  ('queijo_cabra',        'Queijo de cabra',                         264, 18.5, 0.9,  21.1, null, 'USDA (soft)'),
  ('gema',                'Gema de ovo',                             322, 15.9, 3.6,  26.5, null, 'USDA'),
  -- bebidas vegetais
  ('leite_coco',          'Leite de coco',                           166, 1,    2.2,  18.4, null, 'TACO'),
  ('leite_amendoas',      'Bebida de amêndoas sem açúcar',           15,  0.6,  0.6,  1.2,  null, 'USDA'),
  ('leite_soja',          'Bebida de soja sem açúcar',               33,  2.9,  1.7,  1.6,  null, 'USDA'),
  -- molhos
  ('maionese',            'Maionese',                                302, 0.6,  7.9,  30.5, null, 'TACO'),
  ('ketchup',             'Ketchup',                                 101, 1,    27.4, 0.1,  null, 'USDA'),
  ('molho_peixe',         'Molho de peixe',                          35,  5.1,  3.6,  0,    null, 'USDA'),
  ('mostarda',            'Mostarda',                                60,  3.7,  5.8,  3.3,  null, 'USDA'),
  -- oleaginosas e sementes
  ('amendoa',             'Amêndoa',                                 579, 21.2, 21.6, 49.9, null, 'USDA'),
  ('amendoim',            'Amendoim torrado',                        606, 22.5, 18.7, 54,   null, 'TACO'),
  ('castanha_caju',       'Castanha de caju',                        570, 18.5, 29.1, 46.3, null, 'TACO'),
  ('castanha_para',       'Castanha-do-pará',                        643, 14.5, 15.1, 63.5, null, 'TACO'),
  ('farinha_amendoas',    'Farinha de amêndoas',                     571, 21.4, 21.4, 50,   null, 'rótulo (farinha de amêndoas)'),
  ('nozes',               'Nozes',                                   620, 14,   18.4, 59.4, null, 'TACO'),
  ('noz_peca',            'Noz-pecã',                                691, 9.2,  13.9, 72,   null, 'USDA'),
  ('pasta_amendoim',      'Pasta de amendoim',                       588, 25,   20,   50,   null, 'USDA'),
  ('pasta_castanha_caju', 'Pasta de castanha de caju',               587, 17.6, 27.6, 49.4, null, 'USDA'),
  ('tahine',              'Tahine',                                  595, 17,   21.2, 53.8, null, 'USDA'),
  ('chia',                'Chia',                                    486, 16.5, 42.1, 30.7, null, 'USDA'),
  ('linhaca',             'Linhaça',                                 495, 14.1, 43.3, 32.3, null, 'TACO'),
  ('gergelim',            'Gergelim',                                584, 21.2, 21.6, 50.4, null, 'TACO'),
  ('semente_abobora',     'Semente de abóbora',                      559, 30.2, 10.7, 49,   null, 'USDA'),
  ('girassol',            'Semente de girassol',                     584, 20.8, 20,   51.5, null, 'USDA'),
  -- pães
  ('pao_frances',         'Pão francês',                             300, 8,    58.6, 3.1,  null, 'TACO'),
  ('pao_forma',           'Pão de forma',                            253, 12,   44.1, 2.7,  null, 'TACO'),
  ('pao_forma_integral',  'Pão de forma integral',                   253, 9.4,  49.9, 3.7,  null, 'TACO'),
  ('pao_hamburguer',      'Pão de hambúrguer',                       279, 9.5,  49.4, 4.3,  null, 'USDA'),
  ('pao_sirio',           'Pão sírio',                               275, 9.1,  55.7, 1.2,  null, 'USDA (pita)'),
  ('tortilha_trigo',      'Tortilha / wrap de trigo',                306, 8.2,  50.4, 8,    null, 'USDA')
on conflict (chave) do update set
  descricao = excluded.descricao, kcal = excluded.kcal, proteina = excluded.proteina,
  carboidrato = excluded.carboidrato, gordura = excluded.gordura, cru_de = excluded.cru_de,
  fonte = excluded.fonte;

-- ---------------------------------------------------------------------------
-- 2) Ligação ingrediente -> alimento específico
-- ---------------------------------------------------------------------------
alter table public.food_aliases add column if not exists alimento text references public.alimentos(chave);
comment on column public.food_aliases.alimento is
  'Alimento específico (tabela alimentos) para o cálculo de macros. Nulo = vale o valor do grupo em nutrientes.';

-- Nomes que ainda não estavam na ontologia (eram ignorados no cálculo e na checagem de dieta).
insert into public.food_aliases (alias_raw, canonical, food_kind, origem)
select v.raw, v.canonical,
       coalesce((select food_kind from public.food_aliases f where f.canonical = v.canonical limit 1), 'outro'),
       v.origem
from (values
  ('Azeite de dendê','gordura',null), ('Óleo vegetal','gordura',null), ('Óleo de gergelim','gordura',null),
  ('Manteiga para untar','gordura','laticinio'), ('Margarina vegetal','gordura',null),
  ('Gergelim branco','semente',null), ('Gergelim preto','semente',null), ('Mix de sementes','semente',null),
  ('Mel ou agave','acucar','mel'), ('Açúcar de palma','acucar',null),
  ('Queijo azul gorgonzola','queijo_amarelo','laticinio'), ('Queijo mussarela light','queijo_amarelo','laticinio'),
  ('Creme de castanha de caju','oleaginosa',null), ('Mamão papaya','fruta',null),
  ('Frutas frescas picadas','fruta',null), ('Açaí congelado','fruta',null),
  ('Mostarda','tempero',null), ('Mostarda dijon','tempero',null),
  ('Açafrão-da-terra','tempero',null), ('Açafrão-da-terra (cúrcuma)','tempero',null), ('Cúrcuma em pó','tempero',null),
  ('Curry em pó','tempero',null), ('Garam masala','tempero',null), ('Coentro em pó','tempero',null),
  ('Pimenta síria','tempero',null), ('Berbere','tempero',null), ('Zattar','tempero',null),
  ('Alho em pó','tempero',null), ('Orégano seco','tempero',null), ('Alecrim fresco','tempero',null),
  ('Tomilho','tempero',null), ('Endro','tempero',null), ('Cebolinha picada','tempero',null),
  ('Salsinha picada','tempero',null), ('Coentro fresco','tempero',null), ('Coentro fresco picado','tempero',null),
  ('Hortelã fresca','tempero',null), ('Ervas frescas picadas','tempero',null), ('Raspas de laranja','tempero',null),
  ('Raspas de limão','tempero',null), ('Sal grosso','tempero',null), ('Sal negro','tempero',null),
  ('Fumaça líquida','tempero',null), ('Vinagre balsâmico','tempero',null), ('Vinagre tinto','tempero',null),
  ('Vinagre de maçã','tempero',null), ('Água gelada','agua',null),
  ('Abóbora de pescoço','hortalica',null), ('Abóbora moranga','hortalica',null), ('Acelga','hortalica',null),
  ('Aspargo','hortalica',null), ('Aspargos','hortalica',null), ('Aspargos frescos','hortalica',null),
  ('Cebola pérola','hortalica',null), ('Couve crespa','hortalica',null), ('Endívia','hortalica',null),
  ('Vagem','hortalica',null), ('Legumes picados a gosto','hortalica',null)
) as v(raw, canonical, origem)
on conflict (alias_norm) do nothing;

update public.food_aliases f set alimento = v.a
from (values
  ('azeite de oliva','azeite'), ('azeite','azeite'), ('oleo','oleo'), ('oleo vegetal','oleo'),
  ('oleo de coco','oleo_coco'), ('oleo de gergelim torrado','oleo_gergelim'), ('oleo de gergelim','oleo_gergelim'),
  ('azeite de dende','dende'),
  ('manteiga','manteiga'), ('manteiga sem sal','manteiga'), ('manteiga derretida','manteiga'),
  ('manteiga gelada','manteiga'), ('manteiga para untar','manteiga'),
  ('manteiga ghee','ghee'), ('manteiga de garrafa','ghee'),
  ('manteiga vegana','margarina'), ('margarina vegetal','margarina'),
  ('creme de leite','creme_leite'), ('creme de leite fresco','creme_leite_fresco'), ('creme de leite light','creme_leite_light'),
  ('acucar','acucar'), ('acucar demerara','acucar'), ('acucar de coco','acucar'), ('acucar de confeiteiro','acucar'),
  ('acucar de palma','acucar'), ('acucar mascavo','acucar_mascavo'),
  ('adocante','adocante'), ('sucralose','adocante'), ('xilitol','xilitol'),
  ('mel','mel'), ('mel ou agave','mel'), ('calda de agave','agave'), ('melado de cana','melado'),
  ('doce de leite','doce_leite'), ('leite condensado','leite_condensado'),
  ('geleia de frutas vermelhas','geleia'), ('geleia de morango','geleia'), ('goiabada','goiabada'),
  ('farelo de aveia','farelo_aveia'), ('farinha de aveia','farinha_aveia'),
  ('farinha de rosca','farinha_rosca'), ('farinha de rosca sem gluten','farinha_rosca'), ('farinha panko','panko'),
  ('trigo para quibe','trigo_quibe'), ('massa folhada','massa_folhada'), ('farinha de coco','farinha_coco'),
  ('biscoito maisena','maizena'), ('biscoito maizena','maizena'), ('bolacha de agua e sal','cream_cracker'),
  ('biscoito champagne','champagne'),
  ('cacau em po','cacau_po'), ('chocolate em po','achocolatado'), ('chocolate 70 cacau','chocolate_70'),
  ('chocolate 85 cacau','chocolate_70'), ('chocolate meio amargo','chocolate_meio_amargo'),
  ('gotas de chocolate','gotas_chocolate'), ('gotas de chocolate meio amargo','gotas_chocolate'),
  ('coco ralado','coco_ralado_seco'), ('coco ralado sem acucar','coco_ralado_seco'),
  ('banana','banana'), ('banana nanica','banana_nanica'), ('banana nanica congelada','banana_nanica'),
  ('maca','maca'), ('maca verde','maca'), ('manga','manga'),
  ('morango','morango'), ('morangos','morango'), ('morango congelado','morango'),
  ('blueberry','mirtilo'), ('mirtilo','mirtilo'), ('amora','amora'), ('amora congelada','amora'),
  ('framboesa','framboesa'), ('abacaxi','abacaxi'), ('ameixa seca','ameixa_seca'),
  ('tamara','tamara'), ('tamaras','tamara'), ('damasco seco','damasco_seco'), ('kiwi','kiwi'),
  ('laranja','laranja'), ('caqui','caqui'), ('mamao','mamao_papaia'), ('mamao papaia','mamao_papaia'),
  ('mamao papaya','mamao_papaia'), ('maracuja','maracuja'), ('polpa de maracuja','maracuja'),
  ('roma','roma'), ('uva','uva'), ('polpa de acai','acai'), ('acai congelado','acai'),
  ('cranberry desidratada','cranberry_seca'), ('frutas cristalizadas','frutas_cristalizadas'),
  ('iogurte natural','iogurte_natural'), ('iogurte integral','iogurte_natural'),
  ('iogurte desnatado','iogurte_desnatado'), ('iogurte natural desnatado','iogurte_desnatado'),
  ('iogurte grego','iogurte_grego'), ('iogurte grego zero','iogurte_grego_zero'),
  ('leite','leite_integral'), ('leite integral','leite_integral'), ('leite desnatado','leite_desnatado'),
  ('leite em po','leite_po_integral'), ('leite em po desnatado','leite_po_desnatado'),
  ('mussarela','mussarela'), ('queijo mussarela','mussarela'),
  ('queijo parmesao','parmesao'), ('queijo parmesao ralado','parmesao'), ('queijo prato','prato'),
  ('queijo minas frescal','minas_frescal'), ('queijo minas','minas_frescal'), ('queijo branco','minas_frescal'),
  ('queijo branco tipo minas','minas_frescal'), ('queijo branco tipo minas ou queijo fresco','minas_frescal'),
  ('queijo fresco','minas_frescal'), ('queijo fresco tipo minas','minas_frescal'),
  ('queijo minas curado','minas_curado'), ('ricota','ricota'), ('cottage','cottage'), ('queijo cottage','cottage'),
  ('requeijao cremoso','requeijao'), ('cream cheese','cream_cheese'), ('queijo cheddar','cheddar'),
  ('queijo gorgonzola','gorgonzola'), ('queijo roquefort','gorgonzola'), ('queijo azul gorgonzola','gorgonzola'),
  ('queijo gruyere','gruyere'), ('queijo provolone','provolone'), ('queijo pecorino romano','pecorino'),
  ('queijo suico','queijo_suico'), ('queijo feta','feta'), ('queijo de cabra','queijo_cabra'),
  ('leite de coco','leite_coco'), ('leite de amendoas','leite_amendoas'), ('leite de soja','leite_soja'),
  ('maionese','maionese'), ('ketchup','ketchup'), ('molho de peixe','molho_peixe'),
  ('mostarda','mostarda'), ('mostarda dijon','mostarda'),
  ('amendoas','amendoa'), ('amendoim','amendoim'), ('amendoim torrado','amendoim'),
  ('castanha de caju','castanha_caju'), ('castanha do para','castanha_para'),
  ('farinha de amendoas','farinha_amendoas'), ('nozes','nozes'), ('noz peca','noz_peca'),
  ('pasta de amendoim','pasta_amendoim'), ('pasta de castanha de caju','pasta_castanha_caju'),
  ('creme de castanha de caju','pasta_castanha_caju'), ('tahine','tahine'),
  ('chia','chia'), ('semente de chia','chia'), ('linhaca dourada','linhaca'), ('farinha de linhaca','linhaca'),
  ('farinha de linhaca dourada','linhaca'), ('gergelim','gergelim'), ('gergelim branco','gergelim'),
  ('gergelim preto','gergelim'), ('semente de abobora','semente_abobora'), ('sementes de abobora','semente_abobora'),
  ('semente de girassol','girassol'),
  ('pao frances','pao_frances'), ('pao frances ou baguete','pao_frances'),
  ('pao de forma','pao_forma'), ('pao de forma sem casca','pao_forma'),
  ('pao de forma integral','pao_forma_integral'), ('pao integral','pao_forma_integral'),
  ('pao de hamburguer','pao_hamburguer'), ('pao sirio','pao_sirio'),
  ('tortilha','tortilha_trigo'), ('tortilha de farinha','tortilha_trigo'), ('tortilhas de trigo','tortilha_trigo'),
  ('wrap','tortilha_trigo'), ('gema','gema'), ('gemas','gema')
) as v(nome, a)
where f.alias_norm = v.nome;

-- ---------------------------------------------------------------------------
-- 3) Medidas caseiras
-- ---------------------------------------------------------------------------
create table if not exists public.medidas_caseiras (
  alimento  text not null,   -- chave de alimentos ou canônico de nutrientes
  medida    text not null check (medida in (
              'ml','colher_sopa','colher_cha','colher_cafe','colher_sobremesa','xicara','medida_lata',
              'unidade','unidade_pequena','unidade_grande','fatia','fatia_grossa','lata','caixa','pote',
              'garrafa','pacote','scoop','gema','quadrado','barra','dente','maco','ramo','folha')),
  gramas    numeric not null check (gramas >= 0),
  fonte     text not null,
  primary key (alimento, medida)
);
comment on table public.medidas_caseiras is
  'Peso em gramas de cada medida caseira por alimento (chave de alimentos) ou canônico (nutrientes). '
  'medida=ml guarda a densidade (g por ml): as medidas de volume sem linha própria saem dela '
  '(colher de sopa 15 ml, chá 5, sobremesa 10, café 2,5, xícara 240, medida da lata 300).';
alter table public.medidas_caseiras enable row level security;
drop policy if exists medidas_caseiras_public_read on public.medidas_caseiras;
create policy medidas_caseiras_public_read on public.medidas_caseiras for select using (true);

-- Unidade herdada da tabela anterior (só os pesos que foram informados, não o padrão de 100 g).
insert into public.medidas_caseiras (alimento, medida, gramas, fonte)
select canonical, 'unidade', gramas_por_unidade, 'nutrientes.gramas_por_unidade'
from public.nutrientes where gramas_por_unidade is not null and gramas_por_unidade <> 100
on conflict (alimento, medida) do nothing;

insert into public.medidas_caseiras (alimento, medida, gramas, fonte) values
  -- densidades (g por ml) = peso de 1 xícara americana (236,6 ml) na USDA / 236,6
  ('azeite','ml',0.913,'USDA (1 xícara 216 g)'), ('oleo','ml',0.921,'USDA (1 xícara 218 g)'),
  ('oleo_coco','ml',0.921,'USDA (1 xícara 218 g)'), ('oleo_gergelim','ml',0.921,'USDA (1 xícara 218 g)'),
  ('dende','ml',0.921,'USDA (óleo, 1 xícara 218 g)'),
  ('manteiga','ml',0.959,'USDA (1 xícara 227 g)'), ('ghee','ml',0.853,'USDA (1 colher de sopa 12,8 g)'),
  ('margarina','ml',0.959,'USDA (1 xícara 227 g)'),
  ('creme_leite','ml',1.0,'USDA (light cream, 1 colher de sopa 15 g)'),
  ('creme_leite_fresco','ml',1.0,'USDA (heavy cream, 1 colher de sopa 15 g)'),
  ('creme_leite_light','ml',1.0,'USDA (half and half, 1 colher de sopa 15 g)'),
  ('acucar','ml',0.845,'USDA (1 xícara 200 g)'), ('acucar_mascavo','ml',0.93,'USDA (1 xícara compactada 220 g)'),
  ('xilitol','ml',0.845,'uso 1:1 com o açúcar (mesma medida)'),
  ('mel','ml',1.433,'USDA (1 xícara 339 g)'), ('agave','ml',1.4,'USDA (1 colher de sopa 21 g)'),
  ('melado','ml',1.386,'USDA (1 xícara 328 g)'),
  ('doce_leite','ml',1.333,'rótulo (1 colher de sopa 20 g)'), ('leite_condensado','ml',1.333,'rótulo (1 colher de sopa 20 g)'),
  ('geleia','ml',1.333,'USDA (1 colher de sopa 20 g)'),
  ('aveia','ml',0.342,'USDA (aveia em flocos, 1 xícara 81 g)'), ('farelo_aveia','ml',0.397,'USDA (1 xícara 94 g)'),
  ('farinha_aveia','ml',0.44,'USDA (1 xícara 104 g)'),
  ('farinha_trigo','ml',0.528,'USDA (1 xícara 125 g)'), ('farinha_rosca','ml',0.456,'USDA (1 xícara 108 g)'),
  ('trigo_quibe','ml',0.592,'USDA (bulgur seco, 1 xícara 140 g)'), ('farinha_coco','ml',0.473,'rótulo (¼ xícara 28 g)'),
  ('espessante','ml',0.541,'USDA (amido de milho, 1 xícara 128 g)'),
  ('farinha_milho','ml',0.482,'USDA (masa harina, 1 xícara 114 g)'),
  ('granola','ml',0.516,'USDA (1 xícara 122 g)'),
  ('arroz','ml',0.782,'USDA (arroz cru, 1 xícara 185 g)'), ('feijao','ml',0.816,'USDA (feijão cru, 1 xícara 193 g)'),
  ('lentilha','ml',0.811,'USDA (lentilha crua, 1 xícara 192 g)'), ('grao_de_bico','ml',0.845,'USDA (grão-de-bico cru, 1 xícara 200 g)'),
  ('quinoa','ml',0.719,'USDA (quinoa crua, 1 xícara 170 g)'),
  ('cacau_po','ml',0.363,'USDA (1 xícara 86 g)'), ('gotas_chocolate','ml',0.71,'USDA (1 xícara 168 g)'),
  ('coco_ralado_seco','ml',0.338,'USDA (1 xícara 80 g)'), ('coco','ml',0.338,'USDA (coco fresco ralado, 1 xícara 80 g)'),
  ('leite_integral','ml',1.031,'USDA (1 xícara 244 g)'), ('leite_desnatado','ml',1.035,'USDA (1 xícara 245 g)'),
  ('leite_po_integral','ml',0.541,'USDA (1 xícara 128 g)'), ('leite_po_desnatado','ml',0.507,'USDA (1 xícara 120 g)'),
  ('iogurte_natural','ml',1.035,'USDA (1 xícara 245 g)'), ('iogurte_desnatado','ml',1.035,'USDA (1 xícara 245 g)'),
  ('iogurte_grego','ml',1.035,'USDA (iogurte, 1 xícara 245 g)'), ('iogurte_grego_zero','ml',1.035,'USDA (iogurte, 1 xícara 245 g)'),
  ('leite_coco','ml',0.955,'USDA (leite de coco, 1 xícara 226 g)'), ('leite_amendoas','ml',1.0,'USDA (1 xícara 240 g)'),
  ('leite_soja','ml',1.027,'USDA (1 xícara 243 g)'), ('leite_vegetal','ml',1.0,'USDA (bebidas vegetais, 1 xícara 240 g)'),
  ('maionese','ml',0.92,'USDA (1 colher de sopa 13,8 g)'), ('ketchup','ml',1.133,'USDA (1 colher de sopa 17 g)'),
  ('molho_peixe','ml',1.2,'USDA (1 colher de sopa 18 g)'), ('mostarda','ml',1.0,'USDA (1 colher de chá 5 g)'),
  ('amendoa','ml',0.604,'USDA (inteiras, 1 xícara 143 g)'), ('castanha_caju','ml',0.579,'USDA (1 xícara 137 g)'),
  ('nozes','ml',0.495,'USDA (picadas, 1 xícara 117 g)'), ('amendoim','ml',0.617,'USDA (1 xícara 146 g)'),
  ('farinha_amendoas','ml',0.473,'rótulo (¼ xícara 28 g)'), ('pasta_amendoim','ml',1.067,'USDA (1 colher de sopa 16 g)'),
  ('pasta_castanha_caju','ml',1.067,'USDA (1 colher de sopa 16 g)'), ('tahine','ml',1.0,'USDA (1 colher de sopa 15 g)'),
  ('chia','ml',0.8,'USDA (1 colher de sopa 12 g)'), ('linhaca','ml',0.467,'USDA (moída, 1 colher de sopa 7 g)'),
  ('gergelim','ml',0.6,'USDA (1 colher de sopa 9 g)'), ('semente_abobora','ml',0.533,'USDA (¼ xícara 32 g)'),
  ('girassol','ml',0.583,'USDA (¼ xícara 35 g)'), ('semente','ml',0.6,'USDA (sementes, 1 colher de sopa 9 g)'),
  ('requeijao','ml',1.0,'rótulo (2 colheres de sopa 30 g)'), ('cream_cheese','ml',0.967,'USDA (1 colher de sopa 14,5 g)'),
  ('ricota','ml',1.04,'USDA (1 xícara 246 g)'), ('cottage','ml',0.955,'USDA (1 xícara 226 g)'),
  -- medidas que não seguem a densidade
  ('parmesao','colher_sopa',5,'USDA (ralado)'), ('parmesao','xicara',100,'USDA (ralado)'),
  ('mussarela','xicara',112,'USDA (ralada)'), ('mussarela','fatia',15,'rótulo (2 fatias 30 g)'),
  ('prato','fatia',15,'rótulo (2 fatias 30 g)'), ('minas_frescal','fatia',30,'rótulo (1 fatia 30 g)'),
  ('frango','xicara',140,'USDA (frango cozido picado ou desfiado)'),
  ('atum','lata',120,'rótulo (lata 170 g, peso drenado 120 g)'), ('milho','lata',170,'rótulo (peso drenado)'),
  ('whey','scoop',30,'rótulo (1 dosador)'),
  ('ovo','gema',17,'USDA (gema de ovo grande)'), ('ovo','unidade_grande',56,'USDA (ovo extra grande)'),
  ('ovo','unidade_pequena',38,'USDA (ovo pequeno)'), ('gema','unidade',17,'USDA (gema de ovo grande)'),
  ('creme_leite','caixa',200,'rótulo (caixinha 200 g)'), ('creme_leite','lata',300,'rótulo (lata 300 g)'),
  ('creme_leite_light','caixa',200,'rótulo (caixinha 200 g)'),
  ('leite_condensado','lata',395,'rótulo (lata 395 g)'),
  ('leite_coco','garrafa',200,'rótulo (garrafa 200 ml)'),
  ('iogurte_natural','pote',170,'rótulo (pote 170 g)'), ('iogurte_desnatado','pote',170,'rótulo (pote 170 g)'),
  ('iogurte_grego','pote',100,'rótulo (pote 100 g)'), ('iogurte_grego_zero','pote',100,'rótulo (pote 100 g)'),
  ('iogurte_grego_zero','unidade',100,'rótulo (pote 100 g)'),
  ('maizena','pacote',200,'rótulo (pacote 200 g)'),
  ('pao_frances','unidade',50,'TACO (unidade 50 g)'), ('pao_forma','fatia',25,'rótulo (2 fatias 50 g)'),
  ('pao_forma_integral','fatia',25,'rótulo (2 fatias 50 g)'), ('pao_hamburguer','unidade',50,'rótulo (1 unidade 50 g)'),
  ('pao_sirio','unidade',60,'USDA (pita 16 cm)'),
  ('banana','unidade',118,'USDA (média, sem casca)'), ('banana','unidade_pequena',101,'USDA (pequena, sem casca)'),
  ('banana','unidade_grande',136,'USDA (grande, sem casca)'),
  ('banana_nanica','unidade',118,'USDA (média, sem casca)'), ('banana_nanica','unidade_pequena',101,'USDA (pequena, sem casca)'),
  ('banana_nanica','unidade_grande',136,'USDA (grande, sem casca)'),
  ('maca','unidade',182,'USDA (média)'), ('maca','unidade_pequena',149,'USDA (pequena)'),
  ('maca','unidade_grande',223,'USDA (grande)'), ('maca','ml',0.528,'USDA (picada, 1 xícara 125 g)'),
  ('manga','unidade',207,'USDA (polpa de 1 manga)'), ('manga','ml',0.697,'USDA (em cubos, 1 xícara 165 g)'),
  ('morango','unidade',12,'USDA (médio)'), ('morango','ml',0.609,'USDA (inteiros, 1 xícara 144 g)'),
  ('mirtilo','ml',0.626,'USDA (1 xícara 148 g)'), ('amora','ml',0.609,'USDA (1 xícara 144 g)'),
  ('framboesa','ml',0.52,'USDA (1 xícara 123 g)'), ('abacaxi','fatia',84,'USDA (fatia de 2 cm)'),
  ('ameixa_seca','unidade',9.5,'USDA'), ('tamara','unidade',7.1,'USDA (deglet noor)'),
  ('tamara','ml',0.621,'USDA (picada, 1 xícara 147 g)'), ('damasco_seco','unidade',7,'USDA (2 metades)'),
  ('kiwi','unidade',69,'USDA'), ('laranja','unidade',131,'USDA (média, sem casca)'),
  ('caqui','unidade',168,'USDA'), ('mamao_papaia','unidade',304,'USDA (médio, sem casca e sementes)'),
  ('roma','unidade',282,'USDA (média)'), ('uva','unidade',4.9,'USDA'),
  ('cranberry_seca','ml',0.676,'USDA (¼ xícara 40 g)'),
  ('amendoa','unidade',1.2,'USDA (28 g = 23 unidades)'), ('castanha_caju','unidade',1.6,'USDA (28 g = 18 unidades)'),
  ('castanha_para','unidade',4.7,'USDA (28 g = 6 unidades)'), ('nozes','unidade',4,'USDA (2 metades)')
on conflict (alimento, medida) do update set gramas = excluded.gramas, fonte = excluded.fonte;

-- Fator de cocção de peso para feijão e grão-de-bico (seco -> cozido), como lentilha.
update public.nutrientes set fator_coccao = 2.5 where canonical in ('feijao','grao_de_bico');

-- ---------------------------------------------------------------------------
-- 4) Resolução de quantidade + unidade em gramas
-- ---------------------------------------------------------------------------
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
    when u ~ '^(unidades?|medi[oa]s?|maduros?|maduras?|congelad|em cubos|bolinhas?)' or u = '' then 'unidade'
    else 'outra'
  end
  from (select public.normalize_food_term(coalesce(p_unit, '')) as u) x
$function$;

-- Volume em ml das medidas caseiras de volume.
create or replace function public.medida_caseira_ml(p_medida text)
 returns numeric
 language sql
 immutable
as $function$
  select case p_medida
    when 'colher_sopa' then 15 when 'colher_cha' then 5 when 'colher_sobremesa' then 10
    when 'colher_cafe' then 2.5 when 'xicara' then 240 when 'medida_lata' then 300
    when 'ml_vol' then 1 when 'l' then 1000 end
$function$;

-- gramas: peso da quantidade informada. especifica: o peso veio de medida conhecida
-- (grama, densidade ou linha de medidas_caseiras), não de regra genérica.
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
  from m
$function$;

-- ---------------------------------------------------------------------------
-- 5) Recalcular macros com a tabela por alimento e as medidas caseiras
-- ---------------------------------------------------------------------------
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
           nullif(regexp_replace(i->>'quantity', ',', '.'),'')::numeric as q, i->>'unit' as u
    from public.recipes r
    cross join lateral jsonb_array_elements(coalesce(r.structured_ingredients,'[]'::jsonb)) i
    where (p_ids is null or r.id = any(p_ids))
  ), base as (
    select ing.*, fa.canonical, fa.parent, coalesce(fa.parent, fa.canonical) as grupo, fa.food_kind, fa.origem,
           ing.nn ~ '(cozid|assad|grelhad|desfiad|pront|enlatad|conserva|refogad|frit|cozinhad|defumad)' as preparado,
           coalesce(fa.alimento,
             (select a.chave from public.alimentos a where a.cru_de = fa.canonical
               and ing.nn !~ '(cozid|assad|grelhad|desfiad|pront|enlatad|conserva|refogad|frit|cozinhad|defumad)')) as alimento
    from ing
    left join public.food_aliases fa on fa.alias_norm = ing.nn
    where ing.nn !~ 'opcional'
  ), res as (
    select b.*, gi.gramas as g_cru, gi.especifica,
           coalesce(a.kcal, n.kcal) as kcal, coalesce(a.proteina, n.proteina) as proteina,
           coalesce(a.carboidrato, n.carboidrato) as carboidrato, coalesce(a.gordura, n.gordura) as gordura,
           (a.chave is not null or n.canonical is not null) as tem_tabela,
           -- fator de peso (cru -> cozido) para a porção ajustada
           case when b.preparado then 1 else coalesce(n.fator_coccao, 1) end as fator_peso,
           -- fator dos macros: linha específica já está no estado em que entra
           case when a.chave is not null or b.preparado then 1 else coalesce(n.fator_coccao, 1) end as fator_macro
    from base b
    left join public.alimentos a on a.chave = b.alimento
    left join public.nutrientes n on n.canonical = b.canonical
    cross join lateral public.gramas_ingrediente(b.q, b.u, b.alimento, b.canonical, b.parent) gi
  ), macros as (
    select id,
      round(sum(g_cru*fator_macro*kcal/100)        filter (where tem_tabela) / max(porcoes))::int as kcal,
      round(sum(g_cru*fator_macro*proteina/100)    filter (where tem_tabela) / max(porcoes), 1)   as proteina,
      round(sum(g_cru*fator_macro*carboidrato/100) filter (where tem_tabela) / max(porcoes), 1)   as carboidrato,
      round(sum(g_cru*fator_macro*gordura/100)     filter (where tem_tabela) / max(porcoes), 1)   as gordura,
      coalesce(array_agg(distinct nome) filter (where not tem_tabela and g_cru >= 5), '{}')       as faltando,
      coalesce(array_agg(distinct nome || ' (' || coalesce(nullif(u,''),'sem unidade') || ')')
               filter (where tem_tabela and not especifica and kcal >= 100 and coalesce(q,0) > 0), '{}') as sem_medida,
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

comment on column public.recipes.macros_porcao is
  'Derivado (recalc_recipe_nutrition): {kcal, proteina, carboidrato, gordura, completo, faltando[], sem_medida[]} por porção, '
  'calculado dos ingredientes pela tabela alimentos (ou pelo grupo em nutrientes) e pelas medidas_caseiras. '
  'completo=false quando há ingrediente >= 5 g sem composição (faltando) ou ingrediente calórico em medida sem peso conhecido (sem_medida).';

-- Fila de revisão: medidas sem peso conhecido em ingrediente calórico.
create or replace view public.medidas_lacunas with (security_invoker = true) as
select x.item, count(*) as receitas
from public.recipes r
cross join lateral jsonb_array_elements_text(coalesce(r.macros_porcao->'sem_medida','[]'::jsonb)) as x(item)
group by x.item
order by count(*) desc;

select public.recalc_recipe_nutrition();
