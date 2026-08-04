interface ContentMaskCache {
  maskCanvas: HTMLCanvasElement | null
  metricsCanvas: HTMLCanvasElement | null
}

interface ContentBounds {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

interface ContentSection extends ContentBounds {
  readonly horizontalPadding: number
  readonly verticalPadding: number
}

const hasArea = (bounds: Pick<DOMRect, 'width' | 'height'>) =>
  bounds.width > 0 && bounds.height > 0

const unionBounds = (rects: readonly DOMRect[]): DOMRect => {
  const left = Math.min(...rects.map((rect) => rect.left))
  const top = Math.min(...rects.map((rect) => rect.top))
  const right = Math.max(...rects.map((rect) => rect.right))
  const bottom = Math.max(...rects.map((rect) => rect.bottom))

  return {
    x: left,
    y: top,
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top,
    toJSON: () => ({}),
  }
}

export const getTextClientRects = (element: HTMLElement): DOMRect[] => {
  const fallbackBounds = element.getBoundingClientRect()

  if (typeof document.createRange !== 'function') {
    return hasArea(fallbackBounds) ? [fallbackBounds] : []
  }

  const range = document.createRange()
  range.selectNodeContents(element)
  const clientRects = Array.from(range.getClientRects()).filter(hasArea)

  if (clientRects.length > 0) return clientRects

  const rangeBounds = range.getBoundingClientRect()
  return hasArea(rangeBounds)
    ? [rangeBounds]
    : hasArea(fallbackBounds)
      ? [fallbackBounds]
      : []
}

export const getTextBounds = (element: HTMLElement): DOMRect => {
  const rects = getTextClientRects(element)
  return rects.length > 0
    ? unionBounds(rects)
    : element.getBoundingClientRect()
}

const getGlyphVerticalBounds = (
  element: HTMLElement,
  lineBounds: DOMRect,
  context: CanvasRenderingContext2D | null,
): Pick<ContentBounds, 'top' | 'bottom'> => {
  const text = element.textContent?.trim()

  if (!text || !context) return lineBounds

  const computedStyle = window.getComputedStyle(element)
  context.font = [
    computedStyle.fontStyle,
    computedStyle.fontWeight,
    computedStyle.fontSize,
    computedStyle.fontFamily,
  ].join(' ')

  const metrics = context.measureText(text)
  const fontAscent =
    metrics.fontBoundingBoxAscent || metrics.actualBoundingBoxAscent
  const fontDescent =
    metrics.fontBoundingBoxDescent || metrics.actualBoundingBoxDescent
  const lineHeight =
    Number.parseFloat(computedStyle.lineHeight) || lineBounds.height
  const baseline =
    lineBounds.top +
    (lineHeight - fontAscent - fontDescent) / 2 +
    fontAscent
  const glyphTop = baseline - metrics.actualBoundingBoxAscent
  const glyphBottom = baseline + metrics.actualBoundingBoxDescent

  return Number.isFinite(glyphTop) &&
    Number.isFinite(glyphBottom) &&
    glyphBottom > glyphTop
    ? { top: glyphTop, bottom: glyphBottom }
    : lineBounds
}

const horizontallyOverlaps = (
  first: ContentBounds,
  second: ContentBounds,
) => first.left < second.right && first.right > second.left

const getVerticalPadding = (
  section: ContentSection,
  sections: readonly ContentSection[],
  direction: 'above' | 'below',
) => {
  const gaps = sections.flatMap((candidate) => {
    if (candidate === section || !horizontallyOverlaps(section, candidate)) {
      return []
    }

    if (direction === 'above' && candidate.bottom <= section.top) {
      return [section.top - candidate.bottom]
    }

    if (direction === 'below' && candidate.top >= section.bottom) {
      return [candidate.top - section.bottom]
    }

    return []
  })

  if (gaps.length === 0) return section.verticalPadding

  const minimumVisibleGap = 3
  return Math.min(
    section.verticalPadding,
    Math.max(0, (Math.min(...gaps) - minimumVisibleGap) / 2),
  )
}

export const clearContentMask = (field: HTMLElement) => {
  field.style.removeProperty('-webkit-mask-image')
  field.style.removeProperty('mask-image')
}

export function updateContentMask(
  field: HTMLElement,
  protectedElements: readonly HTMLElement[],
  cache: ContentMaskCache,
  isMobile: boolean,
): void {
  if (protectedElements.length === 0) {
    clearContentMask(field)
    return
  }

  const fieldBounds = field.getBoundingClientRect()

  if (!hasArea(fieldBounds)) {
    clearContentMask(field)
    return
  }

  cache.maskCanvas ??= document.createElement('canvas')
  cache.metricsCanvas ??= document.createElement('canvas')

  const metricsContext = cache.metricsCanvas.getContext('2d')
  const contentSections = protectedElements.flatMap((element) =>
    getTextClientRects(element).map((textBounds) => {
      const glyphBounds = getGlyphVerticalBounds(
        element,
        textBounds,
        metricsContext,
      )
      const glyphHeight = glyphBounds.bottom - glyphBounds.top

      return {
        left: textBounds.left,
        top: glyphBounds.top,
        right: textBounds.right,
        bottom: glyphBounds.bottom,
        horizontalPadding: Math.max(
          2.5,
          Math.min(5, glyphHeight * 0.04),
        ),
        verticalPadding: Math.max(
          1.5,
          Math.min(3, glyphHeight * 0.025),
        ),
      }
    }),
  )

  if (contentSections.length === 0) {
    clearContentMask(field)
    return
  }

  const protectedRegions = contentSections.map((section) => {
    const topPadding = getVerticalPadding(
      section,
      contentSections,
      'above',
    )
    const bottomPadding = getVerticalPadding(
      section,
      contentSections,
      'below',
    )

    return {
      left:
        section.left -
        fieldBounds.left -
        section.horizontalPadding,
      top: section.top - fieldBounds.top - topPadding,
      width:
        section.right -
        section.left +
        section.horizontalPadding * 2,
      height:
        section.bottom -
        section.top +
        topPadding +
        bottomPadding,
    }
  })
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
  const maskCanvas = cache.maskCanvas

  maskCanvas.width = Math.max(
    1,
    Math.ceil(fieldBounds.width * pixelRatio),
  )
  maskCanvas.height = Math.max(
    1,
    Math.ceil(fieldBounds.height * pixelRatio),
  )

  const context = maskCanvas.getContext('2d')

  if (!context) {
    clearContentMask(field)
    return
  }

  context.setTransform(
    maskCanvas.width / fieldBounds.width,
    0,
    0,
    maskCanvas.height / fieldBounds.height,
    0,
    0,
  )
  context.fillStyle = '#fff'
  context.fillRect(0, 0, fieldBounds.width, fieldBounds.height)

  const featherDistance = isMobile ? 3.5 : 5.5
  const featherSteps = Math.max(6, Math.ceil(featherDistance * 2))

  context.save()
  context.globalCompositeOperation = 'destination-out'
  protectedRegions.forEach((region) => {
    for (let step = 0; step < featherSteps; step += 1) {
      const outerExpansion =
        featherDistance * ((featherSteps - step) / featherSteps)
      const innerExpansion =
        featherDistance * ((featherSteps - step - 1) / featherSteps)
      const bandSize = outerExpansion - innerExpansion
      const opacity = ((step + 1) / featherSteps) ** 1.4

      context.fillStyle = `rgba(0, 0, 0, ${opacity})`
      context.fillRect(
        region.left - outerExpansion,
        region.top - outerExpansion,
        region.width + outerExpansion * 2,
        bandSize,
      )
      context.fillRect(
        region.left - outerExpansion,
        region.top + region.height + innerExpansion,
        region.width + outerExpansion * 2,
        bandSize,
      )
      context.fillRect(
        region.left - outerExpansion,
        region.top - innerExpansion,
        bandSize,
        region.height + innerExpansion * 2,
      )
      context.fillRect(
        region.left + region.width + innerExpansion,
        region.top - innerExpansion,
        bandSize,
        region.height + innerExpansion * 2,
      )
    }

    context.clearRect(
      region.left,
      region.top,
      region.width,
      region.height,
    )
  })
  context.restore()

  try {
    const maskImage = `url("${maskCanvas.toDataURL('image/png')}")`
    field.style.setProperty('-webkit-mask-image', maskImage)
    field.style.setProperty('mask-image', maskImage)
  } catch {
    clearContentMask(field)
  }
}

export type { ContentMaskCache }
