export interface ShootingStarSeed {
  readonly angle: number
  readonly lane: number
  readonly vertical: number
}

export interface RectBounds {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
  readonly width: number
  readonly height: number
}

export interface ShootingStarPlacementInput {
  readonly fieldBounds: RectBounds
  readonly anchorBounds: RectBounds
  readonly travelEndBounds: RectBounds
  readonly starWidth: number
  readonly visibleIndex: number
  readonly visibleCount: number
  readonly seed: ShootingStarSeed
  readonly angleRange: readonly [number, number]
  readonly startOffset: readonly [number, number]
  readonly minimumContinuation: number
  readonly frameBottom?: number
  readonly frameSafetyMargin: number
  readonly continuationFieldRatio: number
  readonly laneInset: number
}

export interface ShootingStarPlacement {
  readonly left: number
  readonly top: number
  readonly angle: number
  readonly distance: number
}

const clamp = (value: number, minimum: number, maximum: number) =>
  Math.min(maximum, Math.max(minimum, value))

const finiteOr = (value: number, fallback: number) =>
  Number.isFinite(value) ? value : fallback

const interpolate = (start: number, end: number, progress: number) =>
  start + (end - start) * clamp(finiteOr(progress, 0.5), 0, 1)

export const createShootingStarSeed = (
  random: () => number = Math.random,
): ShootingStarSeed => ({
  angle: clamp(finiteOr(random(), 0.5), 0, 1),
  lane: clamp(finiteOr(random(), 0.5), 0, 1),
  vertical: clamp(finiteOr(random(), 0.5), 0, 1),
})

export function calculateShootingStarPlacement({
  fieldBounds,
  anchorBounds,
  travelEndBounds,
  starWidth,
  visibleIndex,
  visibleCount,
  seed,
  angleRange,
  startOffset,
  minimumContinuation,
  frameBottom,
  frameSafetyMargin,
  continuationFieldRatio,
  laneInset,
}: ShootingStarPlacementInput): ShootingStarPlacement {
  const safeVisibleCount = Math.max(1, Math.floor(visibleCount))
  const safeVisibleIndex = clamp(
    Math.floor(visibleIndex),
    0,
    safeVisibleCount - 1,
  )
  const rawMinimumAngle = Math.min(...angleRange)
  const rawMaximumAngle = Math.max(...angleRange)
  const minimumAngle = clamp(finiteOr(rawMinimumAngle, 57), 1, 89)
  const maximumAngle = clamp(
    finiteOr(rawMaximumAngle, 66),
    minimumAngle,
    89,
  )
  const angle = interpolate(minimumAngle, maximumAngle, seed.angle)
  const angleInRadians = (angle * Math.PI) / 180
  const laneWidth = Math.max(0, anchorBounds.width) / safeVisibleCount
  const laneStart =
    anchorBounds.left + laneWidth * safeVisibleIndex
  const safeLaneInset = clamp(finiteOr(laneInset, 0.25), 0, 0.45)
  const crossingHeadX = interpolate(
    laneStart + laneWidth * safeLaneInset,
    laneStart + laneWidth * (1 - safeLaneInset),
    seed.lane,
  )
  const anchorTop = anchorBounds.top - fieldBounds.top
  const firstOffset = Math.max(0, finiteOr(startOffset[0], 0))
  const secondOffset = Math.max(0, finiteOr(startOffset[1], 0))
  const farOffset = Math.max(firstOffset, secondOffset)
  const nearOffset = Math.min(firstOffset, secondOffset)
  const minimumTop = Math.max(0, anchorTop - farOffset)
  const maximumTop = Math.max(minimumTop, anchorTop - nearOffset)
  const top = interpolate(minimumTop, maximumTop, seed.vertical)
  const horizontalDistanceToAnchor =
    (anchorTop - top) / Math.max(0.1, Math.tan(angleInRadians))
  const startingHeadX = crossingHeadX - horizontalDistanceToAnchor
  const left =
    startingHeadX -
    fieldBounds.left -
    Math.max(0, finiteOr(starWidth, 0))
  const continuationDistance = Math.max(
    0,
    finiteOr(minimumContinuation, 0),
    Math.max(0, fieldBounds.height) *
      Math.max(0, finiteOr(continuationFieldRatio, 0)),
  )
  const requestedDistanceY =
    travelEndBounds.bottom -
    fieldBounds.top -
    top +
    continuationDistance
  const availableDistanceY = Math.max(0, fieldBounds.height - top - 4)
  const safeFrameSafetyMargin = Math.max(
    0,
    finiteOr(frameSafetyMargin, 0),
  )
  const safeFrameBottom =
    typeof frameBottom === 'number' && Number.isFinite(frameBottom)
      ? frameBottom
      : undefined
  const frameLimitedDistanceY = safeFrameBottom !== undefined
    ? Math.max(
        0,
        safeFrameBottom -
          fieldBounds.top -
          top -
          safeFrameSafetyMargin,
      )
    : availableDistanceY
  const maximumDistanceY = Math.min(
    availableDistanceY,
    frameLimitedDistanceY,
  )
  const distanceY = clamp(
    finiteOr(requestedDistanceY, 0),
    0,
    maximumDistanceY,
  )
  const distance =
    distanceY / Math.max(0.1, Math.sin(angleInRadians))

  return {
    left: finiteOr(left, 0),
    top: finiteOr(top, 0),
    angle: finiteOr(angle, 62),
    distance: finiteOr(distance, 0),
  }
}
