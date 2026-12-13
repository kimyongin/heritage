export const floorPlanWidth = 1060
export const floorPlanHeight = 850
const isEmptyDemo = new URLSearchParams(window.location.search).get('demo') === 'empty'
export const floorPlanStorageKey = isEmptyDemo ? 'heritage.floor-plan.empty.v1' : 'heritage.floor-plan.v1'

const base64Svg = 'data:image/svg+xml;base64,'
const textSvg = 'data:image/svg+xml;charset=utf-8,'

export interface SavedFloorPlan {
  xml: string
  image: string
}

export function readFloorPlan(): SavedFloorPlan | undefined {
  try {
    const stored = JSON.parse(window.localStorage.getItem(floorPlanStorageKey) ?? 'null')
    if (typeof stored?.xml === 'string' && typeof stored.image === 'string' && stored.image.startsWith(textSvg)) {
      return { xml: stored.xml, image: stored.image }
    }
  } catch {
    return undefined
  }
}

export function saveFloorPlan(xml: string, exportedSvg: string, origin: { x: number; y: number } | undefined) {
  if (!xml || !exportedSvg.startsWith(base64Svg)) throw new Error('Invalid floor plan export')

  const bytes = Uint8Array.from(atob(exportedSvg.slice(base64Svg.length)), character => character.charCodeAt(0))
  const document = new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'image/svg+xml')
  const svg = document.documentElement
  if (svg.localName !== 'svg' || svg.namespaceURI !== 'http://www.w3.org/2000/svg') throw new Error('Invalid floor plan SVG')

  // draw.io exports the content bounds. Reframe it to the guest overlay's original page.
  const left = origin && Number.isFinite(origin.x) ? -Math.round(origin.x) : 0
  const top = origin && Number.isFinite(origin.y) ? -Math.round(origin.y) : 0
  svg.setAttribute('viewBox', [left, top, floorPlanWidth, floorPlanHeight].join(' '))
  svg.setAttribute('width', String(floorPlanWidth))
  svg.setAttribute('height', String(floorPlanHeight))
  const image = textSvg + encodeURIComponent(new XMLSerializer().serializeToString(svg))
  window.localStorage.setItem(floorPlanStorageKey, JSON.stringify({ xml, image }))
}
