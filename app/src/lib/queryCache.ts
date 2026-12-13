import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Cache de consultas com stale-while-revalidate.
 *
 * A tela abre na hora com o último dado conhecido (memória, ou localStorage
 * quando `persist`), e a consulta roda em segundo plano para atualizar. Duas
 * telas pedindo a mesma chave ao mesmo tempo compartilham uma única
 * requisição. É o que faz Home, coleção e catálogo abrirem sem esqueleto a
 * partir da segunda visita, inclusive depois de fechar o app.
 */

interface Entry<T> {
  data: T
  at: number
}

export interface CacheOptions {
  /** Até quantos ms o dado é considerado fresco (não revalida). Padrão: 60 s. */
  maxAge?: number
  /** Guarda no localStorage, para abrir instantâneo também na próxima sessão. */
  persist?: boolean
}

// Sobe a versão quando o formato do que é guardado mudar.
const STORAGE_PREFIX = 'sc:q:v1:'
const DEFAULT_MAX_AGE = 60_000
const MAX_PERSISTED_ENTRIES = 48

const memory = new Map<string, Entry<unknown>>()
const inflight = new Map<string, Promise<unknown>>()
const listeners = new Map<string, Set<(data: unknown) => void>>()
let cacheGeneration = 0

function readStored<T>(key: string): Entry<T> | undefined {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key)
    return raw ? (JSON.parse(raw) as Entry<T>) : undefined
  } catch {
    return undefined
  }
}

function pruneStored(maxEntries = MAX_PERSISTED_ENTRIES) {
  try {
    const entries = Object.keys(localStorage)
      .filter((key) => key.startsWith(STORAGE_PREFIX))
      .map((key) => {
        try {
          const value = JSON.parse(localStorage.getItem(key) || '') as Partial<Entry<unknown>>
          return { key, at: typeof value.at === 'number' ? value.at : 0 }
        } catch {
          return { key, at: 0 }
        }
      })
      .sort((a, b) => a.at - b.at)

    entries.slice(0, Math.max(0, entries.length - maxEntries)).forEach(({ key }) => localStorage.removeItem(key))
  } catch {
    // localStorage indisponível
  }
}

function writeStored(key: string, entry: Entry<unknown>) {
  const storageKey = STORAGE_PREFIX + key
  try {
    localStorage.setItem(storageKey, JSON.stringify(entry))
    pruneStored()
  } catch {
    // Se a cota encheu, descarta os registros mais antigos e tenta uma vez.
    pruneStored(Math.floor(MAX_PERSISTED_ENTRIES * 0.75))
    try {
      localStorage.setItem(storageKey, JSON.stringify(entry))
    } catch {
      // Modo privado ou payload grande demais: o cache em memória continua.
    }
  }
}

function getEntry<T>(key: string, persist?: boolean): Entry<T> | undefined {
  const hit = memory.get(key) as Entry<T> | undefined
  if (hit || !persist) return hit
  const stored = readStored<T>(key)
  if (stored) memory.set(key, stored)
  return stored
}

/** Último valor conhecido da chave, sem disparar consulta. */
export function peekCache<T>(key: string, persist?: boolean): T | undefined {
  return getEntry<T>(key, persist)?.data
}

/** Grava um valor (ex.: resultado obtido por outro caminho) e avisa quem observa a chave. */
export function setCache<T>(key: string, data: T, persist?: boolean) {
  const entry = { data, at: Date.now() }
  memory.set(key, entry)
  if (persist) writeStored(key, entry)
  listeners.get(key)?.forEach((fn) => fn(data))
}

/**
 * Devolve o valor fresco do cache ou consulta a rede, deduplicando consultas
 * simultâneas da mesma chave. Erro não sobrescreve o que já estava guardado.
 */
export function fetchCached<T>(key: string, fetcher: () => Promise<T>, opts: CacheOptions = {}): Promise<T> {
  const { maxAge = DEFAULT_MAX_AGE, persist } = opts
  const hit = getEntry<T>(key, persist)
  if (hit && Date.now() - hit.at < maxAge) return Promise.resolve(hit.data)
  return revalidate(key, fetcher, persist)
}

/**
 * Como fetchCached, mas devolve na hora mesmo o valor vencido e atualiza em
 * segundo plano (a próxima leitura já pega o novo). Só espera a rede quando
 * não há nada guardado.
 */
