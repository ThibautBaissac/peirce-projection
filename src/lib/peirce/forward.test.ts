import { describe, expect, it } from 'vitest'
import { K, planeToSphere } from './elliptic'
import { imagesInRect, sphereToPlane, unwrapLine } from './forward'
import { IDENTITY, lonLatToVector, transpose, type Vec3 } from './mat3'
import { NORTH_VIEW, centeredView } from './view'

const expectVec = (a: Vec3, b: Vec3, digits = 9) => {
  for (let i = 0; i < 3; i++) expect(a[i]).toBeCloseTo(b[i], digits)
}

describe('sphereToPlane', () => {
  it('is a right inverse of planeToSphere over the whole sphere', () => {
    // includes the branch cuts (lon = ±90°), the singular points (equator, lon multiple of 90°)
    // and both poles
    for (let lat = -90; lat <= 90; lat += 7.5) {
      for (let lon = -180; lon < 180; lon += 7.5) {
        const v = lonLatToVector(lon, lat)
        expectVec(planeToSphere(...sphereToPlane(v)), v)
      }
    }
  })

  it('sends the map-frame pole to the centre of the square', () => {
    const [x, y] = sphereToPlane([0, 0, 1])
    expect(x).toBeCloseTo(K, 6)
    expect(y).toBeCloseTo(0, 6)
  })

  it('inverts planeToSphere up to the symmetries of the tiling', () => {
    const [x, y] = [0.7, 0.4]
    const images = imagesInRect(sphereToPlane(planeToSphere(x, y)), x - 1e-6, y - 1e-6, x + 1e-6, y + 1e-6)
    expect(images).toHaveLength(2)
  })
})

describe('imagesInRect', () => {
  it('finds two images of a point per square, all mapping to the same place', () => {
    const v = lonLatToVector(33, 21)
    const images = imagesInRect(sphereToPlane(v), 0, -K, 4 * K, 3 * K) // 2 x 2 squares
    expect(images).toHaveLength(8)
    for (let i = 0; i < images.length; i += 2) expectVec(planeToSphere(images[i], images[i + 1]), v)
  })
})

describe('unwrapLine', () => {
  // great circles crossing square edges, corners and the neighbourhood of singular points
  const circle = (tilt: number, steps = 720) => {
    const out: number[] = []
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * 2 * Math.PI
      const [x, y, z] = [Math.cos(t), Math.sin(t) * Math.cos(tilt), Math.sin(t) * Math.sin(tilt)]
      out.push(x * 0.8 - z * 0.6, y, x * 0.6 + z * 0.8)
    }
    return out
  }

  it('gives a path without jumps that still maps onto the line', () => {
    for (const view of [IDENTITY, NORTH_VIEW, centeredView(20, 4)]) {
      const toMapFrame = transpose(view)
      for (const tilt of [0.3, 1.1, 1.5]) {
        const line = circle(tilt)
        const path = unwrapLine(line, toMapFrame)
        expect(path).toHaveLength((line.length / 3) * 2)
        for (let i = 0; i < path.length / 2; i++) {
          const v = planeToSphere(path[2 * i], path[2 * i + 1])
          const expected: Vec3 = [
            toMapFrame[0] * line[3 * i] + toMapFrame[3] * line[3 * i + 1] + toMapFrame[6] * line[3 * i + 2],
            toMapFrame[1] * line[3 * i] + toMapFrame[4] * line[3 * i + 1] + toMapFrame[7] * line[3 * i + 2],
            toMapFrame[2] * line[3 * i] + toMapFrame[5] * line[3 * i + 1] + toMapFrame[8] * line[3 * i + 2],
          ]
          expectVec(v, expected, 8)
          if (i > 0) {
            const step = Math.hypot(path[2 * i] - path[2 * i - 2], path[2 * i + 1] - path[2 * i - 1])
            expect(step).toBeLessThan(0.2) // 0.5° on the sphere; a jump would be of the order of K
          }
        }
      }
    }
  })
})
