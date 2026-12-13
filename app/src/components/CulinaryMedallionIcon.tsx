import React from 'react'

export type CulinaryMedallionIconName =
  | 'recipesViewed'
  | 'favorites'
  | 'cookingDays'
  | 'pushNotifications'
  | 'seasonalAlerts'
  | 'weeklyRecipes'
  | 'cookingReminder'
  | 'appearance'
  | 'theme'
  | 'textSize'
  | 'language'
  | 'chefProfile'
  | 'security'
  | 'privacyControl'
  | 'dataAccess'
  | 'clearData'
  | 'faq'
  | 'about'
  | 'soul'
  | 'contact'

interface CulinaryMedallionIconProps {
  name: CulinaryMedallionIconName
  size?: number
  className?: string
}

interface AtlasIcon {
  src: string
  atlasWidth: number
  cropSize: number
  centerX: number
  centerY: number
}

const FEATURE_ATLAS = {
  src: '/profile/profile-feature-icons.webp',
  atlasWidth: 1448,
  cropSize: 356
} as const

const SUPPORT_ATLAS = {
  src: '/profile/profile-support-icons.webp',
  atlasWidth: 1536,
  cropSize: 386
} as const

const ICONS: Record<CulinaryMedallionIconName, AtlasIcon> = {
  // Each center is calibrated against the medal's outer gold rim, not the
  // atlas cell. The generated rows and columns are not perfectly uniform.
  recipesViewed: { ...FEATURE_ATLAS, centerX: 195, centerY: 180 },
  favorites: { ...FEATURE_ATLAS, centerX: 544, centerY: 179 },
  cookingDays: { ...FEATURE_ATLAS, centerX: 904, centerY: 178 },
  pushNotifications: { ...FEATURE_ATLAS, centerX: 1261, centerY: 178 },
  seasonalAlerts: { ...FEATURE_ATLAS, centerX: 193, centerY: 528 },
  weeklyRecipes: { ...FEATURE_ATLAS, centerX: 542, centerY: 526 },
  cookingReminder: { ...FEATURE_ATLAS, centerX: 903, centerY: 528 },
  appearance: { ...FEATURE_ATLAS, centerX: 1261, centerY: 528 },
  theme: { ...FEATURE_ATLAS, centerX: 194, centerY: 865 },
  textSize: { ...FEATURE_ATLAS, centerX: 543, centerY: 863 },
  language: { ...FEATURE_ATLAS, centerX: 903, centerY: 864 },
  chefProfile: { ...FEATURE_ATLAS, centerX: 1259, centerY: 862 },
  security: { ...SUPPORT_ATLAS, centerX: 232, centerY: 240 },
  privacyControl: { ...SUPPORT_ATLAS, centerX: 592, centerY: 239 },
  dataAccess: { ...SUPPORT_ATLAS, centerX: 951, centerY: 238 },
  clearData: { ...SUPPORT_ATLAS, centerX: 1305, centerY: 239 },
  faq: { ...SUPPORT_ATLAS, centerX: 232, centerY: 706 },
  about: { ...SUPPORT_ATLAS, centerX: 591, centerY: 700 },
  soul: { ...SUPPORT_ATLAS, centerX: 947, centerY: 701 },
  contact: { ...SUPPORT_ATLAS, centerX: 1304, centerY: 706 }
}

export const CulinaryMedallionIcon: React.FC<CulinaryMedallionIconProps> = ({
  name,
  size = 48,
  className = ''
}) => {
  const icon = ICONS[name]
  const atlasScale = icon.atlasWidth / icon.cropSize
  const atlasLeft = 0.5 - icon.centerX / icon.cropSize
  const atlasTop = 0.5 - icon.centerY / icon.cropSize

  return (
    <span
      className={`sc-culinary-medallion ${className}`.trim()}
      style={{
        '--culinary-medallion-size': `${size}px`,
        '--culinary-atlas-scale': atlasScale,
        '--culinary-atlas-left': atlasLeft,
        '--culinary-atlas-top': atlasTop
      } as React.CSSProperties}
      aria-hidden="true"
    >
      <span className="sc-culinary-medallion-art">
        <img
          src={icon.src}
          alt=""
          loading="eager"
          decoding="async"
          draggable={false}
        />
      </span>
    </span>
  )
}
