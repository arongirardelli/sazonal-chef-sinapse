// Extrai a ESTRUTURA de um plano alimentar (PDF ou imagem) para JSON.
//
// Decisões de escopo (ver docs/PLANO_LEITURA_DIETA.md):
//  - Extrai SOMENTE as linhas de item das refeições. Texto livre (observações
//    clínicas, instruções gerais, resumo nutricional) é ignorado de propósito.
//  - Quantidade/unidade são INFORMATIVAS: alimentam a tela de confirmação, mas
//    o motor de sugestão nunca as consulta. Nunca invalidam a extração.
//  - O arquivo enviado NÃO é persistido. Só a estrutura extraída é salva.
//
// Cascata de modelos: flash-lite primeiro (4x mais rápido, 3x mais barato);
// comparativo 2026-11-28 (5 dietas x 2): lite 100% de acerto em 3,7s; 3.7-flash
// 100% em 12,7s (reserva); 3.6-flash 100% em 16,9s; 3.5-flash 86%.
// escala para o flash maior só se a validação falhar.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders } from '../_shared/cors.ts'

const PRIMARY_MODEL = 'gemini-3.5-flash-lite'
const FALLBACK_MODEL = 'gemini-3.7-flash'
const MAX_BYTES = 15 * 1024 * 1024
const ALLOWED_MIME = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']

const PROMPT = `Você extrai a ESTRUTURA de um plano alimentar. Devolva SOMENTE JSON válido.

REGRAS CRÍTICAS:
1. NÃO some nem consolide quantidades entre refeições. Preserve cada refeição separada.
2. Alimentos separados por "/" são ALTERNATIVAS da MESMA linha.
   Ex: "120 gramas Patinho / Alcatra / Filé Peixe" ->
   quantity=120, unit="g", alternatives=["Patinho","Alcatra","Filé Peixe"]
3. Blocos separados por "Ou" são REFEIÇÕES ALTERNATIVAS -> options[] adicionais.
4. "à vontade" / "a gosto" -> free_amount=true, quantity=null.
5. IGNORE texto livre: observações clínicas, instruções gerais, textos motivacionais,
   resumo nutricional, tabelas de macros. Extraia SOMENTE as linhas de item das refeições.
6. Corrija erros de encoding. Ex: "Macarr?o" -> "Macarrão".
7. Em alternatives, coloque APENAS o nome do alimento, sem a quantidade.
8. unit: use "g", "ml", "fatia", "un", "colher de sopa". Nunca "gramas".
9. raw = a linha original exatamente como aparece no documento.
10. "ou" DENTRO de uma linha de item também separa ALTERNATIVAS da mesma linha.
    Ex: "1 fatia de pão integral ou 2 colheres de tapioca" ->
    alternatives=["Pão integral","Tapioca"] (quantity/unit da primeira).
11. Cabeçalhos "Opção 1", "Opção 2", "Substituição" dentro da mesma refeição -> options[] adicionais.
12. label = nome da refeição como está no documento ("Café da manhã", "Almoço", "Ceia").
    Se o documento só numera ("Refeição 1"), mantenha a numeração.
13. time = horário no formato HH:MM quando informado (ex: "7h" -> "07:00"); senão null.
14. Foto torta, manuscrita ou com sombra: leia o que estiver legível e NÃO invente alimento
    que não está escrito. Linha ilegível -> omita a linha.
15. Água, chá sem açúcar e suplementos em cápsula não são refeição: só inclua se estiverem
    dentro de uma refeição.
16. LISTAS DE SUBSTITUIÇÃO: se um item remete a uma lista do próprio documento
    ("Proteína (ver lista 1)", "Carboidrato conforme lista", "1 porção do grupo A"),
    troque pelas opções dessa lista em alternatives.
    Ex: "Proteína (ver lista 1): 150g" + "LISTA 1: Frango, carne bovina magra, peixe" ->
    quantity=150, unit="g", alternatives=["Frango","Carne bovina magra","Peixe"]
17. Exemplos entre parênteses viram alternatives individuais:
    "carne vermelha magra (patinho, alcatra ou coxão mole)" -> ["Patinho","Alcatra","Coxão mole"].
18. "c/" significa "com" e "s/" significa "sem": NÃO são separadores de alternativa.
    "pão francês c/ requeijão" é UM item: alternatives=["Pão francês com requeijão"].
19. Em alternatives não coloque medida caseira: "pote", "scoop", "concha", "colher",
    "xícara", "fatia", "punhado", "copo", "porção", "prato". Ex: "1 concha feijão" -> "Feijão".

Schema:
{"meals":[{"label":"Refeição 1","time":"09:30","options":[{"items":[
 {"quantity":120,"unit":"g","alternatives":["Patinho","Alcatra"],"free_amount":false,"raw":"..."}
]}]}]}`

