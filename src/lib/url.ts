// The shareable part of the map state, serialised in the URL hash:
//
//   #c=2.35,48.85,0&f=0.5,0&z=1&l=gebn
//
//   c  place at the centre of the square (lon, lat) and roll around it, in degrees
//   f  position of the frame on the tiling, in square sides (0.5,0 = recto, 0,0.5 = verso)
//   z  zoom (1 = one square fits the viewport)
//   l  visible layers, one letter each

import { K } from './peirce/elliptic'
import type { Mat3 } from './peirce/mat3'
import { anglesFromView, viewFromAngles } from './peirce/view'
import type { Layers } from './render/renderer'

export interface SharedView {
  rotation: Mat3
  center: [number, number]
  zoom: number
  layers: Layers
  labels: boolean
  borders: boolean
}

const LAYER_LETTERS: [keyof Layers | 'labels' | 'borders', string][] = [
  ['graticule', 'g'],
  ['equator', 'e'],
  ['seams', 's'],
  ['tissot', 't'],
  ['singular', 'x'],
  ['borders', 'b'],
  ['labels', 'n'],
]

/** Rounds and drops trailing zeros, so that URLs stay short and stable. */
const round = (v: number, digits: number) => String(Number(v.toFixed(digits)))

export function encodeView({ rotation, center, zoom, layers, labels, borders }: SharedView): string {
  const flags = { ...layers, labels, borders }
  return [
    `c=${anglesFromView(rotation).map((a) => round(a, 4)).join(',')}`,
    `f=${center.map((v) => round(v / (2 * K), 5)).join(',')}`,
    `z=${Number(zoom.toPrecision(4))}`,
    `l=${LAYER_LETTERS.filter(([key]) => flags[key]).map(([, letter]) => letter).join('')}`,
  ].join('&')
}

function numbers(value: string | null, count: number): number[] | undefined {
  if (value === null) return undefined
  const parts = value.split(',').map(Number)
  return parts.length === count && parts.every(Number.isFinite) ? parts : undefined
}

/** Reads what it can from a hash; anything missing or malformed is left out. */
export function decodeView(hash: string): Partial<SharedView> {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  const view: Partial<SharedView> = {}

  const angles = numbers(params.get('c'), 3)
  if (angles && Math.abs(angles[1]) <= 90) view.rotation = viewFromAngles([angles[0], angles[1], angles[2]])

  const frame = numbers(params.get('f'), 2)
  if (frame) view.center = [frame[0] * 2 * K, frame[1] * 2 * K]

  const zoom = numbers(params.get('z'), 1)
  if (zoom && zoom[0] > 0) view.zoom = zoom[0]

  const letters = params.get('l')
  if (letters !== null) {
    const on = (key: string) => letters.includes(LAYER_LETTERS.find(([k]) => k === key)![1])
    view.layers = {
      graticule: on('graticule'),
      equator: on('equator'),
      seams: on('seams'),
      tissot: on('tissot'),
      singular: on('singular'),
    }
    view.labels = on('labels')
    view.borders = on('borders')
  }
  return view
}
