import { KCAL_100G, emGramas } from './nutrientes.mjs'
import { kcalDeclarada } from './taco.mjs'

/**
 * Validador de receita.
 *
 * Não substitui provar o prato — sabor é com o nutricionista. O que ele pega são
 * as falhas ESTRUTURAIS, que são a maioria das receitas que dão errado:
 * proporção quebrada, tempo incompatível, ingrediente órfão, risco sanitário
 * e caloria incoerente com os ingredientes.
 */

// Tempo mínimo de cocção por segurança alimentar (carne malcozida adoece).
// O tempo depende do CORTE: tira fina cozinha em 4 min, peça inteira não.
// Por isso o mínimo é multiplicado pelo fator do formato descrito no ingrediente.
const SEGURANCA = {
  frango:       { minutos: 12, motivo: 'aves cruas oferecem risco de salmonela' },
  lombo_suino:  { minutos: 12, motivo: 'suíno precisa atingir 71°C no centro' },
  bisteca:      { minutos: 10, motivo: 'suíno precisa atingir 71°C no centro' },
  costela_suina:{ minutos: 60, motivo: 'corte com colágeno exige cocção longa' },
  pernil:       { minutos: 60, motivo: 'peça densa exige cocção longa' },
  carne_moida:  { minutos: 8,  motivo: 'moída tem superfície contaminável maior' },
}

/** Quanto o formato do corte encurta (ou alonga) o tempo necessário. */
function fatorCorte(textoIngrediente) {
  const t = String(textoIngrediente || '').toLowerCase()
  if (/tiras?|fatia|desfiad|moíd|moid|ralad|escalope/.test(t)) return 0.35
  if (/cubos?|pedaços?|pedacos?|iscas/.test(t)) return 0.7
  if (/medalh|bifes?|posta|filé|file/.test(t)) return 1.0
  if (/peça|peca|inteir|pernil|paleta/.test(t)) return 2.5
  return 1.0
}

// Proporções clássicas: se fugir muito, a receita não dá certo
const PROPORCAO = [
  { grao: 'arroz',  liquidoMin: 1.8, liquidoMax: 2.6, nome: 'arroz' },
  { grao: 'quinoa', liquidoMin: 1.8, liquidoMax: 2.5, nome: 'quinoa' },
  { grao: 'cuscuz', liquidoMin: 0.6, liquidoMax: 1.3, nome: 'cuscuz' },
  { grao: 'macarrao', liquidoMin: 2.5, liquidoMax: 12, nome: 'macarrão' },
]

const norm = (s) => String(s || '').toLowerCase()
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

/**
 * Ingredientes explicitamente opcionais não fazem parte da receita-base.
 * Eles continuam visíveis na lista e no preparo, mas não entram nas calorias
 * mostradas pelo app.
 */
const ingredienteOpcional = (ingrediente) =>
  /\bopcional\b/i.test(`${ingrediente?.name || ''} ${ingrediente?.display || ''}`)

/**
 * @param receita objeto no formato da tabela recipes
 * @param mapaCanonico  { alias_norm: canonical } vindo de food_aliases
 * @returns { erros: [], avisos: [], caloriasCalculadas: n }
 */
