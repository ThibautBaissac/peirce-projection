import type { LineSet } from '../geo/lines'
import { K } from '../peirce/elliptic'
import { unwrapLine } from '../peirce/forward'
import { transpose, type Mat3 } from '../peirce/mat3'
import type { LabelView } from './labels'

/** A path in plane coordinates with its bounding box [xMin, yMin, xMax, yMax]. */
interface PlanePath {
  path: Path2D
  box: [number, number, number, number]
}

interface ProjectedKind {
  pieces: PlanePath[]
  /** Every piece in one path: cheaper than culling once the view spans whole squares. */
  whole: PlanePath
}

export interface ProjectedLines {
  coast: ProjectedKind
  borders: ProjectedKind
}

function projectKind(lines: Float64Array[], toMapFrame: Mat3): ProjectedKind {
  const whole: PlanePath = { path: new Path2D(), box: [Infinity, Infinity, -Infinity, -Infinity] }
  const pieces = lines.map((line) => {
    const points = unwrapLine(line, toMapFrame)
    const path = new Path2D()
    const box: PlanePath['box'] = [Infinity, Infinity, -Infinity, -Infinity]
    for (let i = 0; i < points.length; i += 2) {
      const x = points[i]
      const y = points[i + 1]
      if (i) path.lineTo(x, y)
      else path.moveTo(x, y)
      if (x < box[0]) box[0] = x
      if (y < box[1]) box[1] = y
      if (x > box[2]) box[2] = x
      if (y > box[3]) box[3] = y
    }
    whole.path.addPath(path)
    whole.box = [
      Math.min(whole.box[0], box[0]),
      Math.min(whole.box[1], box[1]),
      Math.max(whole.box[2], box[2]),
      Math.max(whole.box[3], box[3]),
    ]
    return { path, box }
  })
  return { pieces, whole }
}

/** Projects the lines for one orientation of the Earth. Panning and zooming reuse the result. */
export function projectLines(lines: LineSet, rotation: Mat3): ProjectedLines {
  const toMapFrame = transpose(rotation)
  return { coast: projectKind(lines.coast, toMapFrame), borders: projectKind(lines.borders, toMapFrame) }
}

/** Strokes every image of a path that meets the viewport: ±path + (4K·m + 2K·n, 2K·n). */
function strokeImages(ctx: CanvasRenderingContext2D, { path, box }: PlanePath, view: LabelView): void {
  const { center, scale, width, height, dpr } = view
  const halfW = (width / 2) * scale
  const halfH = (height / 2) * scale
  for (let sign = 1; sign >= -1; sign -= 2) {
    const x0 = sign > 0 ? box[0] : -box[2]
    const x1 = sign > 0 ? box[2] : -box[0]
    const y0 = sign > 0 ? box[1] : -box[3]
    const y1 = sign > 0 ? box[3] : -box[1]
    const k = (dpr * sign) / scale
    const nEnd = Math.floor((center[1] + halfH - y0) / (2 * K))
    for (let n = Math.ceil((center[1] - halfH - y1) / (2 * K)); n <= nEnd; n++) {
      const ty = 2 * K * n
      const mEnd = Math.floor((center[0] + halfW - x0 - ty) / (4 * K))
      for (let m = Math.ceil((center[0] - halfW - x1 - ty) / (4 * K)); m <= mEnd; m++) {
        const tx = ty + 4 * K * m
        // plane -> device pixels, y up -> y down
        ctx.setTransform(
          k,
          0,
          0,
          -k,
          dpr * (width / 2 + (tx - center[0]) / scale),
          dpr * (height / 2 - (ty - center[1]) / scale),
        )
        ctx.stroke(path)
      }
    }
  }
}

const STYLES = {
  coast: { color: 'rgba(20, 50, 90, .5)', width: 0.8 },
  borders: { color: 'rgba(255, 255, 255, .9)', width: 1.2 },
} as const

export function drawLines(ctx: CanvasRenderingContext2D, lines: ProjectedLines, view: LabelView): void {
  // Below this, the viewport covers at least a whole square and nearly every piece is visible.
  const culled = view.scale * Math.min(view.width, view.height) < 2 * K
  ctx.lineJoin = 'round'
  for (const kind of ['coast', 'borders'] as const) {
    ctx.strokeStyle = STYLES[kind].color
    ctx.lineWidth = STYLES[kind].width * view.scale // CSS pixels, expressed in plane units
    if (culled) for (const piece of lines[kind].pieces) strokeImages(ctx, piece, view)
    else strokeImages(ctx, lines[kind].whole, view)
  }
}
