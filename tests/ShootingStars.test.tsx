import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { useMemo, useRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_SHOOTING_STARS_TRAJECTORY,
  ShootingStars,
  type ShootingStarConfig,
  type ShootingStarsTrajectory,
} from '../src'
import { createMediaQueryList } from './setup'

function Fixture({
  stars,
  className,
  frameHeight,
  trajectory,
}: {
  stars?: readonly ShootingStarConfig[]
  className?: string
  frameHeight?: number
  trajectory?: Partial<ShootingStarsTrajectory>
}) {
  const frameRef = useRef<HTMLElement>(null)
  const eyebrowRef = useRef<HTMLParagraphElement>(null)
  const anchorRef = useRef<HTMLSpanElement>(null)
  const travelEndRef = useRef<HTMLHeadingElement>(null)
  const protectedRefs = useMemo(
    () => [eyebrowRef, anchorRef] as const,
    [],
  )

  return (
    <section
      ref={frameRef}
      data-test-left="0"
      data-test-top="0"
      data-test-width="900"
      data-test-height={frameHeight}
    >
      <ShootingStars
        anchorRef={anchorRef}
        travelEndRef={travelEndRef}
        frameRef={frameHeight === undefined ? undefined : frameRef}
        protectedRefs={protectedRefs}
        stars={stars}
        trajectory={trajectory}
        className={className}
      />
      <p
        ref={eyebrowRef}
        data-testid="eyebrow"
        data-test-left="300"
        data-test-top="180"
        data-test-width="210"
        data-test-height="32"
      >
        FRONTEND DEVELOPER
      </p>
      <h1
        ref={travelEndRef}
        data-test-left="280"
        data-test-top="250"
        data-test-width="420"
        data-test-height="160"
      >
        <span
          ref={anchorRef}
          data-test-left="300"
          data-test-top="260"
          data-test-width="360"
          data-test-height="72"
        >
          STELLAR
        </span>
      </h1>
    </section>
  )
}

function LateRefFixture() {
  const [showContent, setShowContent] = useState(false)
  const anchorRef = useRef<HTMLSpanElement>(null)
  const travelEndRef = useRef<HTMLHeadingElement>(null)

  return (
    <section>
      <ShootingStars
        anchorRef={anchorRef}
        travelEndRef={travelEndRef}
      />
      <button type="button" onClick={() => setShowContent(true)}>
        Show content
      </button>
      {showContent ? (
        <h1 ref={travelEndRef}>
          <span ref={anchorRef}>STELLAR</span>
        </h1>
      ) : null}
    </section>
  )
}