interface DietItem {
  quantity: number | null
  unit: string | null
  alternatives: string[]
  free_amount: boolean
  raw: string
}
interface ParsedDiet {
  meals: { label: string; time: string | null; options: { items: DietItem[] }[] }[]
}

/**
 * Validação deliberadamente estrita SÓ no que o motor de sugestão consome:
 * existe refeição, existe item, existe pelo menos uma alternativa nomeada.
 * Quantidade e unidade são normalizadas mas nunca reprovam o documento.
 */
function validate(raw: unknown): { ok: true; data: ParsedDiet } | { ok: false; error: string } {
  // O flash-lite às vezes devolve o array de refeições direto, sem o invólucro
  // {"meals": [...]}. Medido em ~43% dos documentos de teste. O conteúdo vem
  // correto, então normalizar aqui evita escalar para o modelo caro à toa
  // (4s -> 14-21s de latência, 3x o custo).
  const root = (Array.isArray(raw) ? { meals: raw } : raw) as Record<string, unknown>
  if (!root || !Array.isArray(root.meals) || root.meals.length === 0) {
    return { ok: false, error: 'Nenhuma refeição encontrada no documento.' }
  }

  const meals: ParsedDiet['meals'] = []
  for (const m of root.meals as Record<string, unknown>[]) {
    const rawOptions = Array.isArray(m?.options) ? m.options : []
    const options: { items: DietItem[] }[] = []

    for (const o of rawOptions as Record<string, unknown>[]) {
      const rawItems = Array.isArray(o?.items) ? o.items : []
      const items: DietItem[] = []

      for (const it of rawItems as Record<string, unknown>[]) {
        const alternatives = [
          ...new Set(
            (Array.isArray(it?.alternatives) ? it.alternatives : [])
              .flatMap((a) => splitAlternatives(String(a ?? '')))
              .map((a) => cleanAlternative(a))
              .filter((a) => a.length > 1),
          ),
        ]
        if (alternatives.length === 0) continue // item sem alimento é inútil para o motor

        const q = Number(it?.quantity)
        items.push({
          quantity: Number.isFinite(q) && q > 0 ? q : null,
          unit: normalizeUnit(it?.unit),
          alternatives,
          free_amount: Boolean(it?.free_amount),
          raw: String(it?.raw ?? '').trim(),
        })
      }
      if (items.length > 0) options.push({ items })
    }
    if (options.length === 0) continue

    meals.push({
      label: String(m?.label ?? '').trim() || `Refeição ${meals.length + 1}`,
      time: m?.time ? String(m.time).trim() : null,
      options,
    })
  }

  if (meals.length === 0) {
    return { ok: false, error: 'Não foi possível identificar os alimentos das refeições.' }
  }
  return { ok: true, data: { meals: mergeSameMeal(meals) } }
}

/**
 * Junta refeições repetidas com mesmo rótulo e horário.
 * Dietas em tabela têm uma linha por alimento; o modelo tende a devolver cada
 * linha como uma refeição separada — o usuário via 8 abas em vez de 4.
 */
function mergeSameMeal(meals: ParsedDiet['meals']): ParsedDiet['meals'] {
  const porChave = new Map<string, ParsedDiet['meals'][number]>()
  for (const meal of meals) {
    const chave = `${meal.label.toLowerCase().trim()}|${meal.time ?? ''}`
    const existente = porChave.get(chave)
    if (!existente) {
      porChave.set(chave, meal)
      continue
    }
    // mesma refeição: acumula os itens na primeira opção, preserva blocos "Ou"
    const [primeira, ...extras] = meal.options
    if (primeira) existente.options[0].items.push(...primeira.items)
    existente.options.push(...extras)
  }
  return [...porChave.values()]
}

