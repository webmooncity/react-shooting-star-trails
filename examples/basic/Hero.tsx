import { useMemo, useRef } from 'react'
import { ShootingStars } from 'react-shooting-star-trails'
import 'react-shooting-star-trails/styles.css'
import './hero.css'

export function Hero() {
  const frameRef = useRef<HTMLElement>(null)
  const eyebrowRef = useRef<HTMLParagraphElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const firstLineRef = useRef<HTMLSpanElement>(null)
  const secondLineRef = useRef<HTMLSpanElement>(null)
  const protectedRefs = useMemo(
    () => [eyebrowRef, firstLineRef, secondLineRef] as const,
    [],
  )

  return (
    <section
      ref={frameRef}
      className="shooting-star-hero"
      aria-labelledby="shooting-star-hero-title"
    >
      <ShootingStars
        className="shooting-star-hero__trails"
        anchorRef={firstLineRef}
        travelEndRef={titleRef}
        frameRef={frameRef}
        protectedRefs={protectedRefs}
      />

      <div className="shooting-star-hero__content">
        <p ref={eyebrowRef} className="shooting-star-hero__eyebrow">
          FRONTEND DEVELOPER
        </p>
        <h1 ref={titleRef} id="shooting-star-hero-title">
          <span ref={firstLineRef}>SHOOTING</span>
          <span ref={secondLineRef}>TRAILS</span>
        </h1>
        <p className="shooting-star-hero__summary">
          Frame-aware shooting-star trails for expressive React layouts.
        </p>
      </div>
    </section>
  )
}
