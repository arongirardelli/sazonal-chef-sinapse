import React from 'react'
import { useTranslation } from 'react-i18next'
import { BadgeLevelIcon } from '@/components/BadgeLevelIcon'
import { gamificationLevels, getLevelNumber } from '@/services/gamificationService'

interface LevelCollectionProps {
  totalPoints?: number
}

export const LevelCollection: React.FC<LevelCollectionProps> = ({ totalPoints = 0 }) => {
  const { t, i18n } = useTranslation()
  const currentLevel = getLevelNumber(totalPoints)

  return (
    <section className="sc-level-collection sc-panel" aria-labelledby="level-collection-title">
      <div className="sc-level-collection-heading">
        <div>
          <span className="sc-level-collection-kicker">{t('gamification.collectionKicker')}</span>
          <h2 id="level-collection-title" className="sc-display">{t('gamification.collectionTitle')}</h2>
        </div>
        <span className="sc-level-collection-count">
          {t('gamification.collectionCount', { current: currentLevel, total: gamificationLevels.length })}
        </span>
      </div>

      <p className="sc-level-collection-intro">{t('gamification.collectionSubtitle')}</p>

      <div className="sc-level-collection-track" role="list" aria-label={t('gamification.collectionTitle')}>
        {gamificationLevels.map((level, index) => {
          const levelNumber = index + 1
          const state = levelNumber < currentLevel ? 'earned' : levelNumber === currentLevel ? 'current' : 'locked'
          const levelName = t(`gamification.levels.${level.translationKey}`)

          return (
            <div
              className={`sc-level-collection-item is-${state}`}
              key={level.translationKey}
              role="listitem"
              aria-label={t(`gamification.${state}LevelAria`, { level: levelNumber, name: levelName })}
            >
              <BadgeLevelIcon level={levelNumber} size={76} state={state} />
              <span className="sc-level-collection-number">{t('profile.levelLabel', { level: levelNumber })}</span>
              <strong>{levelName}</strong>
              <small>
                {state === 'locked'
                  ? t('gamification.unlockAt', { points: level.minPoints.toLocaleString(i18n.language) })
                  : state === 'current'
                    ? t('gamification.currentLevel')
                    : t('gamification.earnedLevel')}
              </small>
            </div>
          )
        })}
      </div>
    </section>
  )
}
