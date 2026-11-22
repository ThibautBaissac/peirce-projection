import { describe, expect, it } from 'vitest'
import { K, cnComplex, planeToSphere, reduceToCell, sncndn } from './elliptic'
import {
  apply,
  cross,
  dot,
  lonLatToVector,
  multiply,
  orthonormalize,
  rotationFromTo,
  vectorToLonLat,
  type Vec3,
} from './mat3'
import { NORTH_VIEW, centeredView } from './view'

const expectVec = (a: Vec3, b: Vec3, digits = 10) => {
  for (let i = 0; i < 3; i++) expect(a[i]).toBeCloseTo(b[i], digits)
}

describe('Jacobi elliptic functions, m = 1/2', () => {
  it('matches closed-form values', () => {
    expect(sncndn(0)).toEqual([0, 1, 1])
    const [s, c, d] = sncndn(K)
    expect(s).toBeCloseTo(1, 12)
    expect(c).toBeCloseTo(0, 12)
    expect(d).toBeCloseTo(Math.SQRT1_2, 12)
    // cn(K/2) = sqrt(k' / (1 + k')), k' = 1/sqrt(2)
    expect(sncndn(K / 2)[1]).toBeCloseTo(Math.sqrt(Math.SQRT1_2 / (1 + Math.SQRT1_2)), 12)
  })

  it('satisfies the defining differential equation of cn', () => {
    // (cn')^2 = (1 - cn^2)(1 - m + m cn^2): independent of the AGM algorithm used to compute it
    const h = 1e-5
    for (const u of [0.3, 0.9, 1.4, 2.6, 5.1]) {
      const c = sncndn(u)[1]
      const dc = (sncndn(u + h)[1] - sncndn(u - h)[1]) / (2 * h)
      expect(dc * dc).toBeCloseTo((1 - c * c) * (0.5 + 0.5 * c * c), 8)
    }
  })

  it('is holomorphic off the real axis (Cauchy-Riemann)', () => {
    const h = 1e-5
    const cn = (x: number, y: number) => {
      const [re, im, den] = cnComplex(x, y)
      return [re / den, im / den]
    }
    for (const [x, y] of [[0.7, 0.4], [2.5, -1.1], [3.9, 0.8]]) {
      const dx = [0, 1].map((i) => (cn(x + h, y)[i] - cn(x - h, y)[i]) / (2 * h))
      const dy = [0, 1].map((i) => (cn(x, y + h)[i] - cn(x, y - h)[i]) / (2 * h))
      expect(dx[0]).toBeCloseTo(dy[1], 6)
      expect(dx[1]).toBeCloseTo(-dy[0], 6)
    }
  })
})

describe('planeToSphere', () => {
  it('puts the map-frame poles at the centre and the corners of the square', () => {
    expectVec(planeToSphere(K, 0), [0, 0, 1])
    for (const [x, y] of [[0, K], [2 * K, K], [0, -K], [2 * K, -K]]) {
      expectVec(planeToSphere(x, y), [0, 0, -1])
    }
  })

  it('puts the equator on the diamond joining the edge midpoints', () => {
    expectVec(planeToSphere(0, 0), [1, 0, 0])
    expectVec(planeToSphere(2 * K, 0), [-1, 0, 0])
    expect(planeToSphere(K / 2, K / 2)[2]).toBeCloseTo(0, 12)
    expect(planeToSphere(1.5 * K, -K / 2)[2]).toBeCloseTo(0, 12)
  })

  it('returns unit vectors', () => {
    for (const [x, y] of [[0.1, 0.2], [3, 1.7], [-4, 9], [K, K]]) {
      const v = planeToSphere(x, y)
      expect(dot(v, v)).toBeCloseTo(1, 12)
    }
  })

  it('tiles the plane: neighbours are the same map turned 180° about the shared edge midpoint', () => {
    for (const [x, y] of [[0.4, 0.3], [1.9, -1.2], [3.1, 0.9]]) {
      const v = planeToSphere(x, y)
      expectVec(planeToSphere(4 * K - x, -y), v) // about (2K, 0)
      expectVec(planeToSphere(2 * K - x, 2 * K - y), v) // about (K, K)
      expectVec(planeToSphere(x + 4 * K, y), v)
      expectVec(planeToSphere(x + 2 * K, y + 2 * K), v)
    }
  })
})

describe('reduceToCell', () => {
  it('keeps the same sphere point and lands in the base cell', () => {
    for (const [x, y] of [[123.4, -56.7], [-9.1, 44.2], [0.5, 0.5]]) {
      const [rx, ry] = reduceToCell(x, y)
      expect(rx).toBeGreaterThanOrEqual(0)
      expect(rx).toBeLessThan(4 * K)
      expect(ry).toBeGreaterThanOrEqual(0)
      expect(ry).toBeLessThan(2 * K)
      expectVec(planeToSphere(rx, ry), planeToSphere(x, y), 8)
    }
  })
})

describe('rotations', () => {
  it('rotationFromTo sends a onto b', () => {
    const a = lonLatToVector(10, 20)
    const b = lonLatToVector(-70, 45)
    expectVec(apply(rotationFromTo(a, b), a), b)
  })

  it('orthonormalize yields a proper rotation', () => {
    const a = lonLatToVector(10, 20)
    const b = lonLatToVector(-70, 45)
    let m = rotationFromTo(a, b)
    for (let i = 0; i < 200; i++) m = multiply(m, rotationFromTo(a, b)).map((v) => v + 1e-9)
    m = orthonormalize(m)
    const x: Vec3 = [m[0], m[1], m[2]]
    const y: Vec3 = [m[3], m[4], m[5]]
    const z: Vec3 = [m[6], m[7], m[8]]
    expect(dot(x, x)).toBeCloseTo(1, 12)
    expect(dot(x, y)).toBeCloseTo(0, 12)
    expectVec(cross(x, y), z)
  })
})

describe('views', () => {
  const geoAt = (view: number[], x: number, y: number) => vectorToLonLat(apply(view, planeToSphere(x, y)))

  it('NORTH_VIEW matches the poster: North Pole centred, singular points in the oceans', () => {
    expect(geoAt(NORTH_VIEW, K, 0)[1]).toBeCloseTo(90, 6)
    expect(geoAt(NORTH_VIEW, 0, K)[1]).toBeCloseTo(-90, 6)
    const midpoints = [[0, 0], [K, -K], [2 * K, 0], [K, K]] // left, bottom, right, top
    const lons = midpoints.map(([x, y]) => geoAt(NORTH_VIEW, x, y))
    expect(lons.map((g) => Math.round(g[0]))).toEqual([-110, -20, 70, 160])
    for (const g of lons) expect(g[1]).toBeCloseTo(0, 6)
  })

  it('centeredView centres the square on the point, north up, without mirroring', () => {
    const view = centeredView(2.35, 48.85)
    const [lon, lat] = geoAt(view, K, 0)
    expect(lon).toBeCloseTo(2.35, 6)
    expect(lat).toBeCloseTo(48.85, 6)
    const up = geoAt(view, K, 0.01)
    expect(up[1]).toBeGreaterThan(lat)
    expect(up[0]).toBeCloseTo(lon, 6)
    expect(geoAt(view, K + 0.01, 0)[0]).toBeGreaterThan(lon) // east is to the right
  })
})
