import { lazy, type ComponentType } from 'react'

/**
 * Página carregada sob demanda (code splitting por rota) com pré-carregamento.
 *
 * Cada página vira um chunk JS próprio, então o primeiro acesso baixa só o
 * que a tela atual precisa. Para a troca de aba continuar instantânea, os
 * chunks das páginas principais são baixados em segundo plano logo depois
 * que o app fica ocioso (`prefetchPages`).
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyComponent = ComponentType<any>

const loaders: Array<() => Promise<unknown>> = []
const keyedLoaders = new Map<string, () => Promise<unknown>>()

export function lazyPage<M extends Record<string, unknown>>(
  load: () => Promise<M>,
  exportName: keyof M = 'default',
  { prefetch = true, key }: { prefetch?: boolean; key?: string } = {},
) {
  let promise: Promise<M> | undefined
  const loadOnce = () => (promise ??= load().catch((err) => {
    promise = undefined // permite nova tentativa (ex.: rede caiu)
    throw err
  }))
  if (prefetch) loaders.push(loadOnce)
  if (key) keyedLoaders.set(key, loadOnce)
  return lazy(() => loadOnce().then((m) => ({ default: m[exportName] as AnyComponent })))
}

/** Antecipa uma rota quando a pessoa demonstra intenção (hover, foco ou toque). */
export function prefetchPage(key: string) {
  const load = keyedLoaders.get(key)
  if (!load) return
  load().catch(() => {})
}

/** Baixa os chunks das páginas principais quando o navegador estiver ocioso. */
export function prefetchPages() {
  // Conexão lenta ou modo de economia de dados: não gasta banda à toa.
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  if (conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType ?? '')) return

  const idle = (cb: () => void) =>
    'requestIdleCallback' in window
      ? (window as Window & { requestIdleCallback: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback(cb, { timeout: 4000 })
      : setTimeout(cb, 1500)

  // Um por vez, para não disputar banda com as consultas da tela atual.
  let i = 0
  const next = () => {
    const load = loaders[i++]
    if (!load) return
    load().catch(() => {}).finally(() => idle(next))
  }
  idle(next)
}
