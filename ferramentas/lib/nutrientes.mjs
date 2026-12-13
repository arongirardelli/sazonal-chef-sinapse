/**
 * ATENÇÃO (2026-12-01): no banco, os macros das receitas passaram a ser
 * calculados pela tabela por alimento (`alimentos`) e pelas medidas caseiras
 * (`medidas_caseiras`), ver migração 20261201150000. Esta tabela por grupo continua
 * sendo a do validador de lote e de `secondary_kcal`; uma receita pode passar aqui e
 * divergir no banco. Confira a view `calorias_divergentes` depois de publicar.
 *
 * Tabela de composição — kcal por 100g, valores de referência TACO/TBCA
 * para alimentos já cozidos (como as dietas prescrevem).
 *
 * Existe para que as calorias das receitas sejam CALCULADAS e não estimadas.
 * Auditoria de 2026-07-25 mostrou que estimativa "de cabeça" errou de 23% a 71%
 * para menos em 9 de 10 receitas — num app de nutrição isso desinforma quem
 * conta caloria, que é exatamente o público.
 */
export const KCAL_100G = {
  // proteínas — bovinos
  patinho: 219, alcatra: 241, acem: 212, coxao: 219, lagarto: 200,
  contra_file: 278, file_mignon: 220, maminha: 240, musculo: 197,
  costela_bovina: 373, carne_moida: 212, carne_seca: 313, carne_bovina: 220,
  // proteínas — aves e suínos
  frango: 159, peru: 135,
  lombo_suino: 210, bisteca: 260, costela_suina: 290, pernil: 262,
  // embutidos
  bacon: 541, linguica: 296, presunto: 94, salsicha: 257, torresmo: 592,
  // pescados
  tilapia: 96, salmao: 208, bacalhau: 136, peixe_branco: 100,
  atum: 116, sardinha: 208, camarao: 90, lula: 92, polvo: 82, mexilhao: 86,
  cordeiro: 258,
  // ovo
  ovo: 146, clara: 52,
  // carboidratos
  arroz: 128, feijao: 76, batata: 52, batata_doce: 77, mandioca: 125,
  mandioquinha: 80, inhame: 97, cara: 100, macarrao: 158, lentilha: 93,
  grao_de_bico: 121, quinoa: 120, cuscuz: 113, tapioca: 250, aveia: 394,
  pao: 300, fuba: 100, milho: 98, polvilho: 351, farinha_trigo: 360,
  farinha_mandioca: 365, floco_arroz: 373, ervilha: 88, sagu: 355,
  // laticínios
  leite: 47, iogurte: 61, queijo_branco: 264, queijo_amarelo: 330,
  // fruta
  fruta: 60, abacate: 96,
  // suplemento
  whey: 400, creatina: 0,
  // ATENÇÃO: as chaves abaixo têm que bater EXATAMENTE com o `canonical` de
  // food_aliases. Um typo aqui não dá erro — o ingrediente é simplesmente
  // ignorado no cálculo. Foi o que aconteceu com `gordura`, cadastrado aqui
  // como `_azeite`: o azeite (884 kcal/100g) sumia da conta e subestimava a receita.
  gordura: 884,        // azeite, óleo, manteiga, creme de leite
  gordura_fritura: 88, // óleo de fritura: descartado, ~10% de absorção
  farinha_coco: 400,
  tomate_cereja: 18,
  acucar: 387,         // açúcar, mel, melado, leite condensado, doce de leite
  hortalica: 30,       // cebola, alho, tomate, cenoura, folhas
  tempero: 0,          // sal, pimenta, ervas, limão, vinho
  agua: 0,
  caldo: 5,
  molho_tomate: 32,
  molho: 120,          // maionese, pesto, ketchup
  leite_vegetal: 40,   // leite de coco, amêndoas, aveia
  coco: 354,
  oleaginosa: 600,     // castanhas, nozes, amendoim, tahine
  semente: 500,        // chia, linhaça
  chocolate: 500,
  biscoito: 450,
  gelatina: 0,
  espessante: 381,     // amido de milho
  alga: 35,
  alcachofra: 47,
  azeitona: 115,
  suco: 45,
  processado: 500,     // nachos e afins
  queijo_vegetal: 280,
  vegetal_processado: 220,
  biomassa: 90,
  banana_da_terra: 128,
  batata_palha: 550,
  batata_flocos: 354,
  folha_arroz: 330,
  biscoito_arroz: 387,
  // adicionados na correção do acervo LATAM (2026-09) — mesma fonte TACO/TBCA,
  // preenchidos porque o alimento apareceu em receita real e ficava "fora da
  // ontologia" sem eles (ver CLAUDE.md § Ontologia de alimentos).
  barriga_suina: 518,
  farinha_milho: 365,  // farinha/masa de milho crua (arepas, tortillas, tamales)
  creme_azedo: 198,
  merengue: 315,
  cogumelo: 22,
  passas: 299,
  molho_soja: 53,
  granola: 471,
  jaca: 95,
  soja: 172,
  tofu: 76,
}

/**
 * Confere se todo canônico da ontologia tem valor calórico.
 * Chamado pelo validador para que um alimento novo nunca passe despercebido.
 */
export function canonicosSemValor(listaCanonicos) {
  return [...new Set(listaCanonicos)].filter((c) => c && KCAL_100G[c] == null)
}

/**
 * Peso de "1 unidade" por alimento. Sem isso, ovo entrava como 100g (pesa ~50g)
 * e inflava as calorias de qualquer receita que levasse ovo.
 * Espelha nutrientes.gramas_por_unidade no banco.
 */
export const GRAMAS_POR_UNIDADE = {
  ovo: 50, clara: 33, fruta: 120, abacate: 200, hortalica: 90, pao: 50,
  batata: 150, batata_doce: 180, cara: 250, inhame: 180, mandioquinha: 90,
  mandioca: 250, milho: 120, tempero: 5, coco: 80,
  cogumelo: 90,
  whey: 30, // 1 scoop/dose
}

/** Converte qualquer unidade caseira para gramas. Espelha public.qty_in_grams. */
export function emGramas(quantidade, unidade, canonical) {
  const q = Number(quantidade) || 0
  const u = String(unidade || '').toLowerCase()
  if (/colher(es)? de sopa/.test(u)) return q * 15
  if (/colher(es)? de ch/.test(u)) return q * 5
  if (/colher(es)? de caf/.test(u)) return q * 2
  if (/^x[ií]cara/.test(u)) return q * 200
  if (/^fatia/.test(u)) return q * 20
  if (/^lata/.test(u)) return q * 300
  if (/^dente/.test(u)) return q * 4
  if (/^ramo/.test(u)) return q * 3
  if (/^kg$/.test(u)) return q * 1000
  if (/^l$/.test(u)) return q * 1000
  if (/^(g|ml)$/.test(u)) return q
  if (/^dente/.test(u)) return q * 4
  if (/^ramo/.test(u)) return q * 3
  if (/^pitada/.test(u)) return q * 0.5
  if (/^gota/.test(u)) return 0
  if (/gosto/.test(u)) return 0
  return q * (GRAMAS_POR_UNIDADE[canonical] ?? 100) // unidade, grande, média...
}
