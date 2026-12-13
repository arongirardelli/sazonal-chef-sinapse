#!/usr/bin/env node
/** Auditoria somente leitura do padrão editorial de todo o acervo. */
import { createClient } from '@supabase/supabase-js'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { validarEstiloReceita } from './lib/validarEstiloReceita.mjs'

const ENV_FILE = '.env.scripts'
if (!existsSync(ENV_FILE)) throw new Error(`Falta ${ENV_FILE} com as credenciais do Supabase.`)
for (const line of readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) {
  const i = line.indexOf('=')
  if (i > 0 && !line.trimStart().startsWith('#')) {
    process.env[line.slice(0, i).trim()] ||= line.slice(i + 1).trim()
  }
}

const db = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
})

async function all(table, columns) {
  const rows = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select(columns).range(from, from + 999)
    if (error) throw error
    rows.push(...data)
    if (data.length < 1000) return rows
  }
}

const recipes = await all('recipes', 'id,title,description,instructions,tips,collection_id')
const translations = await all('recipe_translations', 'recipe_id,locale,title,description,instructions,tips')
const collections = await all('recipe_collections', 'id,slug')
const camilaId = collections.find((row) => row.slug === 'maria-camila')?.id
const camilaDb = recipes.filter((row) => row.collection_id === camilaId)
const camilaSourceDir = 'lotes/maria-camila'
const sourceFiles = existsSync(camilaSourceDir)
  ? readdirSync(camilaSourceDir).filter((file) => /^\d{2}-(?:validacao|lote)\.json$/.test(file))
  : []
const camilaSource = sourceFiles.flatMap((file) =>
  JSON.parse(readFileSync(join(camilaSourceDir, file), 'utf8')))
const sourceByTitle = new Map(camilaSource.map((row) => [row.title, row]))
const dbByTitle = new Map(camilaDb.map((row) => [row.title, row]))
const contentFields = ['description', 'instructions', 'tips']

const problems = {
  camilaMissingInDatabase: camilaSource.filter((row) => !dbByTitle.has(row.title)),
  camilaContentMismatches: camilaSource.length ? camilaDb.filter((row) => {
    const source = sourceByTitle.get(row.title)
    return !source || contentFields.some((field) => JSON.stringify(source[field]) !== JSON.stringify(row[field]))
  }) : [],
  duplicateTitles: [...recipes.reduce((map, row) => {
    map.set(row.title, (map.get(row.title) || 0) + 1)
    return map
  }, new Map()).entries()].filter(([, count]) => count > 1),
  baseEditorialErrors: recipes.flatMap((row) =>
    validarEstiloReceita(row).map((error) => `${row.title}: ${error}`)),
  translationEditorialErrors: translations.flatMap((row) =>
    validarEstiloReceita(row).map((error) => `${row.title}: ${error}`)),
  shortDescriptions: recipes.filter((row) => String(row.description || '').trim().length < 50),
  recipesWithFewerThanTwoTips: recipes.filter((row) => (row.tips || []).length < 2),
}
const counts = Object.fromEntries(Object.entries(problems).map(([key, rows]) => [key, rows.length]))

console.log(JSON.stringify({
  recipes: recipes.length,
  translations: translations.length,
  camilaDatabase: camilaDb.length,
  camilaSource: camilaSource.length,
  camilaSourceAudited: camilaSource.length > 0,
  ...counts,
}, null, 2))

if (Object.values(counts).some(Boolean)) {
  console.error(JSON.stringify(problems, null, 2))
  process.exitCode = 1
}
