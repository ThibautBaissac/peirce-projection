// Peirce quincuncial, inverse direction: plane point w -> point on the sphere.
//
// z = cn(w | m = 1/2), where z is the stereographic projection of the sphere point
// from the pole opposite to the map centre. One square is [0, 2K] x [-K, K]:
// centre (K, 0) -> z = 0 (map-frame pole), corners -> z = infinity (opposite pole),
// edge midpoints -> the four singular points on the map-frame equator.
// cn is doubly periodic, so the infinite tiling of the plane is the function itself.

import type { Vec3 } from './mat3'

/** Complete elliptic integral of the first kind for m = 1/2. Half the side of a square. */
export const K = 1.8540746773013719

/** Descending Landen (AGM) scale for m = 1/2, Abramowitz & Stegun 16.4. */
export const AGM_STEPS = 4
export const AGM = (() => {
  let a = 1
  let b = Math.SQRT1_2
  const ratio: number[] = []
  for (let i = 0; i < AGM_STEPS; i++) {
    const a1 = (a + b) / 2
    const c1 = (a - b) / 2
    b = Math.sqrt(a * b)
    a = a1
    ratio.push(c1 / a1)
  }
  return { phi0: 2 ** AGM_STEPS * a, ratio }
})()

/** Real Jacobi elliptic functions [sn, cn, dn] of u for m = 1/2. */
export function sncndn(u: number): [number, number, number] {
  let phi = AGM.phi0 * u
  for (let i = AGM_STEPS - 1; i >= 0; i--) {
    phi = (phi + Math.asin(AGM.ratio[i] * Math.sin(phi))) / 2
  }
  const s = Math.sin(phi)
  return [s, Math.cos(phi), Math.sqrt(1 - 0.5 * s * s)]
}

/**
 * cn(x + iy | 1/2) as a fraction [re, im, denominator] (A&S 16.21.3).
 * Kept unreduced so callers can avoid dividing by zero at the poles of cn.
 */
export function cnComplex(x: number, y: number): [number, number, number] {
  const [s, c, d] = sncndn(x)
  const [s1, c1, d1] = sncndn(y)
  return [c * c1, -s * d * s1 * d1, c1 * c1 + 0.5 * s * s * s1 * s1]
}

/** Plane point -> unit vector in the map frame (z axis through the square centre). */
export function planeToSphere(x: number, y: number): Vec3 {
  const [nx, ny, den] = cnComplex(x, y)
  const n2 = nx * nx + ny * ny
  const q = den * den + n2 || 1e-300
  return [(2 * nx * den) / q, (2 * ny * den) / q, (den * den - n2) / q]
}

/**
 * Brings a plane point back into one cell of the period lattice (4K, 0), (2K, 2K).
 * Keeps coordinates small so float32 precision in the shader is spent on zoom, not on pan.
 */
export function reduceToCell(x: number, y: number): [number, number] {
  const n = Math.floor(y / (2 * K))
  y -= 2 * K * n
  x -= 2 * K * n
  x -= 4 * K * Math.floor(x / (4 * K))
  return [x, y]
}
