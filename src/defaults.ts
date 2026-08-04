import type {
  ShootingStarConfig,
  ShootingStarsTrajectory,
} from './types.js'

const angleRange = Object.freeze([57, 66] as const)

export const DEFAULT_SHOOTING_STARS: readonly ShootingStarConfig[] =
  Object.freeze([
    Object.freeze({
      id: 'primary',
      width: 410,
      mobileWidth: 300,
      delay: '-1.5s',
      angleRange,
    }),
    Object.freeze({
      id: 'secondary',
      width: 270,
      mobileWidth: 215,
      delay: '-8.5s',
      mobileDelay: '-12s',
      angleRange: Object.freeze([64, 70] as const),
    }),
    Object.freeze({
      id: 'tertiary',
      width: 220,
      delay: '-15.5s',
      angleRange,
      hideOnMobile: true,
    }),
  ])

export const DEFAULT_SHOOTING_STARS_TRAJECTORY: ShootingStarsTrajectory =
  Object.freeze({
    desktopStartOffset: Object.freeze([300, 160] as const),
    mobileStartOffset: Object.freeze([190, 100] as const),
    desktopContinuation: 220,
    mobileContinuation: 170,
    frameSafetyMargin: 56,
    continuationViewportRatio: 0.24,
    laneInset: 0.25,
  })

export const DEFAULT_ANGLE_RANGE = angleRange
