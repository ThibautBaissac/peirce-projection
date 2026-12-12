import { lonLatToVector, type Vec3 } from '../peirce/mat3'

export interface Ocean {
  /** One entry per line of the label. */
  name: [string, string]
  /** Where the label goes, as a unit vector. */
  anchor: Vec3
  /** Rough angular width of the open water around the anchor, in radians. */
  extent: number
}

const ocean = (name: string, lon: number, lat: number, extent: number): Ocean => ({
  name: ['Océan', name],
  anchor: lonLatToVector(lon, lat),
  extent,
})

/** Hand-placed in open water. The two largest oceans are named once per hemisphere, as on the poster. */
export const OCEANS: Ocean[] = [
  ocean('Pacifique', -150, 28, 1),
  ocean('Pacifique', -125, -28, 1),
  ocean('Atlantique', -42, 30, 0.7),
  ocean('Atlantique', -15, -25, 0.7),
  ocean('Indien', 78, -25, 0.8),
  ocean('Austral', 25, -58, 0.75),
  ocean('Arctique', -160, 79, 0.35),
]
