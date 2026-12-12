import type { Country } from '../geo/countries'
import { planeToSphere } from '../peirce/elliptic'
import { imagesInRect, sphereToPlane } from '../peirce/forward'
import { apply, dot, transpose, type Mat3 } from '../peirce/mat3'

export interface PlacedLabel {
  text: string
  /** One plane image of the anchor; the others follow from the tiling. */
  plane: [number, number]
  /** Rough extent of the country around its anchor, in plane units. */
  extent: number
}

export interface LabelView {
  /** Plane point at the viewport centre. */
  center: [number, number]
  /** Plane units per CSS pixel. */
  scale: number
  width: number
  height: number
  dpr: number
}

const MIN_EXTENT_PX = 30
const MARGIN_PX = 4
const INK = '#0b1a33'
const HALO = 'rgba(255, 255, 255, .8)'

/**
 * Projects every label anchor for a given orientation of the Earth.
 * Depends on the rotation only: panning and zooming reuse the result.
 * Keeps the order of `countries`, which is the drawing priority.
 */
export function placeLabels(countries: Country[], rotation: Mat3): PlacedLabel[] {
  const toMapFrame = transpose(rotation)
  const step = 1e-4
  return countries.map(({ name, anchor, area }) => {
    const plane = sphereToPlane(apply(toMapFrame, anchor))
    const here = planeToSphere(plane[0], plane[1])
    const there = planeToSphere(plane[0] + step, plane[1])
    // Conformal map: the local scale is the same in every direction.
    const radiansPerUnit = Math.acos(Math.min(1, dot(here, there))) / step
    return { text: name.toUpperCase(), plane, extent: Math.sqrt(area) / Math.max(radiansPerUnit, 1e-6) }
  })
}

/**
 * Draws upright labels over what the context already holds, on every visible image of
 * each country, largest countries first.
 */
export function drawLabels(ctx: CanvasRenderingContext2D, labels: PlacedLabel[], view: LabelView): void {
  const { center, scale, width, height, dpr } = view
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.fillStyle = INK
  ctx.strokeStyle = HALO

  const halfW = (width / 2) * scale
  const halfH = (height / 2) * scale
  const taken: number[] = [] // flat [left, top, right, bottom, ...]

  for (const { text, plane, extent } of labels) {
    const extentPx = extent / scale
    if (extentPx < MIN_EXTENT_PX) continue
    const size = Math.max(10, Math.min(22, extentPx * 0.11))
    ctx.font = `600 ${size}px system-ui, sans-serif`
    ctx.lineWidth = size / 4
    const halfText = ctx.measureText(text).width / 2 + MARGIN_PX
    const halfLine = size / 2 + MARGIN_PX

    const images = imagesInRect(plane, center[0] - halfW, center[1] - halfH, center[0] + halfW, center[1] + halfH)
    for (let i = 0; i < images.length; i += 2) {
      const x = width / 2 + (images[i] - center[0]) / scale
      const y = height / 2 - (images[i + 1] - center[1]) / scale
      const left = x - halfText
      const top = y - halfLine
      const right = x + halfText
      const bottom = y + halfLine

      let free = true
      for (let j = 0; j < taken.length; j += 4) {
        if (left < taken[j + 2] && right > taken[j] && top < taken[j + 3] && bottom > taken[j + 1]) {
          free = false
          break
        }
      }
      if (!free) continue
      taken.push(left, top, right, bottom)
      ctx.strokeText(text, x, y)
      ctx.fillText(text, x, y)
    }
  }
}
