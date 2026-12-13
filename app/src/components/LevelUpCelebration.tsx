import React, { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BadgeLevelIcon } from '@/components/BadgeLevelIcon'
import { gamificationLevels, getLevelNumber } from '@/services/gamificationService'
import { LEVEL_UP_EVENT } from '@/lib/levelUpCelebration'

type LevelUpDetail = { totalPoints: number }

export const LevelUpCelebration: React.FC = () => {
  const { t } = useTranslation()
  const [totalPoints, setTotalPoints] = useState<number | null>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const handleLevelUp = (event: Event) => {
      const detail = (event as CustomEvent<LevelUpDetail>).detail
      if (typeof detail?.totalPoints === 'number') setTotalPoints(detail.totalPoints)
    }

    window.addEventListener(LEVEL_UP_EVENT, handleLevelUp)
    return () => window.removeEventListener(LEVEL_UP_EVENT, handleLevelUp)
  }, [])

  useEffect(() => {
    if (totalPoints === null) return
    closeButtonRef.current?.focus()
    const timer = window.setTimeout(() => setTotalPoints(null), 6500)
    return () => window.clearTimeout(timer)
  }, [totalPoints])

  useEffect(() => {
    if (totalPoints === null) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setTotalPoints(null)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [totalPoints])

  if (totalPoints === null) return null

  const levelNumber = getLevelNumber(totalPoints)
  const level = gamificationLevels[levelNumber - 1]
  const levelName = t(`gamification.levels.${level.translationKey}`)

  return (
    <div className="sc-level-up-backdrop" role="presentation" onMouseDown={() => setTotalPoints(null)}>
      <section
        className="sc-level-up-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="level-up-title"
        aria-describedby="level-up-description"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="sc-level-up-rays" aria-hidden="true" />
        <span className="sc-level-up-kicker">{t('gamification.levelUpKicker')}</span>
        <div className="sc-level-up-badge-wrap">
          <BadgeLevelIcon
            level={levelNumber}
            size={170}
            state="current"
            label={t('gamification.badgeAria', { level: levelNumber, name: levelName })}
          />
        </div>
        <span className="sc-level-up-number">{t('profile.levelLabel', { level: levelNumber })}</span>
        <h2 id="level-up-title" className="sc-display">{levelName}</h2>
        <p id="level-up-description">{t('gamification.levelUpDescription')}</p>
        <button ref={closeButtonRef} type="button" onClick={() => setTotalPoints(null)}>
          {t('gamification.levelUpContinue')}
        </button>
      </section>
    </div>
  )
}
