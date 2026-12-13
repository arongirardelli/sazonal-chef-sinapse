import React from 'react'
import { Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { BadgeLevelIcon } from '@/components/BadgeLevelIcon'
import { CulinaryMedallionIcon, type CulinaryMedallionIconName } from '@/components/CulinaryMedallionIcon'
import { gamificationLevels, getLevelNumber } from '@/services/gamificationService'

interface Props {
  totalPoints?: number
  recipesViewed?: number
  recipesSavedCount?: number
  cookingDays?: number
}

const getLevelInfo = (points: number) => {
  const currentLevelNumber = getLevelNumber(points)
  const currentLevel = gamificationLevels[currentLevelNumber - 1]
  const nextLevel = gamificationLevels[currentLevelNumber]

  if (!nextLevel) {
    return {
      currentLevelNumber,
      currentLevelKey: currentLevel.translationKey,
      nextLevelKey: null,
      progressPercentage: 100,
      pointsRemaining: 0
    }
  }

  const pointsInCurrentLevel = points - currentLevel.minPoints
  const pointsNeededForNextLevel = nextLevel.minPoints - currentLevel.minPoints

  return {
    currentLevelNumber,
    currentLevelKey: currentLevel.translationKey,
    nextLevelKey: nextLevel.translationKey,
    progressPercentage: Math.min(100, (pointsInCurrentLevel / pointsNeededForNextLevel) * 100),
    pointsRemaining: Math.max(0, nextLevel.minPoints - points)
  }
}

export const GamificationCard: React.FC<Props> = ({
  totalPoints = 0,
  recipesViewed = 0,
  recipesSavedCount = 0,
  cookingDays = 0
}) => {
  const { t, i18n } = useTranslation()
  const {
    currentLevelNumber,
    currentLevelKey,
    nextLevelKey,
    progressPercentage,
    pointsRemaining
  } = getLevelInfo(totalPoints)
  const currentLevelName = t(`gamification.levels.${currentLevelKey}`)
  const nextLevelName = nextLevelKey ? t(`gamification.levels.${nextLevelKey}`) : t('gamification.maximumLevel')

  const stats = [
    { icon: 'recipesViewed' as CulinaryMedallionIconName, label: t('gamification.recipesViewed'), value: recipesViewed },
    { icon: 'favorites' as CulinaryMedallionIconName, label: t('gamification.favoriteRecipes'), value: recipesSavedCount },
    { icon: 'cookingDays' as CulinaryMedallionIconName, label: t('gamification.cookingDays'), value: cookingDays }
  ]

  return (
    <section className="sc-gamification-card sc-panel" aria-labelledby="gamification-current-level">
      <div className="sc-gamification-hero">
        <BadgeLevelIcon
          level={currentLevelNumber}
          size={98}
          state="current"
          label={t('gamification.badgeAria', { level: currentLevelNumber, name: currentLevelName })}
        />
        <div className="sc-gamification-copy">
          <span className="sc-gamification-kicker">
            <Sparkles size={14} aria-hidden="true" /> {t('gamification.yourCurrentRank')}
          </span>
          <h2 id="gamification-current-level" className="sc-display">{currentLevelName}</h2>
          <div className="sc-gamification-points">
            <strong>{totalPoints.toLocaleString(i18n.language)}</strong>
            <span>{t('gamification.pointsLabel')}</span>
          </div>
        </div>
      </div>

      <div className="sc-gamification-progress">
        <div className="sc-gamification-progress-copy">
          <span>{t('gamification.progressTo', { level: nextLevelName })}</span>
          <strong>
            {!nextLevelKey
              ? t('gamification.maximumReached')
              : t('gamification.pointsRemaining', { count: pointsRemaining })}
          </strong>
        </div>
        <div
          className="sc-gamification-progress-track"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progressPercentage)}
          aria-label={t('gamification.progressAria', { level: nextLevelName, progress: Math.round(progressPercentage) })}
        >
          <div style={{ width: `${progressPercentage}%` }} />
        </div>
        {nextLevelKey && <small>{t('gamification.howToEarn')}</small>}
      </div>

      <div className="sc-gamification-stats">
        {stats.map(({ icon, label, value }) => (
          <div key={label}>
            <CulinaryMedallionIcon name={icon} size={42} />
            <strong>{value}</strong>
            <small>{label}</small>
          </div>
        ))}
      </div>
    </section>
  )
}
