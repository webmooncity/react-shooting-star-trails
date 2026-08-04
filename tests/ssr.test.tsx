import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ShootingStars } from '../src'

describe('server rendering', () => {
  it('renders decorative markup without measuring the browser layout', () => {
    const unresolvedRef = { current: null }
    const html = renderToString(
      <ShootingStars
        anchorRef={unresolvedRef}
        travelEndRef={unresolvedRef}
        frameRef={unresolvedRef}
        trajectory={{ frameSafetyMargin: 64 }}
      />,
    )

    expect(html).toContain('class="rst-field"')
    expect(html.match(/data-rst-star=""/g)).toHaveLength(3)
    expect(html).not.toContain('data-rst-ready')
  })
})
