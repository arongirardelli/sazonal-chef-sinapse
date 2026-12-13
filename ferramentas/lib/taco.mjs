/**
 * Composição por ALIMENTO (kcal por 100 g), para receitas que declaram o
 * alimento exato de cada ingrediente.
 *
 * Por que existe além de nutrientes.mjs: aquela tabela é por GRUPO da
 * ontologia (`fruta: 60`, `gordura: 884`) e converte medida caseira por regra
 * única (`xícara` = 200 g para qualquer coisa). Serve bem para prato de
 * almoço, mas erra feio em receita fit — tâmara e morango caem ambos em
 * `fruta: 60`, e uma xícara de farinha de aveia pesa ~90 g, não 200.
 *
 * Como usar numa receita de lote: cada ingrediente pode levar
 *   "_taco": "chave_desta_tabela", "_g": gramas_efetivamente_consumidas
 * O validador usa esse par quando existe e cai na tabela por grupo quando não.
 * Os campos com "_" são removidos antes de gravar no banco.
 *
 * Fonte: TACO 4ª ed. (NEPA/Unicamp). Quando a TACO não tem o alimento, TBCA
 * (USP) e, na falta das duas, USDA FoodData Central — indicado em `f`.
 * Valores para o alimento no estado em que entra na receita (cru ou cozido,
 * como diz o nome da chave).
 */
