// Minimal 3x3 rotation algebra. Matrices are column-major, as WebGL expects.

export type Vec3 = [number, number, number]
export type Mat3 = number[]

const RAD = Math.PI / 180

export const IDENTITY: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1]

export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

export function normalize(a: Vec3): Vec3 {
  const l = Math.hypot(a[0], a[1], a[2])
  return [a[0] / l, a[1] / l, a[2] / l]
}

export function multiply(a: Mat3, b: Mat3): Mat3 {
  const out = new Array<number>(9)
  for (let c = 0; c < 3; c++) {
    for (let r = 0; r < 3; r++) {
      out[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]
    }
  }
  return out
}

export const apply = (m: Mat3, v: Vec3): Vec3 => [
  m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
  m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
  m[2] * v[0] + m[5] * v[1] + m[8] * v[2],
]

/** Inverse of a rotation. */
export const transpose = (m: Mat3): Mat3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]

/** Rotation about the z axis by `degrees`. */
export function rotationZ(degrees: number): Mat3 {
  const c = Math.cos(degrees * RAD)
  const s = Math.sin(degrees * RAD)
  return [c, s, 0, -s, c, 0, 0, 0, 1]
}

/** Smallest rotation sending unit vector a onto unit vector b (Rodrigues). */
export function rotationFromTo(a: Vec3, b: Vec3): Mat3 {
  const v = cross(a, b)
  const c = dot(a, b)
  const k = 1 / (1 + c)
  if (!Number.isFinite(k)) return IDENTITY.slice() // antipodal: axis undefined, leave as is
  return [
    c + k * v[0] * v[0],
    v[2] + k * v[0] * v[1],
    -v[1] + k * v[0] * v[2],
    -v[2] + k * v[0] * v[1],
    c + k * v[1] * v[1],
    v[0] + k * v[1] * v[2],
    v[1] + k * v[0] * v[2],
    -v[0] + k * v[1] * v[2],
    c + k * v[2] * v[2],
  ]
}

/** Gram-Schmidt, to stop numeric drift after many accumulated rotations. */
export function orthonormalize(m: Mat3): Mat3 {
  const x = normalize([m[0], m[1], m[2]])
  const p = dot(x, [m[3], m[4], m[5]])
  const y = normalize([m[3] - p * x[0], m[4] - p * x[1], m[5] - p * x[2]])
  return [...x, ...y, ...cross(x, y)]
}

export function lonLatToVector(lon: number, lat: number): Vec3 {
  const l = lon * RAD
  const p = lat * RAD
  return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)]
}

export function vectorToLonLat(v: Vec3): [number, number] {
  return [Math.atan2(v[1], v[0]) / RAD, Math.asin(Math.max(-1, Math.min(1, v[2]))) / RAD]
}
