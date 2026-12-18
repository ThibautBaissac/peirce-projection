import type { Country } from '../geo/countries'
import type { Ocean } from '../geo/oceans'
import { K, planeToSphere } from '../peirce/elliptic'
import { imagesInRect, sphereToPlane } from '../peirce/forward'
import { apply, dot, transpose, type Mat3, type Vec3 } from '../peirce/mat3'

type Kind = 'ocean' | 'country'

export interface PlacedLabel {
  kind: Kind
  lines: string[]
  /** One plane image of the anchor; the others follow from the tiling. */
  plane: [number, number]
  /** Rough extent of the feature around its anchor, in plane units. */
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

interface Style {
  /** Smallest on-screen extent, in pixels, at which the label shows. */
  minExtent: number
  /** Font size as a fraction of the on-screen extent, then clamped. */
  sizeRatio: number
  minSize: number
  maxSize: number
  weight: number
  /** Letter spacing, in em. */
  spacing: number
  ink: string
  halo: string
}

const STYLES: Record<Kind, Style> = {
  // Wide, light and spaced out, like the poster: reads as water, not as a place.
  ocean: {
    minExtent: 110,
    sizeRatio: 0.075,
    minSize: 11,
    maxSize: 26,
    weight: 400,
    spacing: 0.32,
    ink: 'rgba(255, 255, 255, .92)',
    halo: 'rgba(30, 80, 140, .45)',
  },
  country: {
    minExtent: 30,
    sizeRatio: 0.11,
    minSize: 10,
    maxSize: 22,
    weight: 600,
    spacing: 0,
    ink: '#0b1a33',
    halo: 'rgba(255, 255, 255, .8)',
  },
}

const MARGIN_PX = 4
const LINE_HEIGHT = 1.25

/**
 * Projects every label anchor for a given orientation of the Earth.
 * Depends on the rotation only: panning and zooming reuse the result.
 * Oceans come first, then countries in the order given, which is the drawing priority.
 */
export function placeLabels(oceans: Ocean[], countries: Country[], rotation: Mat3): PlacedLabel[] {
  const toMapFrame = transpose(rotation)
  const step = 1e-4
  const place = (kind: Kind, lines: string[], anchor: Vec3, radians: number): PlacedLabel => {
    const plane = sphereToPlane(apply(toMapFrame, anchor))
    const here = planeToSphere(plane[0], plane[1])
    const there = planeToSphere(plane[0] + step, plane[1])
    // Conformal map: the local scale is the same in every direction.
    const radiansPerUnit = Math.acos(Math.min(1, dot(here, there))) / step
    return { kind, lines, plane, extent: radians / Math.max(radiansPerUnit, 1e-6) }
  }
  return [
    ...oceans.map(({ name, anchor, extent }) => place('ocean', name.map((line) => line.toUpperCase()), anchor, extent)),
    ...countries.map(({ name, anchor, area }) => place('country', [name.toUpperCase()], anchor, Math.sqrt(area))),
  ]
}

/**
 * Draws upright labels over what the context already holds, on every visible image of
 * each feature, in the order given. A label that would overlap an earlier one is skipped.
 */
export function drawLabels(ctx: CanvasRenderingContext2D, labels: PlacedLabel[], view: LabelView): void {
  const { center, scale, width, height, dpr } = view
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'

  const halfW = (width / 2) * scale
  const halfH = (height / 2) * scale
  const taken: number[] = [] // flat [left, top, right, bottom, ...]

  for (const { kind, lines, plane, extent } of labels) {
    const style = STYLES[kind]
    const extentPx = extent / scale
    if (extentPx < style.minExtent) continue
    const size = Math.max(style.minSize, Math.min(style.maxSize, extentPx * style.sizeRatio))
    ctx.font = `${style.weight} ${size}px system-ui, sans-serif`
    ctx.letterSpacing = `${style.spacing * size}px` // ignored where unsupported
    ctx.lineWidth = size / 4
    ctx.fillStyle = style.ink
    ctx.strokeStyle = style.halo

    let textWidth = 0
    for (const line of lines) textWidth = Math.max(textWidth, ctx.measureText(line).width)
    const halfText = textWidth / 2 + MARGIN_PX
    const lineStep = size * LINE_HEIGHT
    const halfBlock = (lines.length * lineStep) / 2 + MARGIN_PX

    // Two images of this label landing on the same spot (see below) are drawn once.
    // Genuine repeats, one per square, are at least a square's half-diagonal apart.
    const minGap = Math.min(Math.max(2 * halfText, 0.6 * extentPx), K / scale)
    const drawn: number[] = [] // flat [x, y, ...] of this label's own images

    const images = imagesInRect(plane, center[0] - halfW, center[1] - halfH, center[0] + halfW, center[1] + halfH)
    for (let i = 0; i < images.length; i += 2) {
      let px = images[i]
      let py = images[i + 1]
      // Around a singular point (edge midpoints: (0, 0) and (K, K) modulo 2K) the map shows a
      // place twice, the two halves meeting there. A feature large enough to reach it reads
      // as a single shape: name it once, at the point itself.
      const ax = Math.round(px / (2 * K)) * 2 * K
      const ay = Math.round(py / (2 * K)) * 2 * K
      const bx = K + Math.round((px - K) / (2 * K)) * 2 * K
      const by = K + Math.round((py - K) / (2 * K)) * 2 * K
      const nearA = Math.hypot(px - ax, py - ay) <= Math.hypot(px - bx, py - by)
      const sx = nearA ? ax : bx
      const sy = nearA ? ay : by
      if (Math.hypot(px - sx, py - sy) < 0.5 * extent) {
        px = sx
        py = sy
      }
      const x = width / 2 + (px - center[0]) / scale
      const y = height / 2 - (py - center[1]) / scale
      let repeated = false
      for (let j = 0; j < drawn.length; j += 2) {
        if (Math.hypot(x - drawn[j], y - drawn[j + 1]) < minGap) {
          repeated = true
          break
        }
      }
      if (repeated) continue
      const left = x - halfText
      const top = y - halfBlock
      const right = x + halfText
      const bottom = y + halfBlock

      let free = true
      for (let j = 0; j < taken.length; j += 4) {
        if (left < taken[j + 2] && right > taken[j] && top < taken[j + 3] && bottom > taken[j + 1]) {
          free = false
          break
        }
      }
      if (!free) continue
      taken.push(left, top, right, bottom)
      drawn.push(x, y)
      lines.forEach((line, k) => {
        const lineY = y + (k - (lines.length - 1) / 2) * lineStep
        ctx.strokeText(line, x, lineY)
        ctx.fillText(line, x, lineY)
      })
    }
  }
  ctx.letterSpacing = '0px'
}