export function validarReceita(receita, mapaCanonico = {}) {
  const erros = []
  const avisos = []
  const ings = receita.structured_ingredients || []
  const passos = (receita.instructions || []).join(' ')
  const passosNorm = norm(passos)

  // ---------- estrutura básica ----------
  if (!receita.title?.trim()) erros.push('sem título')
  if (!receita.diet) erros.push('sem dieta (coluna NOT NULL)')
  if (!receita.time || receita.time <= 0) erros.push('tempo inválido')
  if (!receita.servings || receita.servings <= 0) erros.push('sem rendimento')
  if (ings.length === 0) erros.push('sem ingredientes')
  if ((receita.instructions || []).length < 2) erros.push('menos de 2 passos de preparo')

  for (const i of ings) {
    if (!i.name?.trim()) erros.push('ingrediente sem nome')
    if (i.quantity == null) erros.push(`"${i.name}" sem quantidade`)
    if (!i.unit) erros.push(`"${i.name}" sem unidade`)
    if (!i.display?.trim()) avisos.push(`"${i.name}" sem texto de exibição`)
  }

  // ---------- ingrediente órfão: listado mas nunca usado ----------
  const CONECTIVOS = new Set(['de','da','do','com','em','sem','para','e','ou','no','na','ao'])
  for (const i of ings) {
    const n = norm(i.name)
    if (!n || /sal|pimenta|gosto/.test(n)) continue
    // Basta UMA palavra significativa aparecer. Checar só a primeira dava alarme
    // falso em "Peito de frango" quando o passo dizia "os filés de frango".
    const palavras = n.split(' ').filter((w) => w.length >= 3 && !CONECTIVOS.has(w))
    if (palavras.length && !palavras.some((w) => passosNorm.includes(w.slice(0, 4)))) {
      avisos.push(`"${i.name}" aparece nos ingredientes mas não no modo de preparo`)
    }
  }

  // ---------- o inverso: passo pede algo que não está na lista ----------
  // "junte o fermento" numa receita sem fermento faz o leitor parar no meio do
  // preparo. São quase sempre itens de despensa que a gente esquece de listar.
  const DESPENSA = ['fermento', 'canela', 'acucar', 'manteiga', 'azeite', 'oleo',
    'farinha', 'leite', 'queijo', 'ovo', 'alho', 'cebola', 'limao', 'amido']
  const ingsNorm = ings.map((i) => norm(i.name) + ' ' + norm(i.display)).join(' ')
  // "papel manteiga" e "banho maria" são utensílio e técnica, não ingrediente.
  const passosUtil = passosNorm.replace(/papel manteiga|banho maria/g, ' ')
  for (const item of DESPENSA) {
    const re = new RegExp(`\\b${item}s?\\b`)
    if (re.test(passosUtil) && !re.test(ingsNorm)) {
      erros.push(`o preparo usa "${item}" mas ele não está nos ingredientes`)
    }
  }

  // ---------- tempo declarado vs tempo citado nos passos ----------
  // Molho, descanso e geladeira não são tempo ativo de preparo e não entram na conta
  // (senão "8 horas de molho" faz uma canjica de 80 min parecer de 9 horas).
  // Só conta como espera o que vem ANTES do número: é o verbo que rege a duração.
  // Olhar depois também transformava "asse por 35 minutos, até firmar" em espera e
  // zerava o tempo de forno da receita.
  const ehEspera = (trecho) => /de molho|descans|geladeira|congelad|congelador|congele|freezer|dia para o outro|marinar|hidratar|firmar|gelar/i.test(trecho)
  const minutosCitados = [...passos.matchAll(/(\d+)\s*(?:a\s*\d+\s*)?(minutos?|min\b|horas?)/gi)]
    .filter((m) => !ehEspera(passos.slice(Math.max(0, m.index - 60), m.index)))
    .map((m) => (/hora/i.test(m[2]) ? Number(m[1]) * 60 : Number(m[1])))
  const somaCitada = minutosCitados.reduce((a, b) => a + b, 0)
  if (somaCitada > receita.time * 1.35) {
    erros.push(`tempo declarado ${receita.time}min, mas os passos somam ~${somaCitada}min`)
  }

  // ---------- segurança alimentar ----------
  // Usa o TOTAL de cocção (selar dos dois lados soma) ajustado pelo formato do corte.
  for (const i of ings) {
    const canon = mapaCanonico[norm(i.name)]
    const regra = SEGURANCA[canon]
    if (!regra) continue
    const minimo = Math.round(regra.minutos * fatorCorte(i.display || i.name))
    if (somaCitada < minimo) {
      erros.push(
        `segurança: "${i.name}" — cocção total de ${somaCitada}min, ` +
        `mínimo ${minimo}min para este corte (${regra.motivo})`,
      )
    }
  }

  // ---------- proporção grão : líquido ----------
  const gramasDe = (pred) => ings.filter((i) => pred(norm(i.name)))
    .reduce((s, i) => s + emGramas(i.quantity, i.unit, mapaCanonico[norm(i.name)]), 0)
  const liquido = gramasDe((n) => /agua|caldo|leite|creme/.test(n))
  for (const p of PROPORCAO) {
    // Farinha do grão não segue a proporção do grão cozido: farinha de arroz em
    // bolo não leva 2x de líquido como arroz de panela leva.
    const g = ings.filter((i) => mapaCanonico[norm(i.name)] === p.grao && !/farinha/.test(norm(i.name)))
      .reduce((s, i) => s + emGramas(i.quantity, i.unit, p.grao), 0)
    if (g > 0 && liquido > 0) {
      const r = liquido / g
      // Risoto é feito com adição gradual de caldo e usa 3 a 4x — outra técnica.
      const ehRisoto = /risoto|risotto/.test(norm(receita.title) + ' ' + norm((receita.tags || []).join(' ')))
      const max = p.grao === 'arroz' && ehRisoto ? 4.5 : p.liquidoMax
      if (r < p.liquidoMin || r > max) {
        avisos.push(
          `proporção de ${p.nome}: ${r.toFixed(1)}x de líquido ` +
          `(esperado ${p.liquidoMin}–${max}x)`,
        )
      }
    }
  }

  // ---------- calorias calculadas ----------
  let kcalTotal = 0
  let semTabela = []
  for (const i of ings) {
    if (ingredienteOpcional(i)) continue
    const canon = mapaCanonico[norm(i.name)]
    // Receita que declara o alimento exato (_taco + _g) usa a tabela por
    // alimento — ver scripts/lib/taco.mjs para o porquê.
    const declarada = kcalDeclarada(i)
    if (declarada != null) {
      if (!canon) avisos.push(`"${i.name}" fora da ontologia (food_aliases) — a checagem de dieta vai ignorá-lo`)
      kcalTotal += declarada
      continue
    }
    const k = KCAL_100G[canon]
    const g = emGramas(i.quantity, i.unit, canon)
    if (k == null) {
      // Sem valor conhecido o ingrediente sumiria da conta e subestimaria a receita,
      // que é exatamente o erro que este validador existe para impedir.
      if (g >= 30) semTabela.push(`${i.name}${canon ? ` (canônico "${canon}")` : ' (fora da ontologia)'}`)
      continue
    }
    kcalTotal += (k * g) / 100
  }
  const caloriasCalculadas = Math.round(kcalTotal / receita.servings)
  if (semTabela.length) {
    avisos.push(`sem valor calórico na tabela: ${semTabela.join(', ')}`)
  }
  if (receita.calories) {
    const desvio = Math.abs(receita.calories - caloriasCalculadas) / caloriasCalculadas
    if (desvio > 0.15) {
      erros.push(
        `calorias declaradas ${receita.calories} vs calculadas ${caloriasCalculadas} ` +
        `(${(desvio * 100).toFixed(0)}% de desvio)`,
      )
    }
  }

  // ---------- rendimento coerente ----------
  const gProteina = ings.filter((i) => {
    const c = mapaCanonico[norm(i.name)]
    return c && KCAL_100G[c] != null && /patinho|alcatra|acem|coxao|lagarto|frango|lombo|bisteca|costela|peixe|tilapia|salmao|atum|carne|ovo/.test(c)
  }).reduce((s, i) => s + emGramas(i.quantity, i.unit, mapaCanonico[norm(i.name)]), 0)
  // Só vale para prato principal: num café da manhã ou lanche, 25g de ovo por
  // porção é o normal, e o piso de 60g gerava alarme falso em toda panqueca.
  // Só faz sentido em prato centrado em proteína. Nhoque e torta salgada têm
  // pouca carne de propósito e disparavam alarme falso.
  const pratoPrincipal = ['almoço', 'jantar'].includes(String(receita.category || '').toLowerCase())
  if (gProteina >= 200 && pratoPrincipal) {
    const porPorcao = gProteina / receita.servings
    if (porPorcao > 320) avisos.push(`${Math.round(porPorcao)}g de proteína por porção — rendimento parece baixo`)
    if (porPorcao < 60) avisos.push(`${Math.round(porPorcao)}g de proteína por porção — rendimento parece alto`)
  }

  return { erros, avisos, caloriasCalculadas }
}
