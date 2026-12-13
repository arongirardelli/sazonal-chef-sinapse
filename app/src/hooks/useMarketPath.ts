import { useCallback } from 'react'
import { useLocation } from 'react-router-dom'
import { getMarketPathPrefix } from '@/config/subscription'

/** Resolve links internos diretamente para a frente comercial atual. */
export const useMarketPath = () => {
  const { pathname } = useLocation()
  const marketPathPrefix = getMarketPathPrefix(pathname)

  return useCallback((path: string): string => {
    if (!path.startsWith('/') || path.startsWith('//')) return path

    const alreadySpanish = /^\/es(?:\/|$)/i.test(path)
    if (marketPathPrefix === '/es') {
      return alreadySpanish ? path : `/es${path}`
    }

    return alreadySpanish ? (path.replace(/^\/es(?=\/|$)/i, '') || '/') : path
  }, [marketPathPrefix])
}
