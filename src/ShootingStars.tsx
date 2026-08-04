'use client'

import {
  type AnimationEvent,
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react'
import {
  DEFAULT_ANGLE_RANGE,
  DEFAULT_SHOOTING_STARS,
  DEFAULT_SHOOTING_STARS_TRAJECTORY,
} from './defaults.js'
import {
  clearContentMask,
  getTextBounds,
  updateContentMask,
  type ContentMaskCache,
} from './internal/contentMask.js'
import {
  calculateShootingStarPlacement,
  createShootingStarSeed,
  type ShootingStarSeed,
} from './internal/geometry.js'
import type {
  ShootingStarElementRef,
  ShootingStarsProps,
} from './types.js'

const MOBILE_MEDIA_QUERY = '(max-width: 640px)'
const COARSE_POINTER_QUERY = '(hover: none) and (pointer: coarse)'
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const TRAVEL_ANIMATION_NAME = 'rst-shooting-star-travel'

type ShootingStarStyle = CSSProperties & {
  '--rst-star-width': string
  '--rst-star-mobile-width': string
  '--rst-star-delay': string
  '--rst-star-mobile-delay': string
}

type ShootingStarsStyle = CSSProperties & {
  '--rst-duration': string
}

const EMPTY_PROTECTED_REFS: readonly ShootingStarElementRef[] =
  Object.freeze([])

const mediaMatches = (query: string) =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia(query).matches

const addMediaQueryListener = (
  mediaQuery: MediaQueryList | null,
  listener: () => void,
) => {
  if (!mediaQuery) return () => undefined

  if (typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', listener)
    return () => mediaQuery.removeEventListener('change', listener)
  }

  mediaQuery.addListener(listener)
  return () => mediaQuery.removeListener(listener)
}

export function ShootingStars({
  anchorRef,
  travelEndRef,
  frameRef,
  protectedRefs = EMPTY_PROTECTED_REFS,
  stars = DEFAULT_SHOOTING_STARS,
  trajectory,
  duration = '21s',
  className,
  style,
}: ShootingStarsProps) {
  const fieldRef = useRef<HTMLDivElement>(null)
  const maskCacheRef = useRef<ContentMaskCache>({
    maskCanvas: null,
    metricsCanvas: null,
  })
  const seedsRef = useRef(new Map<HTMLElement, ShootingStarSeed>())
  const refreshSceneRef = useRef<(() => void) | null>(null)

  const resolvedTrajectory = useMemo(
    () => ({
      desktopStartOffset:
        trajectory?.desktopStartOffset ??
        DEFAULT_SHOOTING_STARS_TRAJECTORY.desktopStartOffset,
      mobileStartOffset:
        trajectory?.mobileStartOffset ??
        DEFAULT_SHOOTING_STARS_TRAJECTORY.mobileStartOffset,
      desktopContinuation:
        trajectory?.desktopContinuation ??
        DEFAULT_SHOOTING_STARS_TRAJECTORY.desktopContinuation,
      mobileContinuation:
        trajectory?.mobileContinuation ??
        DEFAULT_SHOOTING_STARS_TRAJECTORY.mobileContinuation,
      frameSafetyMargin:
        trajectory?.frameSafetyMargin ??
        DEFAULT_SHOOTING_STARS_TRAJECTORY.frameSafetyMargin,
      continuationViewportRatio:
        trajectory?.continuationViewportRatio ??
        DEFAULT_SHOOTING_STARS_TRAJECTORY.continuationViewportRatio,
      laneInset:
        trajectory?.laneInset ??
        DEFAULT_SHOOTING_STARS_TRAJECTORY.laneInset,
    }),
    [trajectory],
  )

  const positionStar = useCallback(
    (star: HTMLElement, starIndex: number, refreshSeed = false) => {
      const field = fieldRef.current
      const anchor = anchorRef.current
      const travelEnd = travelEndRef.current
      const config = stars[starIndex]

      if (!field || !anchor || !travelEnd || !config) return false

      const visibleStars = Array.from(
        field.querySelectorAll<HTMLElement>('[data-rst-star]'),
      ).filter(
        (candidate) => window.getComputedStyle(candidate).display !== 'none',
      )
      const visibleIndex = visibleStars.indexOf(star)

      if (visibleIndex < 0 || visibleStars.length === 0) return false

      let seed = seedsRef.current.get(star)

      if (!seed || refreshSeed) {
        seed = createShootingStarSeed()
        seedsRef.current.set(star, seed)
      }

      const isMobile = mediaMatches(MOBILE_MEDIA_QUERY)
      const angleRange =
        (isMobile ? config.mobileAngleRange : undefined) ??
        config.angleRange ??
        DEFAULT_ANGLE_RANGE
      const startOffset = isMobile
        ? resolvedTrajectory.mobileStartOffset
        : resolvedTrajectory.desktopStartOffset
      const minimumContinuation = isMobile
        ? resolvedTrajectory.mobileContinuation
        : resolvedTrajectory.desktopContinuation
      const placement = calculateShootingStarPlacement({
        fieldBounds: field.getBoundingClientRect(),
        anchorBounds: getTextBounds(anchor),
        travelEndBounds: travelEnd.getBoundingClientRect(),
        frameBottom: frameRef?.current?.getBoundingClientRect().bottom,
        frameSafetyMargin: resolvedTrajectory.frameSafetyMargin,
        starWidth: star.offsetWidth,
        visibleIndex,
        visibleCount: visibleStars.length,
        seed,
        angleRange,
        startOffset,
        minimumContinuation,
        continuationFieldRatio:
          resolvedTrajectory.continuationViewportRatio,
        laneInset: resolvedTrajectory.laneInset,
      })

      star.style.setProperty(
        '--rst-star-left',
        `${placement.left.toFixed(2)}px`,
      )
      star.style.setProperty(
        '--rst-star-top',
        `${placement.top.toFixed(2)}px`,
      )
      star.style.setProperty(
        '--rst-star-angle',
        `${placement.angle.toFixed(2)}deg`,
      )
      star.style.setProperty(
        '--rst-star-distance',
        `${placement.distance.toFixed(2)}px`,
      )

      return true
    },
    [anchorRef, frameRef, resolvedTrajectory, stars, travelEndRef],
  )

  const updateTextMask = useCallback(() => {
    const field = fieldRef.current

    if (!field) return

    const protectedElements = protectedRefs
      .map((elementRef) => elementRef.current)
      .filter((element): element is HTMLElement => element !== null)

    updateContentMask(
      field,
      protectedElements,
      maskCacheRef.current,
      mediaMatches(MOBILE_MEDIA_QUERY),
    )
  }, [protectedRefs])

  useEffect(() => {
    const field = fieldRef.current

    if (!field) return

    const reducedMotion =
      typeof window.matchMedia === 'function'
        ? window.matchMedia(REDUCED_MOTION_QUERY)
        : null
    let lastViewportWidth = Math.round(
      document.documentElement.clientWidth,
    )
    let lastViewportHeight = Math.round(
      document.documentElement.clientHeight,
    )
    let layoutFrame = 0
    let isMounted = true

    const requestFrame = (callback: FrameRequestCallback) => {
      if (typeof window.requestAnimationFrame === 'function') {
        return window.requestAnimationFrame(callback)
      }

      return window.setTimeout(() => callback(performance.now()), 16)
    }

    const cancelFrame = (frame: number) => {
      if (typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(frame)
      } else {
        window.clearTimeout(frame)
      }
    }

    const updateScene = () => {
      if (reducedMotion?.matches) {
        field.removeAttribute('data-rst-ready')
        return
      }

      const starElements = Array.from(
        field.querySelectorAll<HTMLElement>('[data-rst-star]'),
      )
      const renderedStars = new Set(starElements)

      seedsRef.current.forEach((_seed, star) => {
        if (!renderedStars.has(star)) seedsRef.current.delete(star)
      })

      const visibleStars = starElements.filter(
        (star) => window.getComputedStyle(star).display !== 'none',
      )
      const positioned =
        anchorRef.current !== null &&
        travelEndRef.current !== null &&
        visibleStars.every((star) => {
          const starIndex = Number(star.dataset.rstStarIndex)
          return (
            Number.isInteger(starIndex) &&
            positionStar(star, starIndex)
          )
        })

      if (!positioned) {
        field.removeAttribute('data-rst-ready')
        return
      }

      updateTextMask()
      field.dataset.rstReady = 'true'
    }

    const scheduleSceneUpdate = () => {
      cancelFrame(layoutFrame)
      layoutFrame = requestFrame(updateScene)
    }

    const handleViewportResize = () => {
      const nextViewportWidth = Math.round(
        document.documentElement.clientWidth,
      )
      const nextViewportHeight = Math.round(
        document.documentElement.clientHeight,
      )
      const widthChanged =
        Math.abs(nextViewportWidth - lastViewportWidth) >= 2
      const heightChanged =
        Math.abs(nextViewportHeight - lastViewportHeight) >= 2
      const usesDynamicMobileChrome = mediaMatches(COARSE_POINTER_QUERY)

      lastViewportWidth = nextViewportWidth
      lastViewportHeight = nextViewportHeight

      if (!widthChanged && (!heightChanged || usesDynamicMobileChrome)) {
        return
      }

      scheduleSceneUpdate()
    }

    const handleReducedMotionChange = () => {
      if (reducedMotion?.matches) {
        cancelFrame(layoutFrame)
        field.removeAttribute('data-rst-ready')
        return
      }

      scheduleSceneUpdate()
    }

    const resizeObserver =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(scheduleSceneUpdate)
        : null
    let observedElements = new Set<HTMLElement>()

    const syncObservedElements = () => {
      const nextObservedElements = new Set(
        [
          field,
          frameRef?.current,
          anchorRef.current,
          travelEndRef.current,
          ...protectedRefs.map((elementRef) => elementRef.current),
        ].filter((element): element is HTMLElement => element !== null),
      )

      observedElements.forEach((element) => {
        if (!nextObservedElements.has(element)) {
          resizeObserver?.unobserve(element)
        }
      })
      nextObservedElements.forEach((element) => {
        if (!observedElements.has(element)) {
          resizeObserver?.observe(element)
        }
      })
      observedElements = nextObservedElements
    }

    const refreshScene = () => {
      syncObservedElements()
      scheduleSceneUpdate()
    }

    refreshSceneRef.current = refreshScene
    syncObservedElements()
    updateScene()

    const fontsReady = document.fonts?.ready
    fontsReady?.then(() => {
      if (isMounted) scheduleSceneUpdate()
    })

    window.addEventListener('resize', handleViewportResize, {
      passive: true,
    })
    const removeReducedMotionListener = addMediaQueryListener(
      reducedMotion,
      handleReducedMotionChange,
    )

    return () => {
      isMounted = false
      cancelFrame(layoutFrame)
      window.removeEventListener('resize', handleViewportResize)
      removeReducedMotionListener()
      resizeObserver?.disconnect()
      field.removeAttribute('data-rst-ready')
      clearContentMask(field)
      if (refreshSceneRef.current === refreshScene) {
        refreshSceneRef.current = null
      }
    }
  }, [
    anchorRef,
    frameRef,
    positionStar,
    protectedRefs,
    travelEndRef,
    updateTextMask,
  ])

  useEffect(() => {
    refreshSceneRef.current?.()
  })

  const handleAnimationIteration = useCallback(
    (event: AnimationEvent<HTMLElement>) => {
      if (event.animationName !== TRAVEL_ANIMATION_NAME) return

      const starIndex = Number(event.currentTarget.dataset.rstStarIndex)

      if (!Number.isInteger(starIndex)) return

      positionStar(event.currentTarget, starIndex, true)
    },
    [positionStar],
  )

  const fieldClassName = className
    ? `rst-field ${className}`
    : 'rst-field'
  const fieldStyle = {
    ...style,
    '--rst-duration': duration,
  } as ShootingStarsStyle

  return (
    <div
      ref={fieldRef}
      className={fieldClassName}
      style={fieldStyle}
      aria-hidden="true"
    >
      {stars.map((star, index) => {
        const starStyle = {
          '--rst-star-width': `${star.width}px`,
          '--rst-star-mobile-width': `${
            star.mobileWidth ?? star.width
          }px`,
          '--rst-star-delay': star.delay,
          '--rst-star-mobile-delay': star.mobileDelay ?? star.delay,
        } as ShootingStarStyle

        return (
          <i
            key={star.id ?? `${star.delay}-${index}`}
            className="rst-star"
            data-rst-star=""
            data-rst-star-index={index}
            data-rst-hide-on-mobile={
              star.hideOnMobile ? 'true' : undefined
            }
            style={starStyle}
            onAnimationIteration={handleAnimationIteration}
          />
        )
      })}
    </div>
  )
}
