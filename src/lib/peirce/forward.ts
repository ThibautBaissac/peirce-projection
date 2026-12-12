// Peirce quincuncial, forward direction: point on the sphere -> one of its plane images.
//
// w = arccn(z | 1/2) = sqrt(1 - z²) · R_F(z², (1 + z²) / 2, 1), with Carlson's R_F
// evaluated on complex arguments. Used on the CPU only, to place labels and vector lines over
// the shader output.

import { K } from './elliptic'
import type { Vec3 } from './mat3'

// Complex numbers travel as (re, im) scalars and come back through these two slots:
// this runs for every vertex of every border on each change of orientation.
let outRe = 0
let outIm = 0

function sqrt(re: number, im: number): void {
  const r = Math.sqrt(re * re + im * im)
  outRe = Math.sqrt(Math.max(0, (r + re) / 2))
  outIm = Math.sqrt(Math.max(0, (r - re) / 2))
  if (im < 0) outIm = -outIm
}

/** Carlson's symmetric integral R_F(x, y, 1): duplication until the arguments agree, then a series. */
function carlsonRF(xr: number, xi: number, yr: number, yi: number): void {
  let zr = 1
  let zi = 0
  let ar = 0
  let ai = 0
  for (let i = 0; i < 40; i++) {
    sqrt(xr, xi)
    const sxr = outRe
    const sxi = outIm
    sqrt(yr, yi)
    const syr = outRe
    const syi = outIm
    sqrt(zr, zi)
    const szr = outRe
    const szi = outIm
    const lr = sxr * syr - sxi * syi + syr * szr - syi * szi + szr * sxr - szi * sxi
    const li = sxr * syi + sxi * syr + syr * szi + syi * szr + szr * sxi + szi * sxr
    xr = (xr + lr) / 4
    xi = (xi + li) / 4
    yr = (yr + lr) / 4
    yi = (yi + li) / 4
    zr = (zr + lr) / 4
    zi = (zi + li) / 4
    ar = (xr + yr + zr) / 3
    ai = (xi + yi + zi) / 3
    const spread = Math.max(
      Math.abs(xr - ar) + Math.abs(xi - ai),
      Math.abs(yr - ar) + Math.abs(yi - ai),
      Math.abs(zr - ar) + Math.abs(zi - ai),
    )
    // The series below is accurate to the sixth power of the relative spread.
    if (spread < 1e-3 * (Math.abs(ar) + Math.abs(ai))) break
  }
  const a2 = ar * ar + ai * ai
  // X = 1 - x/A, Y = 1 - y/A, Z = -X - Y
  const Xr = 1 - (xr * ar + xi * ai) / a2
  const Xi = -(xi * ar - xr * ai) / a2
  const Yr = 1 - (yr * ar + yi * ai) / a2
  const Yi = -(yi * ar - yr * ai) / a2
  const Zr = -Xr - Yr
  const Zi = -Xi - Yi
  const xyr = Xr * Yr - Xi * Yi
  const xyi = Xr * Yi + Xi * Yr
  const e2r = xyr - (Zr * Zr - Zi * Zi)
  const e2i = xyi - 2 * Zr * Zi
  const e3r = xyr * Zr - xyi * Zi
  const e3i = xyr * Zi + xyi * Zr
  const sr = 1 - e2r / 10 + e3r / 14 + (e2r * e2r - e2i * e2i) / 24 - (3 * (e2r * e3r - e2i * e3i)) / 44
  const si = -e2i / 10 + e3i / 14 + (2 * e2r * e2i) / 24 - (3 * (e2r * e3i + e2i * e3r)) / 44
  sqrt(ar, ai)
  const n = outRe * outRe + outIm * outIm
  const ir = outRe / n
  const ii = -outIm / n
  outRe = sr * ir - si * ii
  outIm = sr * ii + si * ir
}

/** arccn(z | 1/2) for Re z >= 0. */
function arccn(re: number, im: number): void {
  const z2r = re * re - im * im
  const z2i = 2 * re * im
  carlsonRF(z2r, z2i, 0.5 + 0.5 * z2r, 0.5 * z2i)
  const fr = outRe
  const fi = outIm
  sqrt(1 - z2r, -z2i)
  const wr = outRe * fr - outIm * fi
  outIm = outRe * fi + outIm * fr
  outRe = wr
}

/**
 * Unit vector in the map frame -> a plane point w with planeToSphere(w) = v.
 * Every other image of v is ±w + (4K·m + 2K·n, 2K·n) for integers m, n.
 */
export function sphereToPlane(v: Vec3): [number, number] {
  const den = 1 + v[2]
  if (den < 1e-14) return [0, K] // opposite pole: a corner of the square
  // Stereographic z = (x + iy) / (1 + z). The formula is analytic on the right half-plane
  // only; the left one follows from cn(2K - w) = -cn(w). Stay clear of the imaginary axis,
  // which is a branch cut.
  const re = v[0] / den
  const im = v[1] / den
  arccn(Math.max(Math.abs(re), 1e-12), re < 0 ? -im : im)
  return re < 0 ? [2 * K - outRe, -outIm] : [outRe, outIm]
}

/**
 * Projects a polyline (flat unit vectors x0, y0, z0, x1, ...) to a continuous path in the
 * plane (flat x0, y0, x1, ...). Each vertex takes the image closest to the previous one,
 * so the path never jumps between copies of the map. `toMapFrame` is the inverse view.
 */
export function unwrapLine(vectors: ArrayLike<number>, toMapFrame: ArrayLike<number>): Float64Array {
  const m = toMapFrame
  const out = new Float64Array((vectors.length / 3) * 2)
  let px = 0
  let py = 0
  for (let i = 0, o = 0; i < vectors.length; i += 3, o += 2) {
    const vx = vectors[i]
    const vy = vectors[i + 1]
    const vz = vectors[i + 2]
    let [x, y] = sphereToPlane([
      m[0] * vx + m[3] * vy + m[6] * vz,
      m[1] * vx + m[4] * vy + m[7] * vz,
      m[2] * vx + m[5] * vy + m[8] * vz,
    ])
    if (o > 0) {
      let best = Infinity
      const wx = x
      const wy = y
      for (let sign = 1; sign >= -1; sign -= 2) {
        // nearest point to the previous vertex in sign·w + lattice (4K, 0), (2K, 2K)
        const n = Math.round((py - sign * wy) / (2 * K))
        const cy = sign * wy + 2 * K * n
        const cx0 = sign * wx + 2 * K * n
        const cx = cx0 + 4 * K * Math.round((px - cx0) / (4 * K))
        const d = (cx - px) * (cx - px) + (cy - py) * (cy - py)
        if (d < best) {
          best = d
          x = cx
          y = cy
        }
      }
    }
    out[o] = px = x
    out[o + 1] = py = y
  }
  return out
}

/**
 * All images of the plane point w inside a rectangle, as a flat [x0, y0, x1, y1, ...] list.
 */
export function imagesInRect(w: [number, number], xMin: number, yMin: number, xMax: number, yMax: number): number[] {
  const out: number[] = []
  for (const sign of [1, -1]) {
    const x0 = sign * w[0]
    const y0 = sign * w[1]
    for (let n = Math.ceil((yMin - y0) / (2 * K)); y0 + 2 * K * n <= yMax; n++) {
      const xn = x0 + 2 * K * n
      for (let m = Math.ceil((xMin - xn) / (4 * K)); xn + 4 * K * m <= xMax; m++) {
        out.push(xn + 4 * K * m, y0 + 2 * K * n)
      }
    }
  }
  return out
}