export const TACO = {
  // hortaliças e frutas
  alface_crua:            { kcal: 11,  f: 'TACO' },
  alho_cru:               { kcal: 113, f: 'TACO' },
  alho_poro_cru:          { kcal: 32,  f: 'TACO' },
  banana_da_terra_cozida: { kcal: 128, f: 'TACO (crua; cozida sem perda de água relevante)' },
  berinjela_crua:         { kcal: 20,  f: 'TACO' },
  beterraba_cozida:       { kcal: 32,  f: 'TACO' },
  pao_hamburguer:         { kcal: 279, f: 'USDA (pão de hambúrguer)' },
  queijo_cheddar:         { kcal: 403, f: 'USDA' },
  cream_cheese_light:     { kcal: 200, f: 'rótulo (cream cheese light, 30g com 60 kcal)' },
  chuchu_cru:             { kcal: 17,  f: 'TACO' },
  couve_crua:             { kcal: 27,  f: 'TACO (couve-manteiga crua)' },
  ervilha:                { kcal: 77,  f: 'USDA (ervilha congelada)' },
  tomate_seco:            { kcal: 213, f: 'USDA (tomate seco em óleo, drenado)' },
  arroz_cozido:           { kcal: 128, f: 'TACO (arroz tipo 1 cozido)' },
  quinoa_flocos:          { kcal: 368, f: 'USDA (quinoa crua)' },
  polvilho_azedo:         { kcal: 364, f: 'TACO' },
  gergelim:               { kcal: 584, f: 'TACO' },
  atum_agua:              { kcal: 116, f: 'USDA (atum em conserva em água, drenado)' },
  creme_leite_light:      { kcal: 113, f: 'rótulo (creme de leite light, 15g com 17 kcal)' },
  abobrinha_crua:         { kcal: 19,  f: 'TACO (abobrinha italiana crua)' },
  batata_crua:            { kcal: 64,  f: 'TACO (batata inglesa crua)' },
  cogumelo_cru:           { kcal: 22,  f: 'USDA (cogumelo-de-paris cru)' },
  palmito:                { kcal: 23,  f: 'TACO (palmito juçara em conserva)' },
  pimentao_cru:           { kcal: 21,  f: 'TACO (pimentão verde cru)' },
  rucula_crua:            { kcal: 13,  f: 'TACO' },
  azeitona:               { kcal: 137, f: 'TACO (azeitona verde em conserva)' },
  grao_bico_cozido:       { kcal: 164, f: 'USDA (grão-de-bico cozido)' },
  tofu:                   { kcal: 144, f: 'USDA (tofu firme)' },
  peixe_branco_cru:       { kcal: 96,  f: 'USDA (filé de tilápia cru)' },
  queijo_minas:           { kcal: 264, f: 'TACO (queijo minas frescal)' },
  polvilho_doce:          { kcal: 351, f: 'TACO' },
  farinha_trigo:          { kcal: 360, f: 'TACO' },
  trigo_quibe:            { kcal: 342, f: 'USDA (trigo bulgur seco)' },
  panko:                  { kcal: 395, f: 'USDA (farinha de rosca)' },
  tortilha_trigo:         { kcal: 306, f: 'USDA (tortilha de trigo)' },
  tahine:                 { kcal: 595, f: 'USDA (tahini)' },
  shoyu_coco:             { kcal: 100, f: 'rótulo (aminos de coco, 5ml com 5 kcal)' },
  brocolis_cozido:        { kcal: 25,  f: 'TACO' },
  brocolis_cru:           { kcal: 25,  f: 'TACO' },
  cebola_crua:            { kcal: 39,  f: 'TACO' },
  cebolinha_crua:         { kcal: 20,  f: 'TACO' },
  cenoura_crua:           { kcal: 34,  f: 'TACO' },
  cenoura_cozida:         { kcal: 30,  f: 'TACO' },
  espinafre_refogado:     { kcal: 67,  f: 'TACO' },
  mandioquinha_cozida:    { kcal: 80,  f: 'TACO' },
  milho_verde:            { kcal: 98,  f: 'TACO (milho verde em conserva, drenado)' },
  pepino_cru:             { kcal: 10,  f: 'TACO' },
  tomate_cru:             { kcal: 15,  f: 'TACO' },
  tomate_cereja_cru:      { kcal: 18,  f: 'TBCA' },
  inhame_cozido:          { kcal: 97,  f: 'TACO (cru; cozido sem perda de água relevante)' },
  mandioca_cozida:        { kcal: 125, f: 'TACO' },

  // cereais e derivados
  arroz_arboreo_cru:      { kcal: 358, f: 'TACO (arroz tipo 1 cru)' },
  aveia_flocos:           { kcal: 394, f: 'TACO' },
  farelo_aveia:           { kcal: 246, f: 'USDA' },
  flocao_milho:           { kcal: 360, f: 'TBCA (flocos de milho pré-cozidos)' },
  macarrao_cozido:        { kcal: 158, f: 'USDA' },
  macarrao_cru:           { kcal: 371, f: 'TACO' },
  pao_forma_integral:     { kcal: 253, f: 'TACO' },
  pao_frances:            { kcal: 300, f: 'TACO' },
  fuba:                   { kcal: 353, f: 'TACO (fubá de milho)' },

  // proteínas
  frango_peito_cru:       { kcal: 119, f: 'TACO' },
  frango_peito_cozido:    { kcal: 163, f: 'TACO' },
  ovo_cru:                { kcal: 143, f: 'TACO' },
  ovo_cozido:             { kcal: 146, f: 'TACO' },
  patinho_cru:            { kcal: 133, f: 'TACO (carne bovina, patinho, sem gordura, crua)' },

  // laticínios
  cottage:                { kcal: 98,  f: 'USDA' },
  creme_ricota_light:     { kcal: 140, f: 'TACO (ricota)' },
  iogurte_desnatado:      { kcal: 41,  f: 'TACO' },
  leite_integral:         { kcal: 61,  f: 'TACO' },
  leite_desnatado:        { kcal: 35,  f: 'TACO' },
  mussarela:              { kcal: 330, f: 'TACO' },
  mussarela_bufala:       { kcal: 280, f: 'USDA (mozzarella fresca)' },
  parmesao:               { kcal: 453, f: 'TACO' },
  requeijao_light:        { kcal: 185, f: 'TBCA' },

  // gorduras
  azeite:                 { kcal: 884, f: 'TACO' },
  manteiga:               { kcal: 726, f: 'TACO' },

  // molhos e outros
  caldo_legumes:          { kcal: 5,   f: 'TBCA (caseiro)' },
  extrato_tomate:         { kcal: 61,  f: 'TACO' },
  molho_tomate:           { kcal: 38,  f: 'TBCA' },
  mostarda:               { kcal: 66,  f: 'USDA (mostarda preparada)' },
  vinho_branco:           { kcal: 82,  f: 'USDA' },
  agua:                   { kcal: 0,   f: 'TACO (água)' },
  bicarbonato:            { kcal: 0,   f: 'USDA (bicarbonato de sódio)' },
  fermento_quimico:       { kcal: 53,  f: 'USDA (fermento químico em pó)' },
  fermento_biologico_seco:{ kcal: 325, f: 'USDA (fermento biológico seco)' },
  canela_po:              { kcal: 247, f: 'USDA (canela em pó)' },
  gengibre_po:            { kcal: 335, f: 'USDA (gengibre em pó)' },
  erva_doce:              { kcal: 345, f: 'USDA (semente de erva-doce)' },
  paprica:                { kcal: 282, f: 'USDA (páprica)' },
  semente_mostarda:       { kcal: 508, f: 'USDA (semente de mostarda)' },
  shoyu:                  { kcal: 53,  f: 'USDA (molho de soja)' },
  vinagre_vinho:          { kcal: 18,  f: 'USDA (vinagre de vinho tinto)' },
  picles:                 { kcal: 12,  f: 'USDA (pepino em conserva)' },
  baunilha_extrato:       { kcal: 288, f: 'USDA (extrato de baunilha)' },
  baunilha_essencia:      { kcal: 0,   f: 'rótulo (essência artificial de baunilha, quantidade não significativa)' },
  cafe_graos_infusao:     { kcal: 0,   f: 'preparo por infusão; os grãos são descartados' },
  canela_pau_infusao:     { kcal: 0,   f: 'preparo por infusão; a canela em pau é descartada' },
  cravo_infusao:          { kcal: 0,   f: 'preparo por infusão; os cravos são descartados' },
  lemon_pepper:           { kcal: 0,   f: 'rótulo (mistura de lemon pepper, quantidade energética não significativa)' },
  limao_casca:            { kcal: 47,  f: 'USDA (casca de limão crua)' },
  frutas_frescas_media:   { kcal: 60,  f: 'média aproximada de frutas frescas TACO/TBCA' },
  carne_moida_cozida:     { kcal: 212, f: 'TACO (carne bovina, acém, moído, cozido)' },
  tempero:                { kcal: 0,   f: 'quantidade desprezível (sal e condimentos usados a gosto ou em pitadas)' },

  // frutas
  abacate_cru:            { kcal: 96,  f: 'TACO' },
  abacaxi_cru:            { kcal: 48,  f: 'TACO' },
  avocado_cru:            { kcal: 160, f: 'USDA (avocado hass)' },
  abobora_cozida:         { kcal: 48,  f: 'TACO (abóbora cabotiá cozida)' },
  ameixa_seca:            { kcal: 240, f: 'USDA (ameixa seca)' },
  cafe_soluvel:           { kcal: 353, f: 'USDA (café solúvel em pó)' },
  cranberry_seca:         { kcal: 308, f: 'USDA (cranberry desidratada)' },
  flocos_milho_cereal:    { kcal: 357, f: 'USDA (cereal de flocos de milho)' },
  noz_peca:               { kcal: 691, f: 'USDA' },
  semente_abobora:        { kcal: 559, f: 'USDA' },
  batata_doce_cozida:     { kcal: 77,  f: 'TACO' },
  biomassa_banana:        { kcal: 64,  f: 'rótulo (biomassa de banana verde, média)' },
  geleia_caseira:         { kcal: 72,  f: 'calculada: Geleia de Frutas Vermelhas com Chia da coleção (408 kcal em ~570 g)' },
  granulado_chocolate:    { kcal: 395, f: 'rótulo (granulado de chocolate, média)' },
  semente_girassol:       { kcal: 584, f: 'USDA' },
  acai_polpa:             { kcal: 58,  f: 'TACO (polpa congelada)' },
  amora_crua:             { kcal: 43,  f: 'USDA' },
  banana_nanica_crua:     { kcal: 92,  f: 'TACO' },
  banana_prata_crua:      { kcal: 98,  f: 'TACO' },
  caqui_cru:              { kcal: 71,  f: 'TACO' },
  coco_fresco:            { kcal: 406, f: 'TACO (coco cru)' },
  coco_ralado_sem_acucar: { kcal: 660, f: 'USDA (coco desidratado sem açúcar)' },
  damasco_seco:           { kcal: 241, f: 'USDA' },
  frutas_cristalizadas:   { kcal: 322, f: 'USDA (candied fruit)' },
  kiwi_cru:               { kcal: 51,  f: 'TACO' },
  suco_laranja:           { kcal: 33,  f: 'TACO (suco de laranja-pera)' },
  laranja_crua:           { kcal: 37,  f: 'TACO (laranja pera)' },
  limao_suco:             { kcal: 22,  f: 'USDA (suco de limão)' },
  maca_crua:              { kcal: 56,  f: 'TACO (maçã fuji)' },
  mamao_papaia:           { kcal: 40,  f: 'TACO' },
  manga_crua:             { kcal: 72,  f: 'TACO (manga palmer)' },
  maracuja_polpa:         { kcal: 68,  f: 'TACO' },
  mirtilo_cru:            { kcal: 57,  f: 'USDA (blueberry)' },
  morango_cru:            { kcal: 30,  f: 'TACO' },
  uva_crua:               { kcal: 53,  f: 'TACO (uva Itália)' },
  framboesa_crua:         { kcal: 52,  f: 'USDA' },
  pitaya_crua:            { kcal: 57,  f: 'USDA (dragon fruit)' },
  roma_crua:              { kcal: 56,  f: 'TACO' },
  tamara_seca:            { kcal: 282, f: 'USDA (tâmara deglet noor)' },
  uva_passa:              { kcal: 299, f: 'TACO' },

  // oleaginosas e sementes
  amendoa:                { kcal: 581, f: 'TACO' },
  amendoim_torrado:       { kcal: 606, f: 'TACO' },
  castanha_caju:          { kcal: 570, f: 'TACO' },
  castanha_para:          { kcal: 643, f: 'TACO' },
  chia:                   { kcal: 486, f: 'USDA' },
  linhaca:                { kcal: 495, f: 'TACO' },
  nozes:                  { kcal: 620, f: 'TACO' },
  pasta_castanha_caju:    { kcal: 587, f: 'USDA (cashew butter)' },
  pasta_amendoim:         { kcal: 588, f: 'USDA (pasta de amendoim integral)' },

  // cacau e açúcares
  acucar_coco:            { kcal: 375, f: 'rótulo (média de marcas)' },
  acucar_demerara:        { kcal: 387, f: 'TACO (açúcar cristal)' },
  acucar_mascavo:         { kcal: 369, f: 'TACO' },
  acucar_refinado:        { kcal: 387, f: 'TACO' },
  agave:                  { kcal: 310, f: 'USDA (xarope de agave)' },
  amido_milho:            { kcal: 381, f: 'USDA (amido de milho)' },
  adocante_zero:          { kcal: 0,   f: 'sucralose, stévia ou eritritol: sem valor energético relevante' },
  cacau_po:               { kcal: 228, f: 'USDA (cacau em pó sem açúcar)' },
  chocolate_70:           { kcal: 598, f: 'USDA (chocolate 70 a 85% cacau)' },
  chocolate_meio_amargo:  { kcal: 475, f: 'TACO' },
  doce_de_leite:          { kcal: 306, f: 'TACO' },
  goiabada:               { kcal: 285, f: 'TACO (goiabada cascão)' },
  mel:                    { kcal: 309, f: 'TACO' },
  nibs_cacau:             { kcal: 598, f: 'USDA (chocolate 70 a 85%, mesma composição)' },
  xilitol:                { kcal: 240, f: 'rótulo (2,4 kcal/g)' },

  // laticínios, proteínas em pó e bebidas vegetais
  clara_crua:             { kcal: 52,  f: 'USDA (clara de ovo)' },
  gema_crua:              { kcal: 322, f: 'USDA (gema de ovo)' },
  cream_cheese:           { kcal: 342, f: 'USDA' },
  creme_de_leite:         { kcal: 221, f: 'TACO' },
  creme_leite_fresco:     { kcal: 340, f: 'USDA (heavy cream, 35% de gordura)' },
  gelatina_sem_sabor:     { kcal: 335, f: 'USDA (gelatina em pó)' },
  iogurte_natural:        { kcal: 51,  f: 'TACO (integral)' },
  iogurte_grego_zero:     { kcal: 59,  f: 'USDA (grego desnatado)' },
  iogurte_grego:          { kcal: 97,  f: 'USDA (grego integral)' },
  leite_amendoas:         { kcal: 15,  f: 'USDA (sem açúcar)' },
  leite_coco:             { kcal: 166, f: 'TACO' },
  leite_coco_po:          { kcal: 690, f: 'rótulo (leite de coco em pó, média de marcas)' },
  leite_po_integral:      { kcal: 497, f: 'TACO' },
  leite_po_desnatado:     { kcal: 362, f: 'TACO' },
  leite_soja:             { kcal: 33,  f: 'USDA (bebida de soja sem açúcar)' },
  manteiga_ghee:          { kcal: 876, f: 'USDA' },
  queijo_prato:           { kcal: 360, f: 'TACO' },
  requeijao:              { kcal: 257, f: 'TACO (requeijão cremoso)' },
  ricota:                 { kcal: 140, f: 'TACO' },
  whey:                   { kcal: 400, f: 'rótulo (whey concentrado, média de marcas)' },

  // farinhas, amidos e cereais
  farinha_amendoa:        { kcal: 571, f: 'USDA' },
  farinha_arroz:          { kcal: 363, f: 'TACO' },
  farinha_aveia:          { kcal: 394, f: 'TACO (aveia em flocos)' },
  farinha_banana_verde:   { kcal: 346, f: 'USDA (farinha de banana)' },
  farinha_coco:           { kcal: 400, f: 'rótulo (média de marcas)' },
  biscoito_arroz:         { kcal: 387, f: 'USDA (rice cake)' },
  folha_arroz:            { kcal: 330, f: 'rótulo (folha de arroz seca, média de marcas)' },
  chocotone:              { kcal: 410, f: 'rótulo (média de marcas, fatia de 80g com cerca de 330 kcal)' },
  granola:                { kcal: 420, f: 'rótulo (granola sem açúcar, média)' },
  tapioca_goma:           { kcal: 240, f: 'rótulo (goma de tapioca hidratada)' },
  tapioca_granulada:      { kcal: 358, f: 'USDA (tapioca pérola)' },

  // preparações da própria coleção (kcal calculada pelos ingredientes da receita, massa crua)
  bolo_cenoura_caneca:    { kcal: 166, f: 'calculado: Bolo de Cenoura de Caneca (cenoura cozida, ovo, leite, farinha de aveia, xilitol, azeite)' },

  // gorduras e outros
  oleo_coco:              { kcal: 892, f: 'USDA' },
  psyllium:               { kcal: 180, f: 'rótulo (casca de psyllium em pó, média de marcas; energia majoritariamente da fibra)' },
  mix_sementes:           { kcal: 531, f: 'média calculada de chia, linhaça, semente de girassol e semente de abóbora' },
  cafe_infusao:           { kcal: 2,   f: 'TACO (café infusão)' },
}

/** kcal do ingrediente a partir do par (_taco, _g), ou null se não declarado. */
export function kcalDeclarada(ingrediente) {
  const { _taco, _g } = ingrediente || {}
  if (_taco == null || _g == null) return null
  const item = TACO[_taco]
  if (!item) throw new Error(`"${_taco}" não existe em scripts/lib/taco.mjs`)
  return (item.kcal * Number(_g)) / 100
}
