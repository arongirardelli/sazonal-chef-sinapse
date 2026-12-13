import React, { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PlayCircle, Instagram } from 'lucide-react'
import type { Recipe } from '@/types/supabase'
import { resizedImageUrl } from '@/lib/recipeImage'

/**
 * Vídeo do preparo (Reel da autora da coleção), ao lado do modo de preparo.
 * Começa com preload="none" (o vídeo tem alguns MB e o modal precisa abrir
 * instantâneo no 4G). Quando o player chega perto da área visível, passa a
 * preload="metadata": o navegador baixa só o cabeçalho e o primeiro trecho
 * (os MP4 são faststart), e o play começa sem espera.
 */
export const RecipeVideo: React.FC<{ recipe: Recipe }> = ({ recipe }) => {
  const { t } = useTranslation()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [nearViewport, setNearViewport] = useState(false)
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  const preloadMode = connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? '') ? 'metadata' : 'auto'

  useEffect(() => {
    const el = videoRef.current
    if (!el || nearViewport) return
    if (typeof IntersectionObserver === 'undefined') { setNearViewport(true); return }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setNearViewport(true); io.disconnect() }
    }, { rootMargin: '500px' })
    io.observe(el)
    return () => io.disconnect()
  }, [nearViewport, recipe.video_url])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !nearViewport) return
    // Alguns navegadores não iniciam o buffer só com a troca da prop preload.
    video.preload = preloadMode
    video.load()
  }, [nearViewport, preloadMode, recipe.video_url])

  if (!recipe.video_url) return null
  const autora = recipe.collection?.name

  return (
    <figure className="sc-recipe-video">
      <figcaption>
        <PlayCircle size={16} />
        <span>
          <strong>{t('recipePage.videoTitle')}</strong>
          {autora && <small>{t('recipePage.videoBy', { name: autora })}</small>}
        </span>
      </figcaption>
      <video
        ref={videoRef}
        src={recipe.video_url}
        poster={resizedImageUrl(recipe.video_poster_url, 540) || undefined}
        controls
        playsInline
        preload={nearViewport ? preloadMode : 'none'}
        aria-label={t('recipePage.videoAria', { title: recipe.title })}
      />
      {recipe.source_video_url && (
        <a href={recipe.source_video_url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
          <Instagram size={14} /> {t('recipePage.videoSource')}
        </a>
      )}
    </figure>
  )
}
