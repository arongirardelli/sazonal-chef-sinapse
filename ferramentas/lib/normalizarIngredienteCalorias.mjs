/**
 * Substitui o antigo `tempero = 0 kcal` por itens mensuráveis quando a receita
 * informa uma medida caseira. Condimentos "a gosto", pitadas e gotas continuam
 * zerados por não haver massa reproduzível.
 */
export function normalizarIngredienteCalorias(ingredient) {
  const item = { ...ingredient }
  const name = String(item.name || '').toLocaleLowerCase('pt-BR')
  const display = String(item.display || '').toLocaleLowerCase('pt-BR')
  const unit = String(item.unit || '').toLocaleLowerCase('pt-BR')
  const quantity = Number(item.quantity) || 0
  const measured = !/a gosto|gota|gotinha|pitada|pontinha/.test(display)

  const set = (key, grams, note) => {
    item._taco = key
    item._g = grams
    if (note) item._kcal_note = note
  }

  if (/^água(?: |$)/.test(name)) {
    const grams = Number(item._g) || (unit === 'ml' || unit === 'g' ? quantity : unit.includes('sopa') ? 15 * quantity : 0)
    set('agua', grams)
  }
  else if (name === 'bicarbonato de sódio') set('bicarbonato', 0)
  else if (name === 'café em grãos') set('cafe_graos_infusao', Number(item._g) || quantity, 'grãos usados apenas na infusão e descartados')
  else if (name === 'canela em pau') set('canela_pau_infusao', 5 * quantity, 'canela usada na infusão e descartada')
  else if (name === 'cravo') set('cravo_infusao', 0.2 * quantity, 'cravos usados na infusão e descartados')
  else if (name === 'lemon pepper') set('lemon_pepper', unit.includes('chá') ? 2.3 * quantity : 0)
  else if (name === 'limão' && display.includes('raspas')) set('limao_casca', 6 * quantity)
  else if (name === 'fermento biológico seco') set('fermento_biologico_seco', Number(item._g) || (unit.includes('pacote') ? 10 * quantity : 0))
  else if (name === 'fermento químico') {
    const grams = Number(item._g) || (unit.includes('sopa') ? 12 : unit.includes('chá') ? 4 : unit.includes('café') ? 2 : measured ? 4 : 0) * quantity
    set('fermento_quimico', grams)
  } else if (name === 'canela em pó') {
    const grams = measured ? Number(item._g) || (unit.includes('sopa') ? 8 : unit.includes('sobremesa') ? 5 : unit.includes('chá') ? 3 : 0) * quantity : 0
    set(grams ? 'canela_po' : 'tempero', grams)
  } else if (name === 'gengibre em pó') set('gengibre_po', measured && unit.includes('sopa') ? 6 * quantity : 0)
  else if (name === 'erva-doce') {
    const grams = measured ? (unit.includes('sopa') ? 6 : unit.includes('chá') ? 2 : 0) * quantity : 0
    set(grams ? 'erva_doce' : 'tempero', grams)
  } else if (name.startsWith('páprica')) {
    const grams = measured ? (unit.includes('chá') ? 2.3 : unit.includes('café') ? 1 : 0) * quantity : 0
    set(grams ? 'paprica' : 'tempero', grams)
  } else if (name === 'semente de mostarda') set('semente_mostarda', 9 * quantity)
  else if (name === 'shoyu') set('shoyu', 15 * quantity)
  else if (name === 'vinagre de vinho tinto') set('vinagre_vinho', 15 * quantity)
  else if (name === 'picles') set('picles', 15 * quantity)
  else if (name === 'extrato de baunilha') {
    const grams = measured ? (unit.includes('chá') ? 4.2 : unit.includes('café') ? 2 : 0) * quantity : 0
    set(grams ? 'baunilha_extrato' : 'tempero', grams)
  } else if (name === 'essência de baunilha') set('baunilha_essencia', 0)
  else if (name === 'frutas frescas' && !item._taco) set('frutas_frescas_media', Number(item._g) || quantity)
  else if (name === 'carne moída' && !item._taco) set('carne_moida_cozida', Number(item._g) || quantity)

  return item
}
