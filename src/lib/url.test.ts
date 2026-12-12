import { describe, expect, it } from 'vitest'
import { K } from './peirce/elliptic'
import { lonLatToVector, multiply, rotationFromTo, type Mat3 } from './peirce/mat3'
import { NORTH_VIEW, anglesFromView, centeredView, viewFromAngles } from './peirce/view'
import { decodeView, encodeView, type SharedView } from './url'

const expectMatrix = (a: Mat3, b: Mat3, digits: number) => {
  for (let i = 0; i < 9; i++) expect(a[i]).toBeCloseTo(b[i], digits)
}

const dragged = multiply(centeredView(-80, 10), rotationFromTo(lonLatToVector(3, 4), lonLatToVector(50, -60)))
const VIEWS: Mat3[] = [NORTH_VIEW, centeredView(2.35, 48.85), centeredView(0, -90), dragged]

describe('view angles', () => {
  it('round-trips any orientation, poles included', () => {
    for (const view of VIEWS) expectMatrix(viewFromAngles(anglesFromView(view)), view, 12)
  })

  it('reads a recentred view as its centre with no roll', () => {
    const [lon, lat, roll] = anglesFromView(centeredView(2.35, 48.85))
    expect(lon).toBeCloseTo(2.35, 10)
    expect(lat).toBeCloseTo(48.85, 10)
    expect(roll).toBeCloseTo(0, 10)
  })
})

describe('URL hash', () => {
  const base: SharedView = {
    rotation: NORTH_VIEW,
    center: [K, 0],
    zoom: 1,
    layers: { graticule: true, equator: true, seams: false, tissot: false, singular: false },
    labels: true,
    borders: true,
  }

  it('is short and readable for the default view', () => {
    expect(encodeView(base)).toBe('c=0,90,-20&f=0.5,0&z=1&l=gebn')
  })

  it('round-trips a view', () => {
    for (const rotation of VIEWS) {
      const view: SharedView = {
        rotation,
        center: [1.234, 0.567],
        zoom: 37.25,
        layers: { graticule: false, equator: true, seams: true, tissot: true, singular: false },
        labels: false,
        borders: true,
      }
      const decoded = decodeView('#' + encodeView(view))
      expectMatrix(decoded.rotation!, rotation, 5)
      expect(decoded.center![0]).toBeCloseTo(1.234, 4)
      expect(decoded.center![1]).toBeCloseTo(0.567, 4)
      expect(decoded.zoom).toBe(37.25)
      expect(decoded.layers).toEqual(view.layers)
      expect(decoded.labels).toBe(false)
      expect(decoded.borders).toBe(true)
    }
  })

  it('ignores missing or malformed parts', () => {
    expect(decodeView('')).toEqual({})
    expect(decodeView('#c=1,2&f=a,b&z=-3&foo=bar')).toEqual({})
    expect(decodeView('#c=0,91,0')).toEqual({})
    expect(decodeView('#z=2')).toEqual({ zoom: 2 })
  })

  it('reads an empty layer list as everything off', () => {
    const { layers, labels } = decodeView('#l=')
    expect(Object.values(layers!)).toEqual([false, false, false, false, false])
    expect(labels).toBe(false)
  })
})
