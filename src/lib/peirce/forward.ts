// Peirce quincuncial, forward direction: point on the sphere -> one of its plane images.
//
// w = arccn(z | 1/2) = sqrt(1 - z²) · R_F(z², (1 + z²) / 2, 1), with Carlson's R_F
// evaluated on complex arguments. Used on the CPU only, to place labels over the shader output.

import { K } from './elliptic'
import type { Vec3 } from './mat3'

type Complex = [number, number]

const mul = (a: Complex, b: Complex): Complex => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]

function sqrt(a: Complex): Complex {
  const r = Math.hypot(a[0], a[1])
  const im = Math.sqrt((r - a[0]) / 2)
  return [Math.sqrt((r + a[0]) / 2), a[1] < 0 ? -im : im]
}

/** Carlson's symmetric integral R_F(x, y, 1) by the duplication theorem. */
function carlsonRF(x: Complex, y: Complex): Complex {
  let z: Complex = [1, 0]
  // Differences between the arguments shrink by 4 per step: 30 steps reach double precision.
  for (let i = 0; i < 30; i++) {
    const sx = sqrt(x)
    const sy = sqrt(y)
    const sz = sqrt(z)
    const xy = mul(sx, sy)
    const yz = mul(sy, sz)
    const zx = mul(sz, sx)
    const lr = xy[0] + yz[0] + zx[0]
    const li = xy[1] + yz[1] + zx[1]
    x = [(x[0] + lr) / 4, (x[1] + li) / 4]
    y = [(y[0] + lr) / 4, (y[1] + li) / 4]
    z = [(z[0] + lr) / 4, (z[1] + li) / 4]
  }
  const s = sqrt([(x[0] + y[0] + z[0]) / 3, (x[1] + y[1] + z[1]) / 3])
  const n = s[0] * s[0] + s[1] * s[1]
  return [s[0] / n, -s[1] / n]
}

/** arccn(z | 1/2) for Re z >= 0. */
function arccn(z: Complex): Complex {
  const z2 = mul(z, z)
  const rf = carlsonRF(z2, [0.5 + 0.5 * z2[0], 0.5 * z2[1]])
  return mul(sqrt([1 - z2[0], -z2[1]]), rf)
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
  const w = arccn([Math.max(Math.abs(re), 1e-12), re < 0 ? -im : im])
  return re < 0 ? [2 * K - w[0], -w[1]] : w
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