describe('ShootingStars', () => {
  it('renders the default preset and reveals it after measuring the scene', async () => {
    const { container } = render(<Fixture className="hero__stars" />)
    const field = container.querySelector<HTMLElement>('.rst-field')
    const stars = container.querySelectorAll<HTMLElement>('[data-rst-star]')

    expect(field).toHaveClass('hero__stars')
    expect(field).toHaveAttribute('aria-hidden', 'true')
    expect(stars).toHaveLength(3)

    await waitFor(() => {
      expect(field).toHaveAttribute('data-rst-ready', 'true')
    })

    expect(stars[0]?.style.getPropertyValue('--rst-star-left')).toMatch(/px$/)
    expect(stars[0]?.style.getPropertyValue('--rst-star-distance')).toMatch(
      /px$/,
    )
    expect(field?.style.getPropertyValue('mask-image')).toContain(
      'data:image/png',
    )
  })

  it('maps custom star settings to namespaced CSS properties', () => {
    const stars = [
      {
        id: 'custom',
        width: 180,
        mobileWidth: 120,
        delay: '-2s',
        mobileDelay: '-4s',
        hideOnMobile: true,
      },
    ] as const satisfies readonly ShootingStarConfig[]
    const { container } = render(<Fixture stars={stars} />)
    const star = container.querySelector<HTMLElement>('[data-rst-star]')

    expect(star).toHaveStyle({
      '--rst-star-width': '180px',
      '--rst-star-mobile-width': '120px',
      '--rst-star-delay': '-2s',
      '--rst-star-mobile-delay': '-4s',
    })
    expect(star).toHaveAttribute('data-rst-hide-on-mobile', 'true')
  })

  it('refreshes a star seed only at the travel iteration boundary', async () => {
    const random = vi
      .spyOn(Math, 'random')
      .mockReturnValueOnce(0.2)
      .mockReturnValueOnce(0.2)
      .mockReturnValueOnce(0.2)
      .mockReturnValue(0.8)
    const { container } = render(
      <Fixture
        stars={[
          {
            id: 'single',
            width: 180,
            delay: '0s',
          },
        ]}
      />,
    )
    const star = container.querySelector<HTMLElement>('[data-rst-star]')

    await waitFor(() => {
      expect(star?.style.getPropertyValue('--rst-star-left')).toMatch(/px$/)
    })

    const initialLeft = star?.style.getPropertyValue('--rst-star-left')

    if (!star) throw new Error('Expected a rendered star')

    // React uses the prefixed animation event in jsdom's feature set.
    const iterationEvent = new Event('webkitAnimationIteration', {
      bubbles: true,
    })
    Object.defineProperty(iterationEvent, 'animationName', {
      value: 'rst-shooting-star-travel',
    })
    fireEvent(star, iterationEvent)

    expect(star.style.getPropertyValue('--rst-star-left')).not.toBe(
      initialLeft,
    )
    expect(random).toHaveBeenCalledTimes(6)
  })

  it('does not expose an unmeasured scene when reduced motion is preferred', () => {
    vi.mocked(window.matchMedia).mockImplementation((query) =>
      createMediaQueryList(
        query,
        query === '(prefers-reduced-motion: reduce)',
      ),
    )

    const { container } = render(<Fixture />)
    const field = container.querySelector<HTMLElement>('.rst-field')

    expect(field).not.toHaveAttribute('data-rst-ready')
  })

  it('keeps the scene hidden while required refs are unresolved', () => {
    const unresolvedRef = { current: null }
    const { container } = render(
      <ShootingStars
        anchorRef={unresolvedRef}
        travelEndRef={unresolvedRef}
      />,
    )

    expect(
      container.querySelector<HTMLElement>('.rst-field'),
    ).not.toHaveAttribute('data-rst-ready')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('falls back to defaults when a partial trajectory contains undefined', async () => {
    const { container } = render(
      <Fixture trajectory={{ desktopStartOffset: undefined }} />,
    )

    await waitFor(() => {
      expect(
        container.querySelector<HTMLElement>('.rst-field'),
      ).toHaveAttribute('data-rst-ready', 'true')
    })
  })

  it('ends the path above a short frame using the configured safety margin', async () => {
    const frameHeight = 600
    const frameSafetyMargin = 80
    const { container } = render(
      <Fixture
        frameHeight={frameHeight}
        trajectory={{ frameSafetyMargin }}
      />,
    )
    const field = container.querySelector<HTMLElement>('.rst-field')
    const star = container.querySelector<HTMLElement>('[data-rst-star]')

    await waitFor(() => {
      expect(field).toHaveAttribute('data-rst-ready', 'true')
    })

    if (!star) throw new Error('Expected a rendered star')

    const top = Number.parseFloat(
      star.style.getPropertyValue('--rst-star-top'),
    )
    const angle = Number.parseFloat(
      star.style.getPropertyValue('--rst-star-angle'),
    )
    const distance = Number.parseFloat(
      star.style.getPropertyValue('--rst-star-distance'),
    )
    const endingHeadY =
      top + distance * Math.sin((angle * Math.PI) / 180)

    expect(endingHeadY).toBeCloseTo(
      frameHeight - frameSafetyMargin,
      1,
    )
    expect(
      DEFAULT_SHOOTING_STARS_TRAJECTORY.frameSafetyMargin,
    ).toBe(56)
  })

  it('remeasures when required refs resolve after the first commit', async () => {
    const { container } = render(<LateRefFixture />)
    const field = container.querySelector<HTMLElement>('.rst-field')

    expect(field).not.toHaveAttribute('data-rst-ready')
    fireEvent.click(
      screen.getByRole('button', { name: 'Show content' }),
    )

    await waitFor(() => {
      expect(field).toHaveAttribute('data-rst-ready', 'true')
    })
  })
})
