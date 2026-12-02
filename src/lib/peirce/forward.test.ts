import { describe, expect, it } from 'vitest'
import { K, planeToSphere } from './elliptic'
import { imagesInRect, sphereToPlane } from './forward'
import { lonLatToVector, type Vec3 } from './mat3'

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
