export const LEVEL_UP_EVENT = 'sazonal:level-up'

export function announceLevelUp(totalPoints: number) {
  window.dispatchEvent(new CustomEvent(LEVEL_UP_EVENT, { detail: { totalPoints } }))
}
