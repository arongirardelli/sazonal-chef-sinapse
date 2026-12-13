import React from 'react'

export type BadgeState = 'earned' | 'current' | 'locked'

interface BadgeLevelIconProps {
  level: number
  size?: number
  className?: string
  state?: BadgeState
  label?: string
  animated?: boolean
}

const LEVEL_GLOWS = [
  'rgba(184, 91, 43, .30)',
  'rgba(184, 91, 43, .30)',
  'rgba(184, 91, 43, .30)',
  'rgba(184, 91, 43, .30)',
  'rgba(206, 116, 42, .34)',
  'rgba(215, 137, 43, .36)',
  'rgba(30, 105, 66, .38)',
  'rgba(30, 105, 66, .40)',
  'rgba(34, 126, 78, .44)',
  'rgba(174, 36, 36, .38)',
  'rgba(190, 39, 39, .42)',
  'rgba(212, 51, 43, .46)',
  'rgba(27, 132, 80, .48)',
  'rgba(30, 154, 91, .54)'
]

const SPRITE_CENTER_X = [180, 460, 739, 1028, 1312, 1597, 1904]
const SPRITE_CROP_Y = [45, 363]
const SPRITE_CROP_WIDTH = 280
const SPRITE_CROP_HEIGHT = 330

export const BadgeLevelIcon: React.FC<BadgeLevelIconProps> = ({
  level,
  size = 80,
  className = '',
  state = 'earned',
  label,
  animated = true
}) => {
  const normalizedLevel = Math.max(1, Math.min(14, Math.round(level)))
  const spriteIndex = normalizedLevel - 1
  const column = spriteIndex % 7
  const row = Math.floor(spriteIndex / 7)
  const isCurrent = state === 'current'
  const isLocked = state === 'locked'

  return (
    <span
      className={`sc-level-badge sc-level-badge-3d ${isCurrent ? 'is-current' : ''} ${isLocked ? 'is-locked' : ''} ${className}`.trim()}
      style={{
        '--badge-size': `${size}px`,
        '--badge-glow': LEVEL_GLOWS[spriteIndex],
        '--badge-sprite-x': `${-((SPRITE_CENTER_X[column] - SPRITE_CROP_WIDTH / 2) / SPRITE_CROP_WIDTH) * size}px`,
        '--badge-sprite-y': `${-(SPRITE_CROP_Y[row] / SPRITE_CROP_HEIGHT) * size}px`
      } as React.CSSProperties}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <span className="sc-level-badge-art" aria-hidden="true">
        <img
          src="/badges/level-badges-3d.webp"
          alt=""
          width={(2100 / SPRITE_CROP_WIDTH) * size}
          loading={isCurrent ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={isCurrent ? 'high' : 'auto'}
          draggable={false}
        />
      </span>
      {isCurrent && animated && <span className="sc-level-badge-shine" />}
      {isLocked && <span className="sc-level-badge-lock" aria-hidden="true">•</span>}
    </span>
  )
}
