import { describe, expect, it } from 'vitest'
import {
  calculateShootingStarPlacement,
  createShootingStarSeed,
  type RectBounds,
} from '../src/internal/geometry'

const fieldBounds: RectBounds = {
  left: 0,
  top: 0,
  right: 900,
  bottom: 700,
  width: 900,
  height: 700,
}

const anchorBounds: RectBounds = {
  left: 300,
  top: 260,
  right: 660,
  bottom: 332,
  width: 360,
  height: 72,
}

const travelEndBounds: RectBounds = {
  left: 280,
  top: 250,
  right: 700,
  bottom: 410,
  width: 420,
  height: 160,
}

const createPlacement = (
  visibleIndex: number,
  overrides: Partial<
    Parameters<typeof calculateShootingStarPlacement>[0]
  > = {},
) =>
  calculateShootingStarPlacement({
    fieldBounds,
    anchorBounds,
    travelEndBounds,
    starWidth: 180,
    visibleIndex,
    visibleCount: 2,
    seed: {
      angle: 0.5,
      lane: 0.5,
      vertical: 0.5,
    },
    angleRange: [57, 66],
    startOffset: [300, 160],
    minimumContinuation: 220,
    continuationFieldRatio: 0.24,
    frameSafetyMargin: 56,
    laneInset: 0.25,
    ...overrides,
  })

describe('shooting-star geometry', () => {
  it('places visible trails into separate anchor lanes', () => {
    const first = createPlacement(0)
    const second = createPlacement(1)

    expect(second.left).toBeGreaterThan(first.left)
    expect(first.top).toBe(second.top)
    expect(first.angle).toBeCloseTo(61.5)
    expect(first.distance).toBeGreaterThan(0)
  })

  it('normalizes reversed ranges and invalid values to finite output', () => {
    const placement = createPlacement(10, {
      angleRange: [120, Number.NaN],
      startOffset: [-40, Number.NaN],
      minimumContinuation: Number.NaN,
      continuationFieldRatio: Number.POSITIVE_INFINITY,
      laneInset: 8,
    })

    expect(placement.angle).toBeGreaterThanOrEqual(1)
    expect(placement.angle).toBeLessThanOrEqual(89)
    expect(Number.isFinite(placement.left)).toBe(true)
    expect(Number.isFinite(placement.top)).toBe(true)
    expect(Number.isFinite(placement.distance)).toBe(true)
  })

  it('keeps a short-frame path above its safety margin', () => {
    const frameBottom = 500
    const frameSafetyMargin = 56
    const placement = createPlacement(0, {
      frameBottom,
      frameSafetyMargin,
    })
    const endingHeadY =
      fieldBounds.top +
      placement.top +
      placement.distance * Math.sin((placement.angle * Math.PI) / 180)

    expect(endingHeadY).toBeCloseTo(
      frameBottom - frameSafetyMargin,
    )
  })

  it('still uses the field boundary when it is shorter than the frame', () => {
    const shortFieldBounds = {
      ...fieldBounds,
      bottom: 300,
      height: 300,
    }
    const placement = createPlacement(0, {
      fieldBounds: shortFieldBounds,
      frameBottom: 900,
    })
    const endingHeadY =
      shortFieldBounds.top +
      placement.top +
      placement.distance * Math.sin((placement.angle * Math.PI) / 180)

    expect(endingHeadY).toBeCloseTo(shortFieldBounds.bottom - 4)
  })

  it('clamps the path to zero when the safety line is above the star', () => {
    const placement = createPlacement(0, { frameBottom: 40 })

    expect(placement.distance).toBe(0)
  })

  it('supports deterministic seed generation for tests and presets', () => {
    const values = [0.1, 0.4, 0.8]
    const seed = createShootingStarSeed(
      () => values.shift() ?? 0.5,
    )

    expect(seed).toEqual({
      angle: 0.1,
      lane: 0.4,
      vertical: 0.8,
    })
  })
})
