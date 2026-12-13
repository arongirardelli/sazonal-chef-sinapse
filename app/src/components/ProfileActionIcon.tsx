import React from 'react'

export type ProfileActionIconName =
  | 'notifications'
  | 'settings'
  | 'privacy'
  | 'help'
  | 'subscription'
  | 'signOut'

interface ProfileActionIconProps {
  name: ProfileActionIconName
  size?: number
  className?: string
}

const SPRITE_WIDTH = 1536
const SPRITE_CROP = 458

const ICON_CENTER: Record<ProfileActionIconName, [number, number]> = {
  notifications: [271, 257],
  settings: [774, 258],
  privacy: [1275, 258],
  help: [270, 741],
  subscription: [772, 739],
  signOut: [1276, 739]
}

export const ProfileActionIcon: React.FC<ProfileActionIconProps> = ({
  name,
  size = 52,
  className = ''
}) => {
  const [centerX, centerY] = ICON_CENTER[name]
  const atlasScale = SPRITE_WIDTH / SPRITE_CROP
  const atlasLeft = 0.5 - centerX / SPRITE_CROP
  const atlasTop = 0.5 - centerY / SPRITE_CROP

  return (
    <span
      className={`sc-profile-action-icon ${className}`.trim()}
      style={{
        '--profile-action-icon-size': `${size}px`,
        '--profile-action-atlas-scale': atlasScale,
        '--profile-action-atlas-left': atlasLeft,
        '--profile-action-atlas-top': atlasTop
      } as React.CSSProperties}
      aria-hidden="true"
    >
      <span className="sc-profile-action-icon-art">
        <img
          src="/profile/profile-action-icons.webp"
          alt=""
          loading="eager"
          decoding="async"
          draggable={false}
        />
      </span>
    </span>
  )
}
