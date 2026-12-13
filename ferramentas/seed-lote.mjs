#!/usr/bin/env node
/**
 * Publicação de receitas em lote.
 *
 *   node scripts/seed-lote.mjs validar   lotes/arquivo.json
 *   node scripts/seed-lote.mjs publicar  lotes/arquivo.json
 *   node scripts/seed-lote.mjs hospedar             (traz hotlinks para o bucket)
 *
 * O que ele faz, em ordem:
 *   1. valida cada receita (estrutura, proporção, segurança alimentar, calorias)
 *   2. corrige as calorias pelo valor CALCULADO dos ingredientes
 *   3. insere no banco
 *   4. baixa a imagem já recortada pelo CDN do Pexels e sobe para o bucket
 *   5. grava image_url apontando para o Storage (não para o Pexels)
 *   6. reclassifica preparo e recomputa a ontologia
 *   7. roda a auditoria de lacunas e imprime o relatório
 *
 * Credencial: .env.scripts (gitignored) com SUPABASE_SERVICE_ROLE_KEY.
 */
import { createClient } from '@supabase/supabase-js'
import { readFileSync, existsSync } from 'node:fs'
import { validarReceita } from './lib/validarReceita.mjs'
import { validarEstiloReceita } from './lib/validarEstiloReceita.mjs'
import { KCAL_100G } from './lib/nutrientes.mjs'

// ---------- credenciais ----------
const ENV = '.env.scripts'
if (!existsSync(ENV)) {
  console.error(`Falta ${ENV} com SUPABASE_SERVICE_ROLE_KEY. Veja o README do script.`)
  process.exit(1)
}
for (const linha of readFileSync(ENV, 'utf8').split('\n')) {
  const i = linha.indexOf('=')
  if (i > 0 && !linha.trimStart().startsWith('#')) {
    process.env[linha.slice(0, i).trim()] ||= linha.slice(i + 1).trim()
  }
}
const URL_SB = process.env.VITE_SUPABASE_URL
const CHAVE = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!URL_SB || !CHAVE) {
  console.error('SUPABASE_SERVICE_ROLE_KEY ou VITE_SUPABASE_URL ausentes em .env.scripts')
  process.exit(1)
}
const db = createClient(URL_SB, CHAVE, { auth: { persistSession: false } })
const BUCKET = 'recipe-images'

// ---------- utilidades ----------
const norm = (s) => String(s || '').toLowerCase()
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

const cor = { ok: '\x1b[32m', erro: '\x1b[31m', aviso: '\x1b[33m', off: '\x1b[0m', dim: '\x1b[2m' }

