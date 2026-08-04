# Architecture

React Shooting Star Trails is a decorative React layer with a small public API.
CSS draws and animates the trails; browser layout APIs calculate their paths,
optional frame-limited endpoints, and optional content-protection mask.

## Runtime pieces

The package has four main pieces:

1. `ShootingStars` renders one field element and one `<i>` element per trail.
2. The configuration module contains the default stars, angles, and trajectory.
3. The stylesheet draws each trail with pseudo-elements and runs the travel,
   tail, and head animations.
4. The measurement effect positions trails from consumer-provided element refs
   and creates a mask for protected content.

Rendered classes, data attributes, keyframes, and custom properties use an
`rst-` prefix to reduce collisions with application styles. They remain
implementation details rather than public selectors.

The root module exposes named JavaScript and TypeScript exports. The stylesheet
is a separate public subpath:

```ts
import { ShootingStars } from 'react-shooting-star-trails'
import 'react-shooting-star-trails/styles.css'
```

React is a peer dependency. It is not bundled into the library.

## Layout contract

The field is absolutely positioned. Its parent therefore establishes the
containing block and must have measurable dimensions:

```css
.scene {
  position: relative;
  isolation: isolate;
  min-height: 40rem;
}

.scene__trails {
  inset: 0;
}

.scene__content {
  position: relative;
  z-index: 2;
}
```

The component, its anchor, its travel-end element, and its protected elements
should participate in the same rendered layout. Refs to forwarded DOM elements
are valid; refs that resolve only to custom React component instances are not.

An optional `frameRef` usually points to the scene parent. It supplies a visual
bottom boundary when the field is taller than the visible frame, which is
common when a consumer expands the absolute layer with negative insets. The
calculated head endpoint remains at least `frameSafetyMargin` pixels above that
boundary when the natural route would otherwise extend farther.

Consumers decide whether the parent clips an expanded field. `overflow: clip`
is a useful default for full-bleed hero sections. The trail field itself does
not receive pointer input.

## Measurement lifecycle

DOM measurement starts in a React effect after mount. The component observes:

- the trail field;
- the optional frame element;
- the anchor element;
- the travel-end element; and
- every resolved protected element.

`ResizeObserver`, viewport resize events, and `document.fonts.ready` schedule
measurement on an animation frame when those APIs are available. Window resize
events remain the fallback when `ResizeObserver` is unavailable. Existing
random seeds are retained during ordinary layout recalculation, so a resize
does not choose a new lane or angle for a visible trail.

The consumer should keep `protectedRefs`, `stars`, and `trajectory` referentially
stable. Module-level constants are sufficient for static configuration; values
assembled during render should use `useMemo`. Changing one of these inputs
intentionally tears down and rebuilds the relevant observers.

## Trajectory calculation

The anchor supplies two measurements:

- its top edge is the vertical crossing point; and
- its measured text width is divided into one lane per visible trail.

Each trail receives a seeded position within its lane and a seeded angle within
the configured angle range. The field bounds convert viewport measurements into
field-local coordinates.

The travel-end element supplies the lower content boundary. The requested
travel distance reaches that boundary and adds the configured continuation
distance. It is first clamped to the available field height. If `frameRef` is
present, it is also clamped so the final head position stays
`frameSafetyMargin` pixels above the frame's bottom. A frame does not extend a
shorter route; it only caps one that would cross its safety line. Mobile and
desktop configurations can use different start offsets, continuation
distances, widths, delays, and angle ranges.

Only trails that are displayed participate in lane calculation. A trail with
`hideOnMobile` does not reserve a mobile lane.

## Animation cycles

Travel, tail, and head animations share one CSS duration and delay. Negative
delays distribute the default trails across the cycle.

The tail begins shrinking progressively well before the head reaches its slow
final movement, reaches zero, and remains absent briefly. The head then flashes
and fades. Keeping these phases in separate keyframes makes the end of a route
read as one continuous exit instead of a tail snapping to a short fixed length.

When the travel animation emits an iteration event, the component creates a new
seed and positions that trail for its next pass. The CSS animation makes the
trail transparent at the cycle boundary, which keeps the path change out of
view. A layout update during a cycle reuses the current seed.

## Protected-content mask

`protectedRefs` does not perform collision detection or reroute paths. Instead,
the component:

1. measures the client rectangles in each element's content range, preserving
   separate regions for wrapped lines, or falls back to the element bounds;
2. estimates tighter text-glyph vertical bounds when Canvas text metrics are
   available;
3. draws padded, feathered exclusion regions into an off-screen canvas; and
4. applies the generated data URL as the field's CSS `mask-image`.

The device-pixel ratio used for the canvas is capped to limit mask size. Passing
refs for individual text lines generally produces a tighter mask than passing
one large wrapper.

Without protected refs, no content mask is created. If Canvas or CSS masking is
unavailable, protected-content behavior cannot be relied upon even though the
CSS trails may still render.

Because the mask is a generated data URL, strict Content Security Policies may
need to permit `data:` images, commonly through `img-src 'self' data:`. Projects
that cannot permit data images should omit `protectedRefs`.

## Responsive behavior

The built-in mobile breakpoint is `640px`. A star may provide mobile-specific
width, delay, and angle values or opt out of mobile rendering.

The viewport resize handler ignores very small size changes. On coarse-pointer
devices it also filters height-only resize events, which reduces unnecessary
work caused by dynamic mobile browser chrome. Observed layout changes can still
schedule a recalculation, and recalculation does not guarantee that every
browser-specific viewport movement is eliminated.

## Motion and semantics

The field is always `aria-hidden="true"` because the trails are decorative. It
is also non-interactive. The stylesheet hides the complete field under
`prefers-reduced-motion: reduce`; there is no static fallback.

The effect listens for preference changes through the modern media-query event
API or its legacy listener fallback. Layout work is skipped while reduced
motion is active and resumes if the preference changes back.

## Rendering environments

The built JavaScript entry carries a `'use client'` directive for React Server
Component frameworks. Rendering does not measure the DOM or read browser
globals. Browser work begins after mount, which makes the React render phase
suitable for server rendering and hydration. Core mounted rendering targets a
modern DOM and uses `requestAnimationFrame` plus CSS transforms, animations,
and clipping.

Enhanced layout and preference behavior uses `ResizeObserver`,
`window.matchMedia`, and `document.fonts.ready` when available. Window resize
events, guarded media-query access, legacy media-query listeners, and initial
measurement provide fallbacks. Missing enhancement APIs can reduce automatic
remeasurement signals without preventing core rendering.

Protected-content masking depends on measurable DOM bounds, Canvas 2D,
generated data URLs, and CSS masks. DOM Range improves the precision of
wrapped-text regions but falls back to element bounds when unavailable.

DOM-like test environments commonly need mocks for `ResizeObserver`,
`matchMedia`, `document.fonts`, and Canvas methods.

## Public API boundaries

The public surface consists of `ShootingStars`, the default configurations, and
their related types. `frameRef` and `frameSafetyMargin` are part of that public
contract. DOM data attributes, class names for individual trails, keyframe
names, seed generation, and canvas-mask details are implementation details.

Changes to exported prop or configuration names require a semver-compatible
migration. Internal visual tuning should preserve the layout contract,
reduced-motion behavior, and the meaning of protected regions.