/**
 * Limpa o nome de uma alternativa antes de gravar.
 * O modelo às vezes ignora a instrução de não incluir quantidade, e as dietas
 * trazem parênteses explicativos. Sem isso o termo não casa com a ontologia:
 *   "20g Tapioca"                        -> "Tapioca"
 *   "1/2 Pão Francês"                    -> "Pão Francês"
 *   "Frutas (Priorizar: kiwi, morango)"  -> "Frutas"
 *   "Salada e legumes à vontade"         -> "Salada e legumes"
 */
/**
 * Separa alternativas que o modelo deixou numa string só, sem confundir:
 *   "Pão integral ou tapioca"          -> ["Pão integral", "tapioca"]
 *   "Patinho/Alcatra"                  -> ["Patinho", "Alcatra"]
 *   "pão francês c/ requeijão"         -> ["pão francês com requeijão"]   (c/ = com)
 *   "1/2 Pão Francês"                  -> ["1/2 Pão Francês"]             (fração)
 *   "carne magra (patinho, alcatra / coxão mole)" -> ["patinho", "alcatra", "coxão mole"]
 *   "scoop whey + 2 ovos"              -> ["scoop whey e 2 ovos"]         (+ = e, não ou)
 */
function splitAlternatives(raw: string): string[] {
  const s = raw
    .replace(/\bc\s*\/\s*/gi, 'com ')
    .replace(/\bs\s*\/\s*/gi, 'sem ')
    .replace(/\s*\+\s*/g, ' e ')

  // exemplos entre parênteses com lista viram as próprias alternativas
  const exemplos = s.match(/\(([^)]*(,|\/|\sou\s)[^)]*)\)/i)
  // ...exceto quando o parêntese é orientação ("Priorizar: kiwi", "evitar banana", "ver lista 1")
  if (exemplos && !/ver |lista|conforme|grupo|:|priori|prefer|evit|exceto|sem /i.test(exemplos[1])) {
    return exemplos[1].split(/\s*,\s*|\s+ou\s+|\s+e\s+|(?<=\p{L})\s*\/\s*(?=\p{L})/iu).filter(Boolean)
  }

  // separa só fora de parênteses
  const partes: string[] = []
  let atual = '', nivel = 0
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (ch === '(') nivel++
    if (ch === ')') nivel = Math.max(0, nivel - 1)
    if (nivel === 0) {
      const ou = s.slice(i).match(/^\s+ou\s+/i)
      if (ou) { partes.push(atual); atual = ''; i += ou[0].length - 1; continue }
      // "/" entre letras separa alternativas; entre números é fração ("1/2")
      if (ch === '/' && /\p{L}\s*$/u.test(atual) && /^\s*\p{L}/u.test(s.slice(i + 1))) {
        partes.push(atual); atual = ''; continue
      }
    }
    atual += ch
  }
  partes.push(atual)
  return partes.map((p) => p.trim()).filter(Boolean)
}

const MEDIDA_CASEIRA =
  /^\s*(\d+([.,]\d+)?\s*)?(potes?|scoops?|conchas?|col(h(er|eres))?\.?(\s+de\s+(sopa|ch[aá]|sobremesa))?|x[ií]caras?|fatias?|unidades?|punhados?|copos?|por[cç](ão|ões)|pratos?(\s+fundos?|\s+raso)?|peda[cç]os?|ramos?|folhas?\s+de)\s+(de\s+|do\s+|da\s+)?/i

