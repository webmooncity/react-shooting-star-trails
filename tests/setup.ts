import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'

type RectInput = {
  left?: number
  top?: number
  width?: number
  height?: number
}

const createRect = ({
  left = 0,
  top = 0,
  width = 0,
  height = 0,
}: RectInput = {}): DOMRect => ({
  x: left,
  y: top,
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
  toJSON: () => ({}),
})

const createMediaQueryList = (
  media: string,
  matches = false,
): MediaQueryList =>
  ({
    media,
    matches,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => true),
  }) as MediaQueryList

class ResizeObserverMock implements ResizeObserver {
  readonly observe = vi.fn()
  readonly unobserve = vi.fn()
  readonly disconnect = vi.fn()

  constructor(callback: ResizeObserverCallback) {
    void callback
  }
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverMock)
  vi.stubGlobal(
    'requestAnimationFrame',
    vi.fn((callback: FrameRequestCallback) => {
      callback(0)
      return 1
    }),
  )
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => createMediaQueryList(query)),
  })

  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { ready: Promise.resolve() },
  })

  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function getBoundingClientRect(this: HTMLElement) {
      if (this.classList.contains('rst-field')) {
        return createRect({ width: 900, height: 700 })
      }

      return createRect({
        left: Number(this.dataset.testLeft ?? 280),
        top: Number(this.dataset.testTop ?? 260),
        width: Number(this.dataset.testWidth ?? 320),
        height: Number(this.dataset.testHeight ?? 72),
      })
    },
  )

  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
    configurable: true,
    get(this: HTMLElement) {
      const width = this.style.getPropertyValue('--rst-star-width')
      return Number.parseFloat(width) || 300
    },
  })

  vi.spyOn(document, 'createRange').mockImplementation(() => {
    let selectedElement: HTMLElement | null = null

    return {
      selectNodeContents(node: Node) {
        selectedElement =
          node instanceof HTMLElement ? node : node.parentElement
      },
      getBoundingClientRect() {
        return selectedElement?.getBoundingClientRect() ?? createRect()
      },
      getClientRects() {
        const rect = selectedElement?.getBoundingClientRect() ?? createRect()
        return {
          0: rect,
          length: rect.width > 0 && rect.height > 0 ? 1 : 0,
          item: (index: number) => (index === 0 ? rect : null),
          [Symbol.iterator]: function* iterator() {
            if (this.length > 0) yield rect
          },
        } as DOMRectList
      },
    } as unknown as Range
  })

  const context = {
    fillStyle: '#fff',
    globalCompositeOperation: 'source-over',
    font: '',
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    measureText: vi.fn(
      () =>
        ({
          actualBoundingBoxAscent: 48,
          actualBoundingBoxDescent: 12,
          fontBoundingBoxAscent: 50,
          fontBoundingBoxDescent: 14,
          width: 200,
        }) as TextMetrics,
    ),
    restore: vi.fn(),
    save: vi.fn(),
    setTransform: vi.fn(),
  } as unknown as CanvasRenderingContext2D

  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => context,
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
    'data:image/png;base64,c3RlbGxhcg==',
  )
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

export { createMediaQueryList }