export function getStaleWhileRevalidate<T>(key: string, fetcher: () => Promise<T>, opts: CacheOptions = {}): Promise<T> {
  const { maxAge = DEFAULT_MAX_AGE, persist } = opts
  const hit = getEntry<T>(key, persist)
  if (!hit) return revalidate(key, fetcher, persist)
  if (Date.now() - hit.at >= maxAge) revalidate(key, fetcher, persist).catch(() => {})
  return Promise.resolve(hit.data)
}

function revalidate<T>(key: string, fetcher: () => Promise<T>, persist?: boolean): Promise<T> {
  const running = inflight.get(key) as Promise<T> | undefined
  if (running) return running
  const generation = cacheGeneration
  const p = Promise.resolve()
    .then(fetcher)
    .then((data) => {
      // Uma resposta iniciada antes de logout/bloqueio não pode repopular o
      // dispositivo com receitas depois que o acesso já foi revogado.
      if (generation === cacheGeneration) setCache(key, data, persist)
      return data
    })
    .finally(() => {
      if (inflight.get(key) === p) inflight.delete(key)
    })
  inflight.set(key, p)
  return p
}

/** Remove do localStorage tudo o que este cache guardou (ex.: ao sair da conta). */
export function clearPersistedCache() {
  cacheGeneration += 1
  memory.clear()
  inflight.clear()
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith('sc:q:'))
      .forEach((k) => localStorage.removeItem(k))
  } catch {
    // localStorage indisponível
  }
}

/**
 * Apaga somente conteúdo protegido salvo no dispositivo. Deve ser chamado ao
 * sair da conta e sempre que o servidor revogar o acesso à assinatura.
 *
 * Esta função nunca remove registros do Supabase. Configurações, receitas
 * salvas, cardápios e dietas permanecem no banco e voltam a ser acessíveis
 * quando a assinatura for reativada.
 */
export async function clearRestrictedDeviceCache(): Promise<void> {
  clearPersistedCache()

  try {
    const exactKeys = new Set([
      'sazonal-chef-offline-data',
      'current-menu-name',
    ])
    Object.keys(localStorage)
      .filter((key) => exactKeys.has(key) ||
        key.startsWith('shopping-list-checked-items-') ||
        key.startsWith('sazonal_primeiro_cardapio_'))
      .forEach((key) => localStorage.removeItem(key))
  } catch {
    // localStorage indisponível
  }

  try {
    const sessionKeys = [
      'categories-session-cache',
      'navigationState-categories',
      'navigationState-menu',
      'navigationState-saved',
      'isReturningToCategories',
      'persistScroll',
    ]
    sessionKeys.forEach((key) => sessionStorage.removeItem(key))
  } catch {
    // sessionStorage indisponível
  }

  try {
    if ('caches' in window) await caches.delete('sazonal-chef-offline-v1')
  } catch {
    // Cache Storage indisponível
  }
}

/**
 * Hook de leitura com stale-while-revalidate. `key = null` desliga a consulta
 * (ex.: enquanto o usuário ainda não foi identificado).
 */
export function useCachedQuery<T>(
  key: string | null,
  fetcher: () => Promise<T>,
  opts: CacheOptions = {},
): { data: T | undefined; loading: boolean; error: unknown; refresh: () => Promise<T | undefined> } {
  const { maxAge = DEFAULT_MAX_AGE, persist } = opts
  const [data, setData] = useState<T | undefined>(() => (key ? peekCache<T>(key, persist) : undefined))
  const [error, setError] = useState<unknown>(null)
  const [loading, setLoading] = useState(() => key ? peekCache<T>(key, persist) === undefined : false)
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  const refresh = useCallback(async () => {
    if (!key) return undefined
    try {
      const fresh = await revalidate(key, () => fetcherRef.current(), persist)
      setError(null)
      return fresh
    } catch (err) {
      setError(err)
      return undefined
    } finally {
      setLoading(false)
    }
  }, [key, persist])

  useEffect(() => {
    if (!key) return
    const onChange = (next: unknown) => setData(next as T)
    let set = listeners.get(key)
    if (!set) listeners.set(key, (set = new Set()))
    set.add(onChange)

    const hit = getEntry<T>(key, persist)
    setData(hit?.data)
    setLoading(hit === undefined)
    if (!hit || Date.now() - hit.at >= maxAge) void refresh()

    return () => {
      set!.delete(onChange)
      if (set!.size === 0) listeners.delete(key)
    }
  }, [key, persist, maxAge, refresh])

  return { data, loading, error, refresh }
}
