import { geoArea, geoBounds, geoCentroid, geoContains } from 'd3-geo'
import type { Feature, MultiPolygon, Polygon } from 'geojson'
import { numericToAlpha2 } from 'i18n-iso-countries'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import { lonLatToVector, type Vec3 } from '../peirce/mat3'

export type World = Topology<{
  countries: GeometryCollection<{ name: string }>
  land: GeometryCollection
}>

export interface Country {
  name: string
  /** Where its label goes: centroid of the largest landmass, as a unit vector. */
  anchor: Vec3
  /** Steradians. */
  area: number
  /** [[west, south], [east, north]]; west > east when it straddles the antimeridian. */
  bounds: [[number, number], [number, number]]
  shape: Feature<Polygon | MultiPolygon>
}

// Entities Natural Earth draws without an ISO code.
const UNCODED: Record<string, string> = {
  'N. Cyprus': 'Chypre du Nord',
  Kosovo: 'Kosovo',
  Somaliland: 'Somaliland',
}

let regionNames: Intl.DisplayNames | undefined
try {
  regionNames = new Intl.DisplayNames(['fr'], { type: 'region' })
} catch {
  // very old runtime: fall back to the dataset's English names
}

function frenchName(id: string | number | undefined, fallback: string): string {
  const alpha2 = id === undefined ? undefined : numericToAlpha2(id)
  if (alpha2 && regionNames) {
    try {
      return regionNames.of(alpha2) ?? fallback
    } catch {
      return fallback
    }
  }
  return UNCODED[fallback] ?? fallback
}

function largestPart(shape: Feature<Polygon | MultiPolygon>): Polygon {
  const { geometry } = shape
  if (geometry.type === 'Polygon') return geometry
  let best: Polygon = { type: 'Polygon', coordinates: geometry.coordinates[0] }
  let bestArea = -1
  for (const coordinates of geometry.coordinates) {
    const part: Polygon = { type: 'Polygon', coordinates }
    const area = geoArea(part)
    if (area > bestArea) {
      best = part
      bestArea = area
    }
  }
  return best
}

/** Countries sorted by decreasing area, so that callers can use the order as a label priority. */
export function buildCountries(world: World): Country[] {
  const collection = feature(world, world.objects.countries)
  return collection.features
    .map((f) => {
      const shape = f as Feature<Polygon | MultiPolygon, { name: string }>
      return {
        name: frenchName(shape.id, shape.properties.name),
        anchor: lonLatToVector(...geoCentroid(largestPart(shape))),
        area: geoArea(shape),
        bounds: geoBounds(shape),
        shape,
      }
    })
    .sort((a, b) => b.area - a.area)
}

export function findCountry(countries: Country[], lon: number, lat: number): Country | undefined {
  return countries.find(({ bounds: [[west, south], [east, north]], shape }) => {
    if (lat < south || lat > north) return false
    if (west <= east ? lon < west || lon > east : lon < west && lon > east) return false
    return geoContains(shape, [lon, lat])
  })
}
