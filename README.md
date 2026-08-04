# React Shooting Star Trails

A responsive shooting-star layer for React that follows your layout, stops
inside an optional visual frame, and softens around content you choose to
protect.

`ShootingStars` uses element refs to align its trails with existing content. It
supports short-frame endpoint protection, per-star mobile settings, stable
layout updates, server rendering, and `prefers-reduced-motion`.

## Features

- **Ref-guided trajectories** — align the crossing area and travel length with
  elements already in your layout.
- **Frame-aware endpoints** — keep each star head above a supplied frame's
  bottom edge, including in short mobile or desktop viewports.
- **Protected content regions** — fade trails around measured text or element
  bounds with a feathered mask.
- **Responsive star controls** — configure mobile widths, delays, angle ranges,
  or hide individual trails on smaller screens.
- **Stable layout updates** — react to content, font, and viewport changes
  without reseeding trails during ordinary layout recalculation.
- **Motion-aware decoration** — rendered as `aria-hidden`, ignores pointer
  input, and is omitted when reduced motion is preferred.
- **Natural exit sequence** — the tail contracts progressively before the
  star slows, reaches zero, and leaves the head visible briefly for its final
  flash and fade.

## Installation

> This package is not published to npm yet. The command below will become
> available after a future npm release.

```bash
npm install react-shooting-star-trails
```

React 18.2 or React 19 is required as a peer dependency.

## Quick start

Import the component and its stylesheet:

```tsx
import { useMemo, useRef } from 'react'
import { ShootingStars } from 'react-shooting-star-trails'
import 'react-shooting-star-trails/styles.css'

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
      className="hero"
      aria-labelledby="hero-title"
    >
      <ShootingStars
        className="hero__trails"
        anchorRef={firstLineRef}
        travelEndRef={titleRef}
        frameRef={frameRef}
        protectedRefs={protectedRefs}
      />

      <div className="hero__content">
        <p ref={eyebrowRef}>FRONTEND DEVELOPER</p>
        <h1 ref={titleRef} id="hero-title">
          <span ref={firstLineRef}>SHOOTING</span>
          <span ref={secondLineRef}>TRAILS</span>
        </h1>
      </div>
    </section>
  )
}
```

```css
.hero {
  position: relative;
  isolation: isolate;
  min-height: 40rem;
  overflow: clip;
  color: #fff;
  background: #050607;
}

.hero__trails {
  inset: -12svh 0 -16svh;
}

.hero__content {
  position: relative;
  z-index: 2;
}
```

The same component and its project-level styling are available in
[`examples/basic`](examples/basic).

## Parent layout contract

`ShootingStars` is an absolutely positioned layer. Its parent must:

1. establish a containing block, normally with `position: relative`;
2. have non-zero, measurable width and height; and
3. contain, or share a stable layout with, the elements supplied by ref.

The parent controls clipping. Use `overflow: clip` or `hidden` when trails must
not escape the scene. `isolation: isolate` is recommended when the scene has
other stacking contexts. Keep primary content positioned above the trail layer
when its visual stacking must be explicit.

The supplied refs must resolve to DOM elements. A ref passed through a custom
component therefore needs `forwardRef` where applicable. The optional
`frameRef` normally points to the scene parent itself, as in the example above.

## How the refs work

- `anchorRef` defines the vertical crossing point and horizontal lane area.
- `travelEndRef` helps determine how far the trails continue.
- `frameRef` defines an optional lower visual boundary. When the requested
  route would run too far, the star head stops at least `frameSafetyMargin`
  pixels above that element's bottom edge. It does not shorten routes that
  already fit, and omitting it leaves the field bounds as the limit.
- `protectedRefs` removes measured regions from the decorative layer with a
  soft-edged mask.

Protected regions do not reroute a trail. They only make the decorative layer
fade behind the measured content. For a tighter mask, pass refs for individual
text lines instead of one large wrapper.

Keep `protectedRefs`, `stars`, and `trajectory` referentially stable. Define
static values at module scope, or use `useMemo` when constructing them inside a
component. New array and object instances cause the measurement effect to be
set up again.

## Custom stars

Star configuration can be declared once at module scope:

```tsx
import type { ShootingStarConfig } from 'react-shooting-star-trails'

const stars = [
  {
    id: 'lead',
    width: 380,
    mobileWidth: 240,
    delay: '-2s',
    mobileDelay: '-4s',
    angleRange: [58, 64],
    mobileAngleRange: [62, 68],
  },
  {
    id: 'accent',
    width: 240,
    delay: '-12s',
    hideOnMobile: true,
  },
] as const satisfies readonly ShootingStarConfig[]

<ShootingStars
  anchorRef={anchorRef}
  travelEndRef={travelEndRef}
  stars={stars}
  duration="18s"
/>
```

`delay`, `mobileDelay`, and `duration` accept CSS time values. Negative delays
are useful for distributing trails across one animation cycle.

## Custom trajectory

Pass only the values that need to differ from the defaults:

```tsx
import type { ShootingStarsTrajectory } from 'react-shooting-star-trails'

const trajectory = {
  desktopStartOffset: [340, 180],
  mobileStartOffset: [210, 110],
  desktopContinuation: 260,
  frameSafetyMargin: 64,
  laneInset: 0.2,
} as const satisfies Partial<ShootingStarsTrajectory>

<ShootingStars
  anchorRef={anchorRef}
  travelEndRef={travelEndRef}
  frameRef={frameRef}
  trajectory={trajectory}
/>
```

## API

### `ShootingStars`

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `anchorRef` | `ShootingStarElementRef` | Required | Element whose top and content width define the crossing area. |
| `travelEndRef` | `ShootingStarElementRef` | Required | Element whose bottom helps determine the travel distance. |
| `frameRef` | `ShootingStarElementRef` | — | Optional visual frame whose bottom edge caps the star-head endpoint. |
| `protectedRefs` | `readonly ShootingStarElementRef[]` | `[]` | Elements removed from the trail layer with a feathered mask. |
| `stars` | `readonly ShootingStarConfig[]` | `DEFAULT_SHOOTING_STARS` | Per-trail visual and responsive configuration. |
| `trajectory` | `Partial<ShootingStarsTrajectory>` | `DEFAULT_SHOOTING_STARS_TRAJECTORY` | Partial overrides for path calculation. |
| `duration` | `string` | `'21s'` | Valid CSS time used by the shared animation cycle. |
| `className` | `string` | — | Additional class for the outer field. |
| `style` | `CSSProperties` | — | Inline styles for the outer field. |

### `ShootingStarConfig`

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | `string` | No | Stable React key. |
| `width` | `number` | Yes | Desktop trail width in pixels. |
| `mobileWidth` | `number` | No | Trail width at or below the mobile breakpoint; falls back to `width`. |
| `delay` | `string` | Yes | CSS animation delay. |
| `mobileDelay` | `string` | No | Mobile animation delay; falls back to `delay`. |
| `angleRange` | `readonly [number, number]` | No | Desktop angle range in degrees; defaults to `[57, 66]`. |
| `mobileAngleRange` | `readonly [number, number]` | No | Mobile angle range; falls back to `angleRange`. |
| `hideOnMobile` | `boolean` | No | Removes this trail at or below the mobile breakpoint. |

### `ShootingStarsTrajectory`

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `desktopStartOffset` | `readonly [number, number]` | `[300, 160]` | Range of vertical start offsets above the anchor in pixels. Tuple order is normalized internally. |
| `mobileStartOffset` | `readonly [number, number]` | `[190, 100]` | Mobile vertical start-offset range in pixels. |
| `desktopContinuation` | `number` | `220` | Minimum desktop continuation beyond `travelEndRef`, in pixels. |
| `mobileContinuation` | `number` | `170` | Minimum mobile continuation beyond `travelEndRef`, in pixels. |
| `frameSafetyMargin` | `number` | `56` | Minimum space between the final star-head position and `frameRef`'s bottom edge, in pixels. Used only when `frameRef` is supplied. |
| `continuationViewportRatio` | `number` | `0.24` | Field-height ratio that can increase the continuation distance. |
| `laneInset` | `number` | `0.25` | Inset within each anchor lane; clamped from `0` to `0.45`. |

### Exports

```ts
export {
  ShootingStars,
  DEFAULT_SHOOTING_STARS,
  DEFAULT_SHOOTING_STARS_TRAJECTORY,
}

export type {
  ShootingStarConfig,
  ShootingStarElementRef,
  ShootingStarsProps,
  ShootingStarsTrajectory,
}
```

## Responsive behavior

