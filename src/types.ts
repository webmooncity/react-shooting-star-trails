import type { CSSProperties } from 'react'

export interface ShootingStarElementRef {
  readonly current: HTMLElement | null
}

export interface ShootingStarConfig {
  readonly id?: string
  readonly width: number
  readonly mobileWidth?: number
  readonly delay: string
  readonly mobileDelay?: string
  readonly angleRange?: readonly [number, number]
  readonly mobileAngleRange?: readonly [number, number]
  readonly hideOnMobile?: boolean
}

export interface ShootingStarsTrajectory {
  readonly desktopStartOffset: readonly [number, number]
  readonly mobileStartOffset: readonly [number, number]
  readonly desktopContinuation: number
  readonly mobileContinuation: number
  readonly frameSafetyMargin: number
  readonly continuationViewportRatio: number
  readonly laneInset: number
}

export interface ShootingStarsProps {
  readonly anchorRef: ShootingStarElementRef
  readonly travelEndRef: ShootingStarElementRef
  readonly frameRef?: ShootingStarElementRef
  readonly protectedRefs?: readonly ShootingStarElementRef[]
  readonly stars?: readonly ShootingStarConfig[]
  readonly trajectory?: Partial<ShootingStarsTrajectory>
  readonly duration?: string
  readonly className?: string
  readonly style?: CSSProperties
}
