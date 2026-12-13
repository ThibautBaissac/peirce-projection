import { K, reduceToCell } from './peirce/elliptic'
import type { Mat3 } from './peirce/mat3'
import { NORTH_VIEW, centeredView } from './peirce/view'
import type { Layers } from './render/renderer'
import type { SharedView } from './url'

export type Mode = 'pan' | 'rotate'

/** About two squares across the viewport's short side: enough to recompose the map as with
 * two posters, without drowning it in copies. */
export const MIN_ZOOM = 0.5
export const MAX_ZOOM = 400

const SQUARE_CENTER: [number, number] = [K, 0]
const SQUARE_CORNER: [number, number] = [0, K]

/** Everything the map draws from. Zoom 1 fits one square in the viewport. */
class MapState {
  center = $state.raw<[number, number]>(SQUARE_CENTER)
  zoom = $state(1)
  rotation = $state.raw<Mat3>(NORTH_VIEW)
  mode = $state<Mode>('pan')
  labels = $state(true)
  borders = $state(true)
  layers = $state<Layers>({ graticule: true, equator: true, seams: false, tissot: false, singular: false })

  /** The part of the state worth sharing in a link. */
  get shared(): SharedView {
    return {
      rotation: this.rotation,
      center: this.center,
      zoom: this.zoom,
      layers: { ...this.layers },
      labels: this.labels,
      borders: this.borders,
    }
  }

  restore(view: Partial<SharedView>) {
    if (view.rotation) this.rotation = view.rotation
    if (view.center) this.center = reduceToCell(...view.center)
    if (view.zoom) this.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, view.zoom))
    if (view.layers) this.layers = view.layers
    if (view.labels !== undefined) this.labels = view.labels
    if (view.borders !== undefined) this.borders = view.borders
  }

  moveTo(x: number, y: number) {
    this.center = reduceToCell(x, y)
  }

  /** Poster recto: North Pole in the middle of the frame. */
  showNorth() {
    this.rotation = NORTH_VIEW
    this.center = SQUARE_CENTER
    this.zoom = 1
  }

  /** Poster verso: same Earth, the frame slides onto a corner of the tiling. */
  showSouth() {
    this.rotation = NORTH_VIEW
    this.center = SQUARE_CORNER
    this.zoom = 1
  }

  /** Only possible on screen: recompute the square around any point. */
  recenterOn(lon: number, lat: number, zoom = this.zoom) {
    this.rotation = centeredView(lon, lat)
    this.center = SQUARE_CENTER
    this.zoom = zoom
  }
}

export const map = new MapState()
