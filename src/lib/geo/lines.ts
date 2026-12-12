import { mesh } from 'topojson-client'
import { lonLatToVector } from '../peirce/mat3'
import type { World } from './countries'

/** Polylines on the sphere, each a flat list of unit vectors x0, y0, z0, x1, ... */
export interface LineSet {
  coast: Float64Array[]
  borders: Float64Array[]
}

// Short pieces have tight bounding boxes, which is what lets a zoomed-in view skip most of them.
const MAX_POINTS = 64

function toPieces(lines: number[][][]): Float64Array[] {
  const pieces: Float64Array[] = []
  for (const line of lines) {
    // consecutive pieces share a vertex, so the stroke stays unbroken
    for (let start = 0; start < line.length - 1; start += MAX_POINTS - 1) {
      const end = Math.min(start + MAX_POINTS, line.length)
      const piece = new Float64Array((end - start) * 3)
      for (let i = start; i < end; i++) piece.set(lonLatToVector(line[i][0], line[i][1]), (i - start) * 3)
      pieces.push(piece)
    }
  }
  return pieces
}

export function buildLines(world: World): LineSet {
  const { countries } = world.objects
  return {
    coast: toPieces(mesh(world, countries, (a, b) => a === b).coordinates),
    borders: toPieces(mesh(world, countries, (a, b) => a !== b).coordinates),
  }
}