function cleanAlternative(raw: string): string {
  return raw
    .replace(MEDIDA_CASEIRA, ' ')                                  // "1 concha feijão" -> "feijão"
    .replace(/\([^)]*\)/g, ' ')                                   // parênteses explicativos
    .replace(/^\s*\d+([.,]\d+)?\s*\/\s*\d+\s*/, ' ')              // fração: "1/2 Pão"
    .replace(/^\s*\d+([.,]\d+)?\s*(g|gr|kg|ml|l|un|und|unidades?|fatias?|colheres?|colher)?\b\s*/i, ' ')
    .replace(/\s+à\s+vontade\s*$/i, ' ')
    .replace(/\s+a\s+gosto\s*$/i, ' ')
    .replace(/[,;]\s*$/, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Modelos variam entre "gramas"/"g"/"gr". Cosmético, mas deixa a confirmação consistente. */
function normalizeUnit(u: unknown): string | null {
  const s = String(u ?? '').trim().toLowerCase()
  if (!s) return null
  if (/^(g|gr|grama|gramas)$/.test(s)) return 'g'
  if (/^(ml|mililitro|mililitros)$/.test(s)) return 'ml'
  if (/^(un|und|unidade|unidades)$/.test(s)) return 'un'
  if (/^(fatia|fatias)$/.test(s)) return 'fatia'
  return s
}

/**
 * Gemini pelo Vertex AI no modo express (chave presa à conta de serviço, cobrada
 * nos créditos/saldo do Google Cloud), o mesmo esquema da Antonella da DONUTRI.
 * Os rótulos separam o custo do Sazonal Chef do da Antonella no mesmo projeto.
 */
async function callGemini(model: string, apiKey: string, base64: string, mimeType: string) {
  const res = await fetch(
    `https://aiplatform.googleapis.com/v1/publishers/google/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ inlineData: { mimeType, data: base64 } }, { text: PROMPT }] }],
        generationConfig: { temperature: 0, responseMimeType: 'application/json' },
        labels: { app: 'sazonalchef', funcao: 'parse-diet' },
      }),
    },
  )
  if (!res.ok) {
    throw new Error(`Gemini ${model} retornou ${res.status}: ${(await res.text()).slice(0, 200)}`)
  }
  const json = await res.json()
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text
  if (!text) throw new Error(`Gemini ${model} não retornou conteúdo.`)
  return JSON.parse(text.replace(/```json/g, '').replace(/```/g, '').trim())
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  try {
    const apiKey = Deno.env.get('VERTEX_API_KEY')
    if (!apiKey) return json({ error: 'VERTEX_API_KEY não configurada.' }, 500)

    // Autenticação: a dieta é dado pessoal, exige usuário logado.
    const authHeader = req.headers.get('Authorization') ?? ''
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    )
    const { data: userData, error: authError } = await supabase.auth.getUser()
    const user = userData?.user
    if (authError || !user) return json({ error: 'Não autenticado.' }, 401)

    const { fileBase64, mimeType } = await req.json()
    if (!fileBase64 || typeof fileBase64 !== 'string') {
      return json({ error: 'Arquivo ausente.' }, 400)
    }
    if (!ALLOWED_MIME.includes(mimeType)) {
      return json({ error: 'Formato não suportado. Envie PDF, JPG, PNG ou WEBP.' }, 400)
    }
    // base64 infla ~4/3 sobre o tamanho real
    if (fileBase64.length * 0.75 > MAX_BYTES) {
      return json({ error: 'Arquivo muito grande (máx. 15 MB).' }, 413)
    }

    let parsed: ReturnType<typeof validate> | null = null
    let usedModel = PRIMARY_MODEL
    let lastError = ''

    for (const model of [PRIMARY_MODEL, FALLBACK_MODEL]) {
      try {
        const result = validate(await callGemini(model, apiKey, fileBase64, mimeType))
        if (result.ok) {
          parsed = result
          usedModel = model
          break
        }
        lastError = result.error
      } catch (e) {
        lastError = e instanceof Error ? e.message : String(e)
      }
      console.warn(`Modelo ${model} falhou: ${lastError}`)
    }

    if (!parsed || !parsed.ok) {
      return json(
        { error: 'Não conseguimos ler esta dieta. Tente uma foto mais nítida ou o PDF original.', detail: lastError },
        422,
      )
    }

    // Só a estrutura é persistida — o arquivo enviado é descartado aqui.
    const { error: dbError } = await supabase
      .from('user_diets')
      .upsert(
        { user_id: user.id, parsed: parsed.data, model: usedModel, updated_at: new Date().toISOString() },
        { onConflict: 'user_id' },
      )
    if (dbError) return json({ error: `Erro ao salvar: ${dbError.message}` }, 500)

    return json({ success: true, model: usedModel, diet: parsed.data })
  } catch (e) {
    console.error('parse-diet:', e)
    return json({ error: e instanceof Error ? e.message : 'Erro interno.' }, 500)
  }
})