/** URL do Pexels já recortada na proporção do card — evita baixar 300 KB à toa. */
const urlPexels = (id) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg` +
  `?auto=compress&cs=tinysrgb&w=720&h=360&fit=crop`

async function carregarAliases() {
  const mapa = {}
  let de = 0
  for (;;) {
    const { data, error } = await db.from('food_aliases')
      .select('alias_norm, canonical').range(de, de + 999)
    if (error) throw error
    data.forEach((r) => { mapa[r.alias_norm] = r.canonical })
    if (data.length < 1000) break
    de += 1000
  }
  return mapa
}

async function subirImagem(recipeId, pexelsId) {
  const resp = await fetch(urlPexels(pexelsId), {
    headers: { 'User-Agent': 'Mozilla/5.0 (SazonalChef seed)' },
  })
  if (!resp.ok) throw new Error(`Pexels HTTP ${resp.status}`)
  const bytes = new Uint8Array(await resp.arrayBuffer())
  if (bytes.length < 4000) throw new Error(`imagem suspeita (${bytes.length} bytes)`)

  const caminho = `${recipeId}.jpg`
  const { error } = await db.storage.from(BUCKET)
    .upload(caminho, bytes, { contentType: 'image/jpeg', upsert: true })
  if (error) throw error

  const { data } = db.storage.from(BUCKET).getPublicUrl(caminho)
  return { url: data.publicUrl, kb: (bytes.length / 1024).toFixed(1) }
}

/** Reclassifica o preparo e recomputa main_foods/main_food_groups do acervo. */
async function posProcessar() {
  // food_kcal espelha KCAL_100G: a sugestão por dieta usa essas kcal para decidir
  // se um ingrediente fora da dieta pesa (>50 kcal/porção) ou é só tempero.
  const linhas = Object.entries(KCAL_100G).map(([canonical, kcal_100g]) => ({ canonical, kcal_100g }))
  const { error: errKcal } = await db.from('food_kcal').upsert(linhas, { onConflict: 'canonical' })
  if (errKcal) console.log(`${cor.aviso}sync food_kcal falhou:${cor.off} ${errKcal.message}`)

  const { data, error } = await db.rpc('exec_pos_lote')
  if (error) {
    console.log(`${cor.aviso}pós-processamento falhou:${cor.off} ${error.message}`)
    return
  }
  const r = Array.isArray(data) ? data[0] : data
  console.log(`${cor.dim}pós-lote: ${r?.classificadas ?? 0} classificadas, ${r?.remapeadas ?? 0} remapeadas${cor.off}`)
}

// ---------- comandos ----------
async function validar(arquivo, { silencioso = false } = {}) {
  const receitas = JSON.parse(readFileSync(arquivo, 'utf8'))
  const aliases = await carregarAliases()
  let comErro = 0

  for (const r of receitas) {
    const { erros, avisos, caloriasCalculadas } = validarReceita(r, aliases)
    erros.push(...validarEstiloReceita(r))
    r._caloriasCalculadas = caloriasCalculadas
    if (!silencioso) {
      const sinal = erros.length ? `${cor.erro}FALHA${cor.off}` : `${cor.ok}ok${cor.off}`
      console.log(`${sinal}  ${r.title}  ${cor.dim}(${caloriasCalculadas} kcal/porção)${cor.off}`)
      erros.forEach((e) => console.log(`      ${cor.erro}erro:${cor.off} ${e}`))
      avisos.forEach((a) => console.log(`      ${cor.aviso}aviso:${cor.off} ${a}`))
    }
    if (erros.length) comErro++
  }
  console.log(`\n${receitas.length} receitas, ${comErro} com erro bloqueante`)
  return { receitas, comErro }
}

async function publicar(arquivo) {
  const { receitas, comErro } = await validar(arquivo)
  if (comErro) {
    console.error(`\n${cor.erro}Abortado:${cor.off} corrija os erros antes de publicar.`)
    process.exit(1)
  }

  console.log('\n--- publicando ---')
  for (const r of receitas) {
    const pexelsId = r._pexels
    delete r._pexels
    const kcal = r._caloriasCalculadas
    delete r._caloriasCalculadas

    const { data, error } = await db.from('recipes')
      .insert({ ...r, calories: kcal }).select('id').single()
    if (error) { console.log(`${cor.erro}FALHA${cor.off} ${r.title}: ${error.message}`); continue }

    let img = 'sem imagem'
    if (pexelsId) {
      try {
        const { url, kb } = await subirImagem(data.id, pexelsId)
        await db.from('recipes').update({ image_url: url }).eq('id', data.id)
        img = `imagem ${kb} KB no bucket`
      } catch (e) { img = `${cor.aviso}imagem falhou: ${e.message}${cor.off}` }
    }
    console.log(`${cor.ok}publicada${cor.off} ${r.title} ${cor.dim}(${kcal} kcal, ${img})${cor.off}`)
  }
  await posProcessar()
}

/** Traz para o bucket as receitas que ainda apontam para o CDN do Pexels. */
async function hospedar() {
  const { data, error } = await db.from('recipes')
    .select('id, title, image_url').like('image_url', 'https://images.pexels.com/%')
  if (error) throw error
  if (!data.length) return console.log('Nenhuma receita com hotlink. Tudo já está no bucket.')

  console.log(`${data.length} receitas com hotlink — trazendo para o Storage\n`)
  for (const r of data) {
    const m = r.image_url.match(/photos\/(\d+)\//)
    if (!m) { console.log(`${cor.aviso}pulou${cor.off} ${r.title}`); continue }
    try {
      const { url, kb } = await subirImagem(r.id, m[1])
      await db.from('recipes').update({ image_url: url }).eq('id', r.id)
      console.log(`${cor.ok}ok${cor.off} ${r.title} ${cor.dim}(${kb} KB)${cor.off}`)
    } catch (e) {
      console.log(`${cor.erro}falhou${cor.off} ${r.title}: ${e.message}`)
    }
  }
}

/**
 * Troca a foto de UMA receita já publicada.
 *
 * Existe porque parte do acervo antigo veio com marca d'água ou @ de perfil
 * gravado na imagem — além de feio, é foto de terceiro com a assinatura do autor
 * dentro do nosso bucket. A troca precisa ser uma por uma porque cada prato exige
 * conferir a foto antes.
 *
 * O sufixo ?v= no fim da URL derruba o cache do CDN: o caminho no Storage é o
 * mesmo (id.jpg) e sem ele o app continuaria servindo a imagem antiga.
 */
async function trocarImagem(titulo, pexelsId) {
  const { data: r, error } = await db.from('recipes')
    .select('id, title').eq('title', titulo).single()
  if (error) throw new Error(`receita "${titulo}" não encontrada: ${error.message}`)

  const { url, kb } = await subirImagem(r.id, pexelsId)
  const { error: e2 } = await db.from('recipes')
    .update({ image_url: `${url}?v=${Date.now()}` }).eq('id', r.id)
  if (e2) throw e2
  console.log(`${cor.ok}ok${cor.off} ${r.title} ${cor.dim}(${kb} KB no bucket)${cor.off}`)
}

// ---------- entrada ----------
const [cmd, arquivo, extra] = process.argv.slice(2)
try {
  if (cmd === 'validar' && arquivo) await validar(arquivo)
  else if (cmd === 'publicar' && arquivo) await publicar(arquivo)
  else if (cmd === 'hospedar') await hospedar()
  else if (cmd === 'trocar-imagem' && arquivo && extra) await trocarImagem(arquivo, extra)
  else {
    console.log('uso:\n  node scripts/seed-lote.mjs validar  lotes/arquivo.json' +
                '\n  node scripts/seed-lote.mjs publicar lotes/arquivo.json' +
                '\n  node scripts/seed-lote.mjs hospedar' +
                '\n  node scripts/seed-lote.mjs trocar-imagem "Título da receita" <id-pexels>')
    process.exit(1)
  }
} catch (e) {
  console.error(`${cor.erro}erro:${cor.off}`, e.message)
  process.exit(1)
}
