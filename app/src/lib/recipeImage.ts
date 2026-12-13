/**
 * URLs de imagem redimensionadas pelo Supabase Storage (Image Transformations).
 *
 * As capas no bucket têm o tamanho original (em média 160 KB, algumas com
 * vários MB). O endpoint /render/image entrega a largura pedida, em WebP
 * quando o navegador aceita, e o card cai de ~60 KB para ~16 KB. URL que não
 * é do nosso Storage (legado) volta intacta.
 */

const OBJECT_PATH = '/storage/v1/object/public/'
const RENDER_PATH = '/storage/v1/render/image/public/'

/** Larguras padronizadas: poucas variantes = mais acerto no cache do CDN. */
export const CARD_WIDTHS = [360, 540, 720] as const
export const HERO_WIDTHS = [640, 960, 1280] as const
export const THUMB_WIDTHS = [240, 360, 480] as const

export function resizedImageUrl(url: string | null | undefined, width: number, quality = 72): string | undefined {
  if (!url) return undefined
  if (!url.includes(OBJECT_PATH)) return url
  const [base, query = ''] = url.split('?')
  const params = new URLSearchParams(query)
  params.set('width', String(width))
  params.set('quality', String(quality))
  // Sem isto o Supabase usa resize=cover: só com a largura, ele mantém a altura
  // original e CORTA uma faixa do centro (1600x800 com width=540 vira 540x800),
  // e o card mostra a foto com zoom. contain reduz a imagem inteira.
  params.set('resize', 'contain')
  return `${base.replace(OBJECT_PATH, RENDER_PATH)}?${params.toString()}`
}

export function resizedSrcSet(url: string | null | undefined, widths: readonly number[], quality?: number): string | undefined {
  if (!url || !url.includes(OBJECT_PATH)) return undefined
  return widths.map((w) => `${resizedImageUrl(url, w, quality)} ${w}w`).join(', ')
}

/** Props prontas para <img> de card (grade de ~280–400 px de largura). */
export function cardImageProps(url: string | null | undefined) {
  return {
    src: resizedImageUrl(url, 540),
    srcSet: resizedSrcSet(url, CARD_WIDTHS),
    sizes: '(max-width: 640px) 92vw, 400px',
  }
}

/**
 * Miniaturas de coleção/avatar. As capas são paisagem (2:1) e a miniatura é
 * retrato com object-fit: cover, então a largura necessária é ~2x a altura da
 * caixa: `sizes` deve ser essa largura efetiva, não a largura da caixa.
 */
export function thumbnailImageProps(url: string | null | undefined, sizes = '160px') {
  return {
    src: resizedImageUrl(url, 360, 70),
    srcSet: resizedSrcSet(url, THUMB_WIDTHS, 70),
    sizes,
  }
}

/** Imagem editorial da coleção: grande o bastante para o hero, sem baixar o original. */
export function collectionCoverImageProps(url: string | null | undefined) {
  return {
    src: resizedImageUrl(url, 960, 78),
    srcSet: resizedSrcSet(url, HERO_WIDTHS, 78),
    sizes: '(max-width: 720px) 100vw, 440px',
  }
}

/**
 * Largura da capa grande para esta tela. É escolhida em JS (e não por srcset)
 * para que o pré-carregamento no toque do card baixe exatamente a mesma URL
 * que o modal vai pedir.
 */
function heroWidth(): number {
  if (typeof window === 'undefined') return 960
  const need = Math.min(window.innerWidth, 800) * Math.min(window.devicePixelRatio || 1, 2.5)
  return HERO_WIDTHS.find((w) => w >= need) ?? HERO_WIDTHS[HERO_WIDTHS.length - 1]
}

/** URL da capa grande do modal e da página da receita. */
export function heroImageUrl(url: string | null | undefined): string | undefined {
  return resizedImageUrl(url, heroWidth(), 75)
}

/** Esquenta a imagem no cache do navegador (usado antes de abrir a receita). */
export function preloadImage(url: string | undefined, srcSet?: string, sizes?: string) {
  if (!url || typeof Image === 'undefined') return
  const img = new Image()
  img.decoding = 'async'
  // Com srcset/sizes iguais aos do <img> final, o navegador escolhe a mesma
  // variante e o pré-carregamento é aproveitado.
  if (srcSet) img.srcset = srcSet
  if (sizes) img.sizes = sizes
  img.src = url
}