The built-in mobile breakpoint is `640px`. Mobile configuration may adjust each
trail's width, delay, and angle or remove the trail.

Layout changes reuse each trail's current random seed. The resize handler also
filters small viewport changes and height-only resize events on coarse-pointer
devices, reducing unnecessary updates caused by dynamic mobile browser chrome.
Observed content changes can still trigger recalculation, so this should not be
read as a guarantee against every browser-specific viewport update.

A trail receives a new seed only at an animation iteration boundary, while the
trail is visually hidden.

The tail begins contracting gradually while the head is still moving at a
visible pace. It reaches zero before the head's final flash, leaving a short
tail-free interval before the complete trail fades. These timings are shared by
all stars through `duration`; individual stars can offset the cycle with
`delay` or `mobileDelay`.

## Reduced motion and semantics

The layer is decorative and always renders with `aria-hidden="true"` and
`pointer-events: none`. Do not use the trails to communicate information.

Under `prefers-reduced-motion: reduce`, the stylesheet hides the complete layer
and the component skips scene measurement. There is no static fallback. If the
preference changes back, scene measurement resumes.

## Server rendering and hydration

The distributed JavaScript entry is marked as a client component for React
Server Component frameworks. It does not read browser globals during module
evaluation or React rendering: DOM measurement, media queries, and observers
start in an effect after mount. Server rendering and hydration are therefore
supported, and ref values being `null` in the server render is expected.

Import `react-shooting-star-trails/styles.css` from a location where your
framework permits global CSS. The mounted animation still requires the modern
browser APIs described below; server rendering does not provide a non-animated
server fallback.

## Browser requirements

The component targets modern evergreen browsers. Core trail rendering uses DOM
layout, `requestAnimationFrame`, and CSS transforms, animations, and clipping.

Enhanced layout and preference behavior uses these APIs when available:

- `ResizeObserver` for element-level updates, with window resize as a fallback;
- `window.matchMedia`, with modern and legacy change-listener support; and
- `document.fonts.ready` for a post-font-load update.

Protected-content masking additionally uses:

- `document.createRange` for line-aware bounds, with element bounds as a
  fallback;
- Canvas 2D measurement and generated data URLs; and
- CSS `mask-image`.

Rendering itself does not measure the DOM; browser measurement starts in a
React effect after mount. This supports server rendering and hydration, but the
mounted component still targets a modern DOM and CSS environment.

Missing `ResizeObserver` or Font Loading API support reduces automatic
remeasurement but does not prevent initial rendering. Protected regions still
depend on measurable DOM bounds, Canvas 2D, generated data URLs, and CSS masks.
Without DOM Range support, wrapped text uses the element's combined bounds.

DOM-like test environments commonly need mocks for `ResizeObserver`,
`matchMedia`, `document.fonts`, and Canvas methods.

## Content Security Policy

Protected-region masks are generated as `data:` image URLs and assigned to CSS
`mask-image`. A strict Content Security Policy may need to permit data images,
for example:

```http
Content-Security-Policy: img-src 'self' data:;
```

Review that policy change for your application. If `data:` images cannot be
allowed, omit `protectedRefs`; the component will not generate a content mask.

## Limitations

- Protected regions are feathered rectangles derived from measured content
  bounds, not per-glyph collision detection.
- Trails are not rerouted around protected content.
- The mobile breakpoint is currently fixed at `640px`.
- Protected-content behavior depends on Canvas 2D and CSS mask support.
- Large wrapper refs create correspondingly large protected regions.
- Trail appearance is designed for dark backgrounds, and there is currently no
  public color or theme prop. Internal-selector overrides are not covered by
  the package's semver contract.

## Development

Development requires Node.js `^20.19.0` or `>=22.12.0`.

```bash
npm install
npm run check
```

| Script | Purpose |
| --- | --- |
| `npm run lint` | Run ESLint. |
| `npm run typecheck` | Type-check without emitting files. |
| `npm test` | Run the Vitest suite once. |
| `npm run test:watch` | Run Vitest in watch mode. |
| `npm run build` | Build the ESM package, stylesheet, and declarations. |
| `npm run check` | Run lint, type-checking, tests, and the production build. |
| `npm run pack:dry` | Inspect the files that would be included in the npm package. |

`prepublishOnly` runs the complete check automatically before publication.

For implementation details, see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## License

[MIT](LICENSE) © 2026 Sangmoon Park
